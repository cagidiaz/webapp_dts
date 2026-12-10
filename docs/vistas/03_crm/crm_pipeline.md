# 📊 Documentación de Vista: CRM — Pipeline y Oportunidades Comerciales

> **Ubicación en la aplicación:** `/crm/pipeline`  
> **Acceso en menú:** CRM → *Oportunidades*  
> **Componente Contenedor Frontend:** [`CrmOpportunities.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/crm/components/CrmOpportunities.tsx)  
> **Componentes Principales Frontend:**  
> - Pestaña Prospección: [`CrmProspects.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/crm/components/CrmProspects.tsx) y [`ProspectActivities.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/crm/components/ProspectActivities.tsx)  
> - Pestaña Ofertas: [`CrmPipeline.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/crm/components/CrmPipeline.tsx)  
> - Pestaña Cortes: [`PipelineCuts.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/crm/components/PipelineCuts.tsx) y [`CutAnalytics.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/crm/components/CutAnalytics.tsx)  
> **Controladores Backend (NestJS):**  
> - `backend/src/modules/prospects/prospects.controller.ts`  
> - `backend/src/modules/quotes/quotes.controller.ts`  
> - `backend/src/modules/quotes/pipeline-cuts.controller.ts`  
> **Servicios Backend (NestJS):**  
> - `backend/src/modules/prospects/prospects.service.ts`  
> - `backend/src/modules/quotes/quotes.service.ts`  
> - `backend/src/modules/quotes/offer-followup.service.ts`  
> - `backend/src/modules/quotes/pipeline-cuts.service.ts`  
> - `backend/src/modules/quotes/offer-close-reasons.ts`  
> **Tablas de Base de Datos:**  
> - *Prospección:* `crm_prospects`, `crm_prospect_activities`, `crm_prospect_events`  
> - *Ofertas, seguimiento e historial:* `sales_quotes` (documento de BC, solo lectura para la app), `crm_offer_followups` (seguimiento), `crm_offer_activities` (historial) y `crm_activities` (eventos y correos). Las tablas `sales_quotes_crm` y `sales_quote_activities` quedan como histórico pendiente de revisión.
> - *Cortes Históricos:* `crm_pipeline_cuts`, `crm_pipeline_cut_rows`, `crm_pipeline_cut_events`  
> - *Entidades Relacionadas:* `customers` (BC), `contacts` (BC)  
> **Última actualización:** Octubre 2026

---

## 1. Propósito y Utilidad de Negocio 🎯

La pantalla **Oportunidades** (`/crm/pipeline`) es el centro neurálgico de gestión comercial y seguimiento de ventas de dTS Instruments. Su función es cubrir de punta a punta todo el embudo comercial: desde la captación y cualificación de empresas potenciales antes de que existan en el ERP, pasando por el seguimiento riguroso de cotizaciones activas, hasta la captura inmutable de fotografías históricas semanales para análisis de tendencias ejecutivas.

