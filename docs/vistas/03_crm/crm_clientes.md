# 🏢 Documentación de Vista: CRM — Clientes

> **Ubicación en la aplicación:** `/crm/customers`  
> **Acceso en menú:** CRM → *Clientes*  
> **Componente frontend:** `frontend/src/pages/crm/components/CrmCustomers.tsx`  
> **Componente de análisis:** `frontend/src/pages/crm/components/CustomerRelationshipMatrix.tsx`  
> **API cliente:** `frontend/src/api/customers.ts`  
> **Servicio backend:** `backend/src/modules/customers/customers.service.ts`  
> **Controlador backend:** `backend/src/modules/customers/customers.controller.ts` (`GET /customers`, `GET /customers/salespersons`, `GET /customers/relationship-matrix`, `PATCH /customers/:clientId/client-type`)  
> **Última actualización:** Septiembre 2026

---

## 1. Propósito y utilidad de negocio 🎯

**Piloto preparado (13/10/2026):** los usuarios habilitados de Prospección pueden pulsar el nombre de un cliente para abrir el `CustomerDetailDrawer` compartido. Su sección «Seguimiento de prospección» consulta `GET /crm-prospects/client/:clientId/activities` usando el UUID interno del cliente. La API valida cartera y propietario del prospecto (Admin/Dirección tienen ámbito global). Solo muestra actividades locales de prospectos actualmente asociados: la desvinculación las retira de este cliente sin borrar ni copiar filas. La consulta mantiene autor, origen, fecha, conclusiones y estado. La agenda general está preparada; Outlook está preparado y desactivado. Si el piloto está desactivado, la sección se oculta y no se consultan las tablas nuevas. SQL sin aplicar.

La vista **CRM — Clientes** centraliza el directorio de cuentas comerciales de dTS Instruments y su análisis de relación con la empresa. Permite consultar la cartera, segmentarla por responsable y tipología de relación, vigilar el saldo pendiente y revisar cómo evoluciona la facturación de cada grupo de clientes.

Sus dos áreas de trabajo son:

* **Directorio de Clientes:** localización y mantenimiento de la clasificación comercial de cada cuenta.
* **Matriz de Relación / Análisis YTD:** lectura agregada de clientes y facturación por tipología, con comparación frente al ejercicio anterior y desglose por comercial.

Los datos maestros de cuentas se sincronizan desde **Microsoft Dynamics 365 Business Central**. La aplicación no crea clientes: cualquier alta debe realizarse en el ERP y llegará a la plataforma mediante los flujos de sincronización.

---

## 2. Estructura de la vista 🖥️

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Pestañas: [ Directorio de Clientes ] [ Matriz de Relación / Análisis YTD ]│
├──────────────────────────────────────────────────────────────────────────┤
│ Directorio                                                               │
│  [Ventas Totales] [Cuentas Activas] [Pendiente Revisión] [Deuda Acum.]   │
│  Búsqueda + filtros de Comercial y Relación                              │
│  Tabla con scroll infinito: 50 cuentas por carga                         │
├──────────────────────────────────────────────────────────────────────────┤
│ Matriz YTD                                                               │
│  Selector de ejercicio y criterio YTD / ejercicio completo               │
│  Total empresa o pestaña de comercial                                    │
│  Filas A–F, subtotales y total; exportación Excel y drill-down           │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Directorio de Clientes 📋

### 3.1 Indicadores superiores

Los cuatro KPI se recalculan sobre el conjunto resultante de los filtros activos:

| KPI | Cálculo / origen | Utilidad |
| :--- | :--- | :--- |
| **Ventas Totales** | Suma de `total_sales`. | Facturación acumulada de las cuentas visibles. |
| **Cuentas Activas** | Número de registros devueltos por la consulta. | Tamaño de la cartera bajo análisis. |
| **Pendiente de Revisión** | Clientes creados desde el inicio del año en curso. | Identifica altas recientes que requieren seguimiento comercial. |
| **Deuda Acumulada** | Suma de `balance_due_lcy`. | Importe pendiente de cobro para priorizar la gestión financiera. |

> Los clientes técnicos o comodín de nueva captación (`9999999`, `99999999` y sus variantes `CLI-`) se excluyen desde el servicio de datos para no alterar el directorio ni sus agregados.