Para conciliar la operativa comercial ágil con la integridad absoluta de datos corporativos, la vista adopta una **arquitectura tripartita modular** orquestada por `CrmOpportunities.tsx`:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        VISTA OPORTUNIDADES (/crm/pipeline)                            │
├────────────────────────────┬────────────────────────────┬──────────────────────────────┤
│  1. Pestaña Prospección   │     2. Pestaña Ofertas     │      3. Pestaña Cortes       │
│     (CrmProspects.tsx)     │     (CrmPipeline.tsx)      │     (PipelineCuts.tsx)       │
├────────────────────────────┼────────────────────────────┼──────────────────────────────┤
│ • Leads sin cliente en BC  │ • 6 Fases abiertas en fila │ • Fotos congeladas semanales │
│ • Fases 0 y 1 (Kanban/Tab) │ • Probabilidad automática  │ • Viernes 18:00h Madrid      │
│ • Vinculación reversible   │ • Nota y motivo obligatorios│ • 8 Informes analíticos      │
│ • Seguimiento local        │ • Ganadas/Perdidas fuera   │ • Comparativa entre cortes   │
│ • Auditoría de cambios     │ • Fuentes BC vs APP        │ • Exportación CSV segura     │
└────────────────────────────┴────────────────────────────┴──────────────────────────────┘
```

> [!NOTE]
## Acceso por rol y pruebas locales — 20/10/2026

Oportunidades ya no depende de un piloto, de un correo concreto ni de `CRM_PROSPECTS_PILOT_ENABLED`. El administrador asigna el acceso desde Gestión de Usuarios mediante los permisos **CRM** y **CRM: Oportunidades** del rol; ambos deben estar concedidos. El backend comprueba estos permisos también para Admin. Si falla la comprobación, la vista muestra un aviso y no abre un pipeline alternativo.

- **Admin:** consulta global, creación de prospectos propios, edición de datos y fases de cualquier prospecto y seguimiento de cualquier comercial. No cambia propietarios; archivo, restauración y vinculación de prospectos conservan sus restricciones de propietario.
- **Dirección:** consulta global y creación de cortes manuales; sin edición comercial.
- **Otros roles autorizados, incluido Tester:** prospectos propios y ofertas de su código comercial. Un código comercial ausente no concede acceso global.
- **Business Central y n8n:** las ofertas se crean en BC. n8n actualiza el documento en `sales_quotes` y crea el seguimiento `APP` vacío cuando falta para una oferta desde 2025 que dispone de contacto válido. El CRM lee el seguimiento de `crm_offer_followups`. Con permisos de edición y de cartera, se pueden modificar las filas `APP`. Las filas `BC` o sin seguimiento se consultan en solo lectura.
- **Automatizaciones:** los cortes programados requieren `CRM_CUTS_AUTOMATION_ENABLED=true`; el calendario de prospectos requiere `CRM_PROSPECTS_OUTLOOK_ENABLED=true`. Son opciones independientes, desactivadas por defecto para las pruebas locales. Los cortes manuales siguen disponibles para Admin y Dirección.

Para probar: reiniciar la aplicación desde `C:\proyectos\webapp_dts`, acceder como Admin y abrir CRM → Oportunidades. Revisar Prospección (crear y editar), Ofertas (filtros, Kanban y tabla) y Cortes. Los cambios manuales desde la app local utilizan la misma base compartida. No se ha desplegado en producción ni cambiado permisos en Supabase.



---

## 2. Pestaña 1: Prospección Comercial (`CrmProspects.tsx`)

### 2.1 Modelo de Datos y Entidad Local
Gestiona prospectos de forma autónoma sin insertar empresas ficticias en la tabla `contacts` o `customers` sincronizadas desde Business Central:
* **Entidad `crm_prospects`:** Identificador UUID estable, `company_name` (obligatorio, normalizado en mayúsculas y sin espacios redundantes para control estricto de unicidad por comercial), `contact_name` (persona de contacto), `contact_job_title` (cargo de la persona de contacto), `email`, `phone`, `notes` (comentarios / observaciones del prospecto), `phase` (0 o 1), `owner_id` (comercial asignado; configurable por `ADMIN`), `version` (control de concurrencia optimista) y fechas de auditoría.
* **Fases del Ciclo de Prospección:**
  * **Fase 0 (Sin aproximación comercial):** Empresas objetivo identificadas o contactos preliminares sin interacción profunda.
  * **Fase 1 (Prospectos interesados):** Cuentas con interlocución técnica/comercial iniciada y necesidad confirmada.
  * **Convertidos:** Prospectos formalmente asociados a un cliente de Business Central.
* **Archivado y Restauración:** Función para archivar prospectos descartados sin eliminarlos de la base de datos (`archived_at`), permitiendo su restauración posterior en su fase original con todo su historial.
* **Asignación de Comercial (Admin):** Los usuarios con rol `ADMIN` disponen de un selector para asignar el comercial (`owner_id`) que gestionará el prospecto desde el momento de su creación o durante su edición, mientras que los comerciales registran prospectos directamente bajo su propia cartera.

### 2.2 Vinculación Reversible con Business Central
* **Sugerencias y Búsqueda en Cartera:** La ficha propone coincidencias inteligentes por nombre, CIF, email o teléfono dentro de los clientes pertenecientes a la cartera del comercial.
* **Formalización sin Oferta Previa:** Permite vincular al prospecto una vez que la empresa se da de alta en Business Central, incluso antes de emitir la primera oferta.
* **Reversibilidad Garantizada:** Si la asociación fue errónea, el comercial puede **deshacer la vinculación**; el prospecto regresa a su fase original y los contadores se recalculan de inmediato, sin desincronizar tablas del ERP.

### 2.3 Actividades y Seguimiento Local (`ProspectActivities.tsx`)
* Registra interacciones comerciales: **Nota interna**, **Tarea**, **Llamada telefónica**, **Visita a cliente**, **Videollamada** y **Visita no programada**.
* Se almacenan en la tabla `crm_prospect_activities`, con soporte de fecha, hora, ubicación física, estado (*Pendiente* / *Realizado*) y conclusiones.
* **Consulta en la Ficha de Cliente:** Al convertirse un prospecto, la ficha compartida del cliente en la WebApp (`CrmContactDetail.tsx` / `CustomerDetailDrawer.tsx`) puede consultar este histórico de prospección sin haber duplicado ni reasignado filas.

---

## 3. Pestaña 2: Pipeline de Ofertas (`CrmPipeline.tsx`)

### 3.1 Seis Fases Secuenciales en Fila Única
El tablero Kanban organiza las ofertas comerciales abiertas en 6 columnas dispuestas en **una única fila continua con desplazamiento horizontal** (evitando distribuciones partidas):

| Fase | Probabilidad Derivada | Definición Comercial |
| :--- | :---: | :--- |
| **Preliminar** | **5%** | Oferta en elaboración inicial o alcance exploratorio |
| **Presentada** | **20%** | Oferta enviada formalmente al cliente para su estudio |
| **Evaluación** | **35%** | Evaluación técnica, comparativas o pruebas en curso |
| **Negociación** | **55%** | Negociación activa de condiciones económicas, plazos o entrega |
| **Aprobación** | **75%** | Pendiente de aprobación presupuestaria o firma por el cliente |
| **Aceptada** | **90%** | Conformidad verbal o pre-adjudicación (permanece viva en el embudo) |

### Fechas de cierre y filtro comercial (18/11/2026)

Pulsa el número de **Vencidas**, **Próximas** o **Restantes** para abrir el Kanban y mostrar solo las ofertas abiertas del grupo elegido. Se mantienen visibles todas las columnas y los demás filtros se aplican conjuntamente. El filtro de año empieza en **Todos** y permite seleccionar desde **2025** hasta el año actual. Pulsa **Eliminar filtros** para limpiar el grupo, la búsqueda, el comercial y el tipo, y volver a mostrar todos los años.

**Todos** incluye las ofertas emitidas desde el 1 de enero de 2025. El Kanban, la tabla, los indicadores y la exportación comparten ese límite cuando no se elige un año.

- La fecha prevista en cada tarjeta es roja si es anterior a hoy, amarilla si corresponde a hoy o a los cuatro días naturales siguientes y gris en los demás casos. Las tarjetas de cada columna se ordenan por fecha de cierre prevista.
- El KPI **Fecha de cierre previsto** cuenta ofertas abiertas en **Vencidas**, **Próximas** y **Restantes**; este último grupo incluye las ofertas sin fecha válida. Los números y sus etiquetas comparten el color de cada categoría.
- El selector de comercial de Oportunidades excluye a Joaquim Pla por su nombre. La exclusión de la lista no modifica roles, permisos ni registros.

### 3.2 Desacoplamiento de Ganadas y Perdidas
* Las ofertas con resultado **Ganada (100%)** o **Perdida (0%)** ya no ocupan columnas en el Kanban para no saturar la vista operativa del comercial.
* Se gestionan mediante selectores de estado, tablas analíticas y gráficos de causas de cierre.

### 3.3 Regla Estricta de Transición con Nota y Actividad Obligatorias
* Se elimina cualquier opción de «cambio de fase rápido sin nota».
* Al mover una oferta (arrastrándola o desde el drawer), el sistema exige:
  1. **Tipo de Interacción:** Nota, Llamada, Visita, Videollamada, etc.
  2. **Nota Comercial Explicativa:** Justificación detallada del avance o retroceso.
  3. **Fecha de Cierre Previsto:** Estimación temporal actualizada de resolución.
* La mutación se ejecuta como una **transacción atómica en el backend** que guarda la nueva fase, registra la actividad y actualiza la auditoría bajo control de versión.

### 3.4 Catálogo Aprobado de Motivos de Cierre
Al marcar una oferta como Ganada o Perdida, el comercial debe seleccionar obligatoriamente un motivo del catálogo oficial validado en el servidor:

* **Motivos de Oferta Ganada:**
  1. `Precio`
  2. `Servicio`
  3. `Producto`
  4. `Propuesta de valor`
  5. `Afinidad`
* **Motivos de Oferta Perdida:**
  1. `Precio`
  2. `Servicio`
  3. `Financiación / Condiciones de pago`
  4. `Relación cliente`
  5. `Producto`
  6. `Capacidad de producción`
  7. `Compromiso con otros`
  8. `Falta de financiación`
  9. `Documentación / Certificados`

### 3.5 Datos de la oferta y seguimiento comercial
* **Datos Documentales (BC):** Cliente, importes brutos, descuentos, fecha de emisión y estado contable proceden de Business Central (solo lectura).
* **Seguimiento comercial:** Las ofertas almacenan su seguimiento en tablas independientes (`crm_offer_followups` y `crm_offer_activities`), evitando que sincronizaciones automáticas de n8n sobrescriban fases, notas o probabilidades locales.
* **Lectura y edición de ofertas:** El listado y la ficha leen de `sales_quotes` solo los campos del documento. Fase, probabilidad, tipo, cierre previsto, fecha de finalización, motivos y observaciones salen de `crm_offer_followups`, incluidos los campos vacíos. Las ofertas sin ficha nueva quedan en consulta con el seguimiento vacío. Oportunidades y la pestaña Ofertas de Contactos utilizan la misma ficha y el mismo guardado con versión. Las notas de cambio de fase y la auditoría siguen en el historial CRM.
* **Alcance de la migración:** El listado, los filtros, los KPI, la ficha, la edición, los cortes nuevos, el selector de ofertas del complemento de Outlook y la vinculación de eventos usan el seguimiento de `crm_offer_followups`. El usuario confirmó las pruebas locales de los cortes, el complemento y la vinculación de eventos, y las pruebas del workflow publicado de n8n. La [nota técnica](../../actualizaciones/2026-12-01-seguimiento-ofertas-crm-y-n8n.md) recoge los pendientes antes de retirar el esquema antiguo.

---

## 4. Pestaña 3: Cortes del Pipeline y Analítica Histórica (`PipelineCuts.tsx`)

### 4.1 Fotografías Temporales Inmutables
* **Corte Automático Semanal:** Con `CRM_CUTS_AUTOMATION_ENABLED=true` y un primer corte publicado, la hora programada es el **viernes a las 18:00 de Madrid**. La fotografía refleja la hora real de captura que indica la aplicación. Si el servicio ejecuta un corte más tarde, la fotografía no reconstruye el estado del viernes.
* **Cortes Manuales:** En **CRM → Oportunidades → Cortes**, Admin o Dirección introducen un motivo y pulsan **Crear corte manual**. Cuando está publicado, se puede consultar y descargar en CSV. Los comerciales autorizados consultan solo su ámbito congelado.
* **Datos capturados:** Los cortes nuevos congelan el importe sin IVA y los datos de documento de `sales_quotes`, el seguimiento de `crm_offer_followups` y la próxima acción pendiente de los eventos vinculados. También guardan los prospectos. Una oferta sin seguimiento conserva los datos de BC y aparece en **Calidad de datos** con el seguimiento vacío.
* **Inmutabilidad y Revisiones:** Un corte publicado (`PUBLISHED`) jamás se altera. Si se produce una corrección operativa, se crea una nueva captura denominada *Revisión* enlazada al corte original mediante `supersedes_id`.
* **Comparaciones:** El histórico anterior se vació el 10 de diciembre de 2026. La comparación de movimientos requiere dos cortes con las mismas reglas. Los cortes nuevos aplican las fases del CRM y el CSV se exporta sin la columna Fuente.

### 4.2 Ocho Informes Analíticos Congelados (`CutAnalytics.tsx`)
Al seleccionar un corte publicado, la pantalla despliega un panel de inteligencia de negocio con 8 informes que operan exclusivamente sobre los datos congelados:
1. **Resumen Ejecutivo:** Total nominal y valor ponderado global de la cartera en esa fecha.
2. **Matriz Mensual:** Cruce matricial de ofertas abiertas distribuidas por mes previsto de cierre y fase de madurez.
3. **Calidad del Dato:** Auditoría de oportunidades sin interlocutor asignado o sin fecha de cierre.
4. **Cierres Vencidos:** Ofertas cuya fecha de cierre prevista expiró respecto a la fecha de captura del corte.
5. **Próximas Acciones:** Compromisos y tareas comerciales pendientes de resolución.
6. **Motivos de Ganadas y Perdidas:** Desglose porcentual y nominal de las causas de adjudicación y descarte.
7. **Evolución de Prospección:** Recuento de empresas en Fase 0, Fase 1 y total de conversiones logradas.
8. **Comparativa Dinámica entre Dos Cortes:** Permite contrastar dos cortes temporales para auditar el movimiento neto: qué ofertas avanzaron de fase, cuáles aumentaron importe, qué oportunidades entraron nuevas y cuáles salieron de cartera.

---

## 5. Fórmulas de KPIs y Reglas de Negocio 📐

* **Base Imponible sin IVA:** Todos los importes (€) mostrados en la vista y en los cortes se calculan siempre sobre la base imponible neta sin impuestos.
* **Valor Ponderado de Cartera:**
  $$\text{Valor Ponderado} = \sum_{\text{ofertas abiertas}} \left( \text{Importe Base} \times \frac{\text{Probabilidad Derivada}}{100} \right)$$
* **Tasa de Cierre Comercial (%):**
  $$\text{Tasa de Cierre} = \frac{\text{Ofertas Ganadas}}{\text{Ofertas Ganadas} + \text{Ofertas Perdidas}} \times 100$$
* **Tratamiento de Importes Desconocidos:** Si una oferta de la aplicación aún no dispone de valoración documental en BC, el sistema la computa como importe desconocido (`—`), sin forzar un cero artificial que distorsione los promedios ni la tasa ponderada.

---

## 6. Control de Acceso (RBAC) y Seguridad por Cartera 👥

| Rol Corporativo | Permisos en Prospección | Permisos en Pipeline de Ofertas | Permisos en Cortes y Analítica |
| :--- | :--- | :--- | :--- |
| **`VENTAS` / `OPERACIONES`** | Crear, editar y gestionar prospectos de **su propia cartera**. Vincular/desvincular clientes propios. | Mover fases de sus ofertas con nota/motivo obligatorio. Ver solo su cartera. | Consultar y exportar fotografías congeladas correspondientes a su ámbito. |
| **`DIRECCION`** | Consulta global de todas las carteras y prospectos de la compañía. | Consulta global de todo el pipeline y métricas consolidadas (sin arrastre de ofertas ajenas). | Consulta y exportación de todos los cortes e informes. Crear cortes manuales con motivo. |
| **`ADMIN`** | Control total. Puede editar datos de prospectos ajenos preservando la autoría original. | Control total del pipeline, parámetros y tipologías. | Consulta global, generación de cortes manuales y reintento de capturas fallidas. |
| **`TESTER`** | Acceso mediante los permisos CRM/Oportunidades; prospectos propios. | Idéntico a rol comercial en su código comercial asignado. | Consulta de cortes según su ámbito autorizado. |

---

## 7. Endpoints API Clave del Backend 🔌

```
# Prospección
GET    /crm-prospects/access                   -> Verifica permisos y alcance del usuario
GET    /crm-prospects?status=&search=&page=    -> Listado paginado de prospectos
GET    /crm-prospects/:id                      -> Detalle con historial de auditoría
POST   /crm-prospects                          -> Alta de prospecto (unicidad por comercial)
PATCH  /crm-prospects/:id                      -> Edición de prospecto con control de versión
POST   /crm-prospects/:id/archive              -> Archivar prospecto
POST   /crm-prospects/:id/restore              -> Restaurar prospecto archivado
GET    /crm-prospects/:id/clients?search=      -> Búsqueda de clientes en cartera para vincular
POST   /crm-prospects/:id/link                 -> Vincular a cliente de Business Central
POST   /crm-prospects/:id/unlink               -> Deshacer vinculación de cliente

# Actividades de Prospección
GET    /crm-prospects/:id/activities           -> Listado de actividades locales del prospecto
POST   /crm-prospects/:id/activities           -> Registrar actividad local
PATCH  /crm-prospects/:id/activities/:actId    -> Completar / editar actividad

# Ofertas y Fases
GET    /quotes/crm                             -> Pipeline de ofertas con seguimiento del CRM
GET    /quotes/crm/pilot/close-reasons         -> Catálogo oficial cerrado de motivos de cierre
PATCH  /quotes/:id/followup                    -> Transición de fase con nota, fecha y motivo

# Cortes y Analítica
GET    /crm-pipeline-cuts/access               -> Permisos de creación y consulta de cortes
GET    /crm-pipeline-cuts                      -> Histórico de ejecuciones y estado de cortes
POST   /crm-pipeline-cuts                      -> Creación de corte manual (requiere motivo)
GET    /crm-pipeline-cuts/:id                  -> Detalle de filas congeladas del corte
GET    /crm-pipeline-cuts/:id/reports          -> Los 8 informes analíticos congelados
GET    /crm-pipeline-cuts/:id/compare/:baseId  -> Informe comparativo diferencial entre 2 cortes
GET    /crm-pipeline-cuts/:id/export           -> Descarga CSV segura de la fotografía
```


### Finalización de oferta sin informar (20/10/2026)

En Oportunidades y en la ficha del contacto, la fecha de finalización se muestra vacía cuando el valor recibido es nulo o `0001-01-01` (incluido su formato con hora). Las fechas reales se conservan. Es una corrección de visualización: no modifica los registros importados desde Business Central.


### Embudo de seis columnas ajustado al ancho (20/10/2026)

Las seis fases abiertas se presentan en una sola fila de columnas iguales, sin separación entre columnas ni ancho mínimo que fuerce desplazamiento horizontal. El margen lateral interior se reduce a 4 px y las cabeceras pueden repartir su contenido en varias líneas. Se mantienen los tamaños de letra, los filtros, el arrastre, la vista tabla y los modos claro y oscuro. La altura y el desplazamiento vertical de cada columna se conservan.


## Actualización de permisos CRM - 5 de noviembre de 2026

El acceso a cada vista se gestiona mediante permisos de rol. Admin y Dirección tienen ámbito global en las vistas autorizadas y pueden editar los datos habilitados, crear y editar prospectos, registrar actividades y gestionar potencialidad. Pueden crear cortes manuales indicando el motivo obligatorio. El acceso individual anterior de Antoni a Oportunidades se ha retirado y depende del rol. El seguimiento de las ofertas se edita en el CRM según los permisos y la cartera; las tablas sincronizadas desde Business Central siguen siendo de lectura. Los 11 casos funcionales fueron confirmados por el usuario; la actualización y ejecución de las pruebas automatizadas sigue pendiente.

En Contactos Prospectos la ficha muestra Información, Timeline y Eventos. El registro de emails para prospectos queda pendiente. Las indicaciones anteriores de esta documentación que limiten Dirección a consulta quedan sustituidas por esta actualización.


## Contactos Prospectos: ficha, edición y filtro por vendedor - 5 de noviembre de 2026

CRM - Contactos incluye Contactos Prospectos con tabla de contactos activos y acceso a la ficha completa. Admin y Dirección disponen de un filtro por comercial; el backend lo aplica antes de paginar y protege las carteras de otros roles. La ficha presenta Información, Timeline y Eventos. El botón Editar abre el formulario lateral con los datos existentes del prospecto y permite guardar con control de versión. Se conservan las acciones de vinculación y seguimiento existentes. El registro de emails para prospectos queda pendiente.

La compilación y la prueba específica del filtro se completaron; la validación visual y funcional del formulario lateral queda pendiente. Las pruebas automatizadas anteriores de permisos necesitan actualización y ejecución.

## Actualización: Prospección en Oportunidades (6 de noviembre de 2026)

Admin y Dirección pueden filtrar el Kanban y la tabla por propietario; el filtro se aplica en el servidor y reinicia la página. El desplegable excluye perfiles de Administración. La opción Todos incluye la cartera completa accesible, incluidos prospectos de Administración. Al seleccionar una tarjeta o fila se abre el formulario lateral de edición o consulta; desde él se puede acceder a vinculación e historial.

Solo Admin dispone de Eliminar prospecto. La confirmación advierte de que se borran de forma definitiva el prospecto, sus actividades e historial del CRM. Los eventos ya creados en Outlook y los clientes de Business Central no se eliminan. La operación requiere la versión actual y se realiza en una transacción; no modifica tablas sincronizadas de BC.

## Kanban de ofertas: tarjetas y totales por fase (6 de noviembre de 2026)

En Oportunidades > Ofertas, cada tarjeta del Kanban muestra el número de oferta y la fecha de cierre prevista, el cliente y, debajo, el contacto. A la derecha del contacto y en la misma línea se muestra el importe total de la oferta sin IVA, con dos decimales. Si no existe un nombre disponible se muestra «Sin contacto asignado». Al abrir la tarjeta se consulta el resto de datos. Cada una de las seis columnas muestra el número de ofertas y «Ofertado: importe (Pond: importe)»: respectivamente, la suma sin IVA y la suma de los valores ponderados de las ofertas de la fase según los filtros activos. Los importes de columna se redondean a euros enteros y el símbolo € va junto a la cifra; el texto utiliza el color de la fase.

La vista de tabla conserva los filtros y abre la ficha al pulsar una fila. Tiene cabecera fija, desplazamiento vertical y horizontal dentro del área de la tabla y muestra las filas en bloques de 50 al bajar. La consulta inicial sigue recuperando todas las ofertas para calcular los indicadores y el Kanban; los bloques limitan las filas representadas, no las descargadas. Cambiar los filtros reinicia la cantidad visible.

El seguimiento activo se lee y edita en `crm_offer_followups` según los permisos y la cartera. Si falta el seguimiento, la ficha indica que está pendiente de sincronización. Desde el 10 de diciembre de 2026, la tabla de seguimiento ya no contiene `source`. n8n sincroniza el contacto desde Business Central y conserva los campos comerciales editados en el CRM.

## Actualización: Exportación XLSX y mejoras en filtros de Ofertas (10 de noviembre de 2026)

En **CRM → Oportunidades (Pestaña Ofertas)** se incorporan las siguientes mejoras funcionales y de diseño:

1. **Diseño y Estados de Botones de Filtro:**
   - Los botones de navegación y filtro superior (*Ofertas abiertas*, *Ganadas*, *Perdidas* y *Todas en tabla*) ahora utilizan el diseño oficial de la aplicación (`#003E51` primario en estado activo, bordes sutiles, efecto hover con desplazamiento `-translate-y-px`, sombra e iconos identificativos).