### 3.2 Búsqueda y filtros

* **Buscador con espera de 400 ms:** busca por nombre, código de cliente, ciudad, provincia, territorio o código de comercial, sin lanzar una consulta por cada pulsación.
* **Comercial:** permite acotar el directorio a un responsable. Para usuarios de `VENTAS`, `OPERACIONES` y `PRODUCCION`, se fija automáticamente el código del usuario y el selector no se muestra.
* **Relación:** filtra por las categorías A–F descritas en la sección 4.
* **Restablecer filtros:** limpia búsqueda y relación; en perfiles con cartera asignada mantiene el comercial propio como medida de alcance funcional.

La carga se realiza en páginas de **50 clientes**. Al alcanzar el final de la tabla, el observador de intersección solicita la siguiente página sin interrumpir la navegación.

### 3.3 Tabla de cuentas

| Columna | Contenido |
| :--- | :--- |
| **Código** | Identificador de cliente procedente de Business Central (`client_id`). |
| **Nombre del Cliente** | Nombre comercial, avatar con iniciales y, si existe, página web. |
| **Ciudad** | Ciudad registrada; muestra `---` cuando no está informada. |
| **Comercial** | Código del responsable asignado. |
| **Deuda Pendiente** | Saldo vencido o pendiente (`balance_due_lcy`), en euros. |
| **Ventas Totales** | Facturación acumulada de la cuenta (`total_sales`). |
| **Tipo Cliente** | Selector editable de categoría de relación A–F o *Sin clasificar*. |
| **Estado** | `Activo` o `Bloqueado`, según el campo de bloqueo recibido del ERP. |

El cambio de **Tipo Cliente** se guarda de inmediato mediante `PATCH /customers/:clientId/client-type`. Tras la actualización se invalidan las consultas del directorio para reflejar la categoría actual sin recarga manual.

---

## 4. Tipología de relación comercial 🤝

La clasificación se gestiona por cuenta y sirve tanto para filtrar el directorio como para agrupar la matriz:

| Código | Categoría | Interpretación comercial |
| :---: | :--- | :--- |
| **A** | Clientes Leales o Fieles | Clientes que recomiendan la marca. |
| **B** | Habituales / Frecuentes | Compran de forma recurrente y confían en la marca. |
| **C** | Clientes Ocasionales | Compran puntualmente, sin ritmo fijo. |
| **D** | Clientes Nuevos | Han realizado su primera compra recientemente. |
| **E** | Potenciales | Aún no han comprado, pero muestran interés. |
| **F** | Inactivos | Compraron en el pasado, pero han dejado de hacerlo. |

La categoría es editable para las cuentas que el usuario puede consultar. Los registros sin categoría permanecen identificados como **Sin clasificar** y también se contabilizan en la matriz cuando existan.

---

## 5. Matriz de Relación / Análisis YTD 📊

La segunda pestaña convierte el directorio en una lectura de cartera y retención. Presenta primero el bloque **Total Empresa** y permite seleccionar cada comercial disponible.

### 5.1 Controles de análisis

* **Ejercicio:** parte del año actual y permite cambiar el año a analizar.
* **YTD / año completo:** por defecto compara hasta el mismo día del año seleccionado (*Year to Date*), para que la comparación con el ejercicio anterior sea homogénea. El usuario puede consultar el ejercicio completo.
* **Pestañas de comercial:** muestran el agregado corporativo o cada responsable. La interfaz omite a Joaquim Pla (`JPL`) de la lista de pestañas.
* **Alcance por rol:** los perfiles comerciales ven únicamente su propio bloque cuando tienen código de comercial asignado.
* **Exportar a Excel:** descarga `matriz_relacion_clientes_<año>.xlsx` con el total de empresa y los bloques de comerciales accesibles.

### 5.2 Métricas de cada fila

Para cada tipo A–F —y, cuando corresponda, *Sin clasificar*— se muestran:

| Métrica | Descripción |
| :--- | :--- |
| **Facturación del ejercicio** | Ventas del tipo de cliente en el año seleccionado. |
| **% sobre facturación** | Peso relativo de esa facturación frente al total del bloque. |
| **Facturación año anterior** | Importe comparable del ejercicio previo. |
| **Variación YoY** | Variación porcentual interanual entre ambas facturaciones. |
| **Nº Clientes** | Cuentas incluidas en la categoría. |
| **% sobre clientes** | Peso de la categoría sobre el total de cuentas del bloque. |

La matriz añade dos subtotales orientados a la toma de decisiones:

* **A + B — Retención:** cartera leal y habitual, núcleo recurrente del negocio.
* **C + D + E + F — Desarrollo:** cartera ocasional, nueva, potencial o inactiva, foco de crecimiento y reactivación.

El total del bloque cierra los porcentajes al 100 % y ofrece el resultado consolidado para la empresa o el comercial seleccionado.

### 5.3 Navegación desde el análisis al detalle

Al seleccionar una fila de categoría, la aplicación vuelve al **Directorio de Clientes** con el tipo correspondiente aplicado. Si la fila procede de un comercial concreto, también aplica ese comercial —salvo en perfiles comerciales, cuyo filtro propio se conserva—. Esto permite pasar del agregado a la lista de cuentas que explica el dato.

---

## 6. Datos e integración técnica 🔌

| Recurso | Finalidad |
| :--- | :--- |
| `GET /customers` | Directorio paginado, búsqueda, filtros, ordenación y resumen de KPI. |
| `GET /customers/salespersons` | Lista de comerciales con clientes asignados para el filtro. |
| `GET /customers/relationship-matrix` | Matriz por tipología, año, comercial y criterio YTD. |
| `PATCH /customers/:clientId/client-type` | Actualiza la clasificación A–F de una cuenta. |

Todas las rutas requieren autenticación JWT. En el frontend, la ruta CRM está disponible para `ADMIN`, `DIRECCION`, `VENTAS`, `OPERACIONES`, `PRODUCCION` y `TESTER`; la restricción de cartera descrita anteriormente se aplica en la propia vista para los perfiles comerciales.

---

## 7. Consideraciones operativas ⚠️

* La vista es una herramienta de consulta y clasificación comercial; no sustituye el alta ni la modificación de datos maestros de Business Central.
* Un saldo pendiente elevado no implica por sí mismo que la cuenta esté bloqueada: ambos valores se muestran de forma independiente.
* La comparación YTD debe interpretarse con el mismo corte temporal para evitar atribuir a crecimiento lo que sea simplemente diferencia de días transcurridos.
* Las categorías A–F son un dato de gestión comercial. Conviene acordar sus criterios de asignación y revisar periódicamente las cuentas *Sin clasificar* para que la matriz sea accionable.


## Manual práctico de usuario

Para formación desde cero, consulta el [manual de CRM Clientes y Contactos](../../manuales/crm-clientes-contactos/manual-crm-clientes-contactos.md), edición 22/10/2026, con capturas reales, clasificación A-F, matriz YTD, procedimientos y ejemplos.


## Alcance de cartera y manual actualizado - 22/10/2026

El backend resuelve la cartera desde el perfil autenticado: ADMIN, DIRECCION, TESTER y PRODUCCION tienen alcance global; los demás roles necesitan código comercial. No se acepta un filtro enviado por el navegador como sustituto de esa restricción. El permiso de acceso a la vista se sigue asignando desde la gestión de roles. El alcance de datos no concede por sí solo edición de actividades o invitados. Pendiente comprobar por completo TESTER/PRODUCCION en la interfaz, además del cambio del backend.

El manual ilustrado se actualiza a edición 1.1 (22/10/2026), con procedimientos de cartera, búsqueda sin tildes en Contactos, convocatorias y agenda semanal compacta. Las capturas del directorio conservan su fecha de captura del 19/10; los nuevos esquemas no se presentan como capturas de producción.


### Acceso al manual dentro de la app - 22/10/2026

El acceso al manual se mantiene únicamente en **Ayuda → Manuales de usuario** (`/help/manuals`); no se muestran enlaces adicionales en Clientes, Contactos ni en la ficha del contacto. La sección **Ayuda → Manuales de usuario** ofrece el mismo PDF con versión, fecha y tamaño, y acciones de visualización y descarga. Requiere sesión activa y permisos de CRM y Clientes o Contactos; el backend los vuelve a comprobar al entregar el archivo. Véase [Ayuda y manuales](../06_administracion_configuracion/ayuda_manuales_usuario.md).