2. **Exportación XLSX:**
   - **Tablero Kanban:** Botón de exportación global (*Exportar Pipeline (XLSX)*) que genera un archivo multi-hoja con una pestaña por cada fase abierta del embudo y dos pestañas adicionales (*Ganadas* y *Perdidas*), cada una con fila de totales con sumas de importe y valor ponderado. Cada columna individual del Kanban cuenta además con un botón de descarga directa para exportar solo las ofertas de esa fase.
   - **Modo Tabla:** Botón *Exportar Tabla (XLSX)* para descargar el conjunto filtrado visible.
3. **Filtro por Columnas / Fases en Modo Tabla:**
   - Integrado en la cabecera de la propia tabla, se añade una barra de botones para filtrar rápidamente por fase individual (*Preliminar*, *Presentada*, *Evaluación*, *Negociación*, *Aprobación*, *Aceptada*, etc.) con contador de ofertas en cada botón o ver *Todas las fases*.

## Actualización: conclusiones ampliadas en prospectos (9 de noviembre de 2026)

Al crear, editar o completar una actividad de prospecto, **Ampliar** abre un editor grande de conclusiones. Aplicar devuelve el texto al formulario; Cancelar descarta los cambios de la ventana. El evento se guarda con su botón habitual. Se conserva el límite de 10.000 caracteres y los permisos existentes. La validación visual y funcional en la aplicación queda pendiente.

## Eventos de contactos prospectos y avisos de asignación (10 de noviembre de 2026)

En la ficha de Contactos Prospectos, Eventos utiliza los mismos filtros por tipología y estado, contadores y colores que la ficha de contacto BC. Los filtros incluyen reuniones internas, aunque todavía no se pueden crear actividades de ese tipo en prospectos. Las tarjetas distinguen pendientes, realizados y eventos vencidos o terminados que necesitan conclusiones. El historial y las actividades siguen en las tablas de prospectos; la eliminación individual de actividades de prospectos todavía no está disponible. La validación visual y funcional en la aplicación sigue pendiente.

Cuando una persona crea o reasigna un prospecto a otro usuario, el historial CRM registra un aviso pendiente para el destinatario, incluso si ambos comparten rol. Al abrir el prospecto, solo el propietario destinatario marca el aviso como leído; que lo consulte Administración no lo hace por él. Una reasignación cancela el aviso anterior. Los avisos solo se muestran para prospectos activos no convertidos y no se crean retroactivamente. El flujo utiliza `crm_prospect_events`, sin crear una tabla ni modificar datos de BC.

## Ordenación y fecha de cierre prevista en tarjetas del Kanban (11 de noviembre de 2026)

En **CRM → Oportunidades (Pestaña Ofertas)** en modo piloto, cada columna del Kanban ordena sus tarjetas de forma ascendente por **fecha de cierre prevista** (`cierreprev_date`), dejando al final aquellas que no tienen una fecha válida asignada. Además, la etiqueta superior derecha de cada tarjeta pasa a mostrar la fecha de cierre prevista (`DD/MM/YYYY` o `Sin fecha`).