### Contactos compactos en la ficha del cliente - 26/10/2026

Cada persona de contacto ocupa una sola fila en la ficha compartida. El nombre y el cargo se recortan si no caben; el detalle completo puede consultarse pasando el cursor o abriendo la ficha. Al pulsar el nombre se navega a `/crm/contacts?contactId=…` y se abre ese contacto directamente. Los iconos de correo, teléfono, móvil y LinkedIn conservan sus acciones independientes, incluida la edición de LinkedIn. Se mantienen los estilos claro/oscuro y los permisos existentes de la vista Contactos. El cambio se aplica en CRM, Ventas y demás accesos a `CustomerDetailDrawer`; no modifica datos de Business Central. Pendiente de aceptación visual en la app.

### Segmentos y potencialidad anual - 26/10/2026 (histórico)

Estado inicial de la entrega del 26/10, sustituido por la actualización del 02/11: la ficha incorporó una tabla con Segmento, Potencialidad €/año y Facturación pendiente. Selector con búsqueda entre doce opciones; las familias con hijos no se seleccionan directamente. Admite varios segmentos por cliente sin duplicados, edición de importes, eliminación confirmada y total conocido. Un importe vacío significa pendiente y es distinto de cero. Admin edita globalmente y el comercial solo su cliente; el backend comprueba permisos y cartera. Las escrituras van a la nueva tabla independiente `crm_customer_segments`, sin modificar BC. Se requiere ejecutar el SQL antes de probar persistencia. Véase [instalación, estructura y validación](../../actualizaciones/2026-10-26-segmentos-potencialidad-clientes.md).

**Relación de segmentos confirmada (26/10/2026):** `crm_customer_segments.client_id` (`varchar(50)`) referencia `customers.client_id`, código estable de BC. La app y el backend utilizan este código. Si se instaló la primera versión UUID, usar el SQL de migración descrito en la documentación de la entrega, sin borrar datos.

### Manual descargable actualizado - 26/10/2026

El PDF de **Ayuda → Manuales de usuario** se actualiza a **edición 1.2, 26/10/2026**, con 35 capítulos y 43 páginas. Incluye contactos compactos con navegación directa, segmentos y potencialidad anual, referencia por `client_id` estable de BC y una sección diferenciada de Ventas-Clientes (mapa, filtros y pie de totales). Se conserva el estado pendiente de instalación/pruebas reales de segmentos. Markdown, PDF fuente y PDF/catálogo de `backend/assets/user-manuals` se mantienen coordinados y revisados visualmente. La copia local está preparada; la de producción requiere publicar estos archivos junto con la app.


### Facturación por segmento - 02/11/2026

La ficha muestra segmentos con ventas del año y potencialidades registradas. Facturación suma líneas de producto de facturas y resta abonos, sin IVA ni líneas de cuentas; los segmentos con ventas aparecen automáticamente y las líneas sin clasificar generan un aviso. Se añade dTSPres → Gauges y dTSFlow → Process-Seiko conserva el identificador previo. Las reglas de subcategoría se almacenan en `crm_segment_subcategories`; ETM con segmento explícito lo conserva y solo las once reglas ETM vacías dependen de `customers.business_model`. La potencialidad se sigue guardando en `crm_customer_segments`. El SQL fue aplicado y contrastado; la aceptación visual y funcional sigue pendiente. Véase [detalle técnico](../../actualizaciones/2026-11-02-facturacion-segmentos.md).


### Manual CRM descargable - 02/11/2026

La edición 1.3 incorpora la facturación por segmento y los segmentos Gauges y Process-Seiko. El PDF disponible en Ayuda se actualiza junto a la aplicación. La instalación en producción y la aceptación funcional de esta funcionalidad siguen pendientes.
### Segmentos y potencial - 03/11/2026