### Actualización del historial de ofertas 12 de noviembre de 2026

El backend consulta las actividades de oferta en `crm_offer_activities` y los correos con oferta guardada en `crm_activities`. El complemento registra la asociación en el correo y, cuando existe seguimiento, también en el historial CRM. Ya no se consulta ni escribe `sales_quote_activities` desde estos flujos: la tabla y sus datos restantes se conservan, pero las entradas que solo existan allí no se migran ni aparecen automáticamente en el historial nuevo. La auditoría y las notas de cambio de fase se conservan y protegen.

Comprobación automática inicial: compilación backend y 40 pruebas. El usuario confirmó posteriormente la vinculación de eventos en la app local.

### Eventos vinculados a ofertas 12 de noviembre de 2026

El formulario de creación y edición de actividades del contacto muestra **Oferta vinculada (opcional)** y consulta las ofertas abiertas de la empresa. Se requiere contacto para asociar una oferta y se permite elegir una sola. Una coincidencia con el título solo propone la oferta y exige confirmación. Se puede corregir o quitar el vínculo sin borrar el evento; la relación se conserva si la oferta se cierra posteriormente.

La ficha de oferta incorpora **Historial de eventos**, que reúne cronológicamente los eventos vinculados y los cambios y correos disponibles en el historial CRM. Cada registro muestra su tipo en una línea compacta; pulsar un evento abre el formulario compartido y pulsar un registro histórico muestra su detalle. El botón **Crear evento**, junto al título, abre el formulario con la oferta preseleccionada: desde Oportunidades se selecciona antes un contacto de la empresa; desde la ficha de contacto se utiliza ese contacto. La próxima acción corresponde al primer evento pendiente con fecha. Los cortes nuevos usan esa acción y los ya publicados se conservan.