La pestaña presenta una fila por cliente y segmento con ventas históricas o potencialidad registrada. El gráfico compara facturación neta de productos del año en curso con potencialidad anual registrada; ambas responden a los filtros de vendedor, familia, segmento, estado de estimación y búsqueda de cliente. Las líneas de cuentas quedan excluidas y los abonos se restan. El aviso de líneas sin clasificar se acota por vendedor y cliente, ya que no se pueden atribuir a familia o segmento. Las cifras solo consideran clientes autorizados para el perfil, comprobados en backend. El nombre del cliente abre su ficha, desde donde se edita la potencialidad; la tabla general es de consulta. Una estimación vacía significa pendiente, no cero. La facturación anual acumulada y la potencialidad de todo el año no son periodos equivalentes.

### Segmentos sin clasificar y exportación

El filtro de segmento incluye **Sin segmento**, que muestra el detalle por cliente y producto de las líneas de producto sin clasificar del año en curso. En este modo se desactivan familia y estado de potencialidad; vendedor y búsqueda de cliente siguen disponibles. El botón Excel exporta todas las filas filtradas, incluidas las que aún no se han mostrado al desplazarse. El KPI de facturación muestra la suma de las filas seleccionadas y, por separado con un signo +, el importe sin clasificar según vendedor y cliente. Si está seleccionado Sin segmento, la cifra principal muestra ese detalle sin repetirlo. La exportación y el uso visual requieren prueba de usuario.


### Actualización CRM - 03/11/2026

La ficha compartida reúne contacto y localización en un bloque compacto. En CRM Clientes, **Segmentos y potencial** muestra tres KPI con explicación y fórmulas, tarjetas de familia y una tabla con filtros integrados, desplazamiento automático y totales. El filtro **Sin segmento** muestra productos pendientes por cliente; **Excel** exporta todas las filas filtradas. La facturación clasificada y el importe sin clasificar se presentan por separado; este último solo responde a vendedor y cliente. La potencialidad se edita desde la ficha. Verificar la vista y la descarga en la versión de aplicación utilizada.


## Actualización de permisos CRM - 5 de noviembre de 2026

El acceso a cada vista se gestiona mediante permisos de rol. Admin y Dirección tienen ámbito global en las vistas autorizadas y pueden editar los datos habilitados, crear y editar prospectos, registrar actividades y gestionar potencialidad. Pueden crear cortes manuales indicando el motivo obligatorio. El acceso individual anterior de Antoni a Oportunidades se ha retirado y depende del rol. Los seguimientos de ofertas solo se editan desde la app con fuente APP; las tablas sincronizadas desde Business Central siguen siendo de lectura. Los 11 casos funcionales fueron confirmados por el usuario; la actualización y ejecución de las pruebas automatizadas sigue pendiente.

En Contactos Prospectos la ficha muestra Información, Timeline y Eventos. El registro de emails para prospectos queda pendiente. Las indicaciones anteriores de esta documentación que limiten Dirección a consulta quedan sustituidas por esta actualización.

## Actualización: orden de familias (6 de noviembre de 2026)

En Segmentos y Potencial, los indicadores de familias visibles se ordenan: dTSTemp, dTSFlow, dTSPres, dTSLevel, dTSCal y dTSSens. El orden no altera importes ni filtros.

### Filtros de producto de Segmentos y potencialidad

La facturación y el detalle sin clasificar se pueden filtrar por familia, subfamilia intermedia y una o varias categorías finales. El Excel refleja la selección y muestra la ruta real de las líneas sin clasificar. La potencialidad anual se consulta con los filtros de producto limpios, ya que el importe se registra por cliente y segmento.

La clasificación busca el mapeo de la familia actual y la categoría final. Si la familia ha cambiado, usa el mapeo anterior cuando es el único de esa categoría final. Si hay varios mapeos y ninguno corresponde a la familia actual, las líneas quedan sin clasificar. Los mapeos sin segmento explícito de `ETM` y `DTSTEMP` clasifican según el modelo de negocio del cliente. Con modelo OEM se asignan a OEM y con otro modelo informado se asignan a Process. Sin modelo informado quedan sin clasificar.

En **Subfamilia intermedia**, `PRES-GAU` incluye toda la rama de indicadores de presión. Elige `PRES-GAU-SSG` (Presión indicadores acero inox.) o `PRES-GAU-UPG` (Presión indicadores OEM) para acotar la consulta a un grupo. **Categoría final** ofrece las categorías de la rama o del grupo seleccionado.