Técnicamente la relación se guarda en `crm_activities.oferta_vinculada`, identifica la oferta por número y no modifica tablas sincronizadas con Business Central. Los campos de seguimiento de ofertas BC siguen siendo de solo lectura. El propietario del evento, Admin y Dirección pueden cambiar la relación dentro de su ámbito. El selector y los endpoints verifican empresa, contacto, cartera y estado de la oferta.

El selector y la validación al guardar consultan `sales_quotes` para identificar la oferta y su empresa. La fase se toma de `crm_offer_followups` por `document_no`. Las ofertas sin fase pueden vincularse. Las ganadas, perdidas, canceladas o rechazadas no admiten vínculos nuevos. Cerrar la oferta después conserva sus eventos vinculados.

El usuario confirmó la vinculación tras migrar la lectura al seguimiento del CRM. Queda por comprobar la versión desplegada y revisar los datos históricos antes de retirar el esquema antiguo.
El formulario de oferta se ha estrechado 50 píxeles respecto al tamaño anterior. La cabecera reúne importe original, previsión ponderada y probabilidad de éxito en solo lectura; los parámetros comerciales usan dos columnas. El contacto del comprador ocupa una línea con iconos de correo y teléfono cuando existen y permite abrir su ficha. Se retiró el campo de observaciones del formulario sin eliminar sus datos. Los formularios ocultos de planificación y de creación manual antigua se han retirado del código de estas fichas.
