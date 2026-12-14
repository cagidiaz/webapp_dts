# Manual de Usuario — WebApp dTS Instruments

> **Entrega del 19/10/2026, pendiente de despliegue:** Outlook verificado para todos los perfiles activos con permiso CRM por rol. Sin listas por correo ni flags de piloto. Ajustes utiliza el ZIP Classic 1.1.0 y la vinculación de equipos. Véase «Uso general de Outlook verificado» al final; las secciones anteriores fechadas describen entregas históricas.

> Guía operativa y técnica del sistema **dTS Instruments WebApp**. Este documento describe el funcionamiento de cada módulo, la interpretación de KPIs, el flujo de datos sincronizado con Microsoft Dynamics 365 Business Central y las herramientas de productividad comercial.

---

## 📑 Índice de Módulos
1. [Panel de Control (Dashboard Principal)](#1-panel-de-control-dashboard-principal)
2. [Módulo de Ventas y Gestión Comercial](#2-módulo-de-ventas-y-gestión-comercial)
   - [2.1 Cartera de Clientes & Inteligencia Geográfica](#21-cartera-de-clientes--inteligencia-geográfica)
   - [2.2 Presupuestos y Seguimiento de Objetivos (Ventas vs Ppto)](#22-presupuestos-y-seguimiento-de-objetivos-ventas-vs-ppto)
   - [2.3 Presupuesto por Product Manager (PM)](#23-presupuesto-por-product-manager-pm)
   - [2.4 Pedidos de Venta (Cartera y Pendientes)](#24-pedidos-de-venta-cartera-y-pendientes)
   - [2.5 Catálogo de Productos y Stock](#25-catálogo-de-productos-y-stock)
   - [2.6 Histórico de Facturación (Documentos y Líneas)](#26-histórico-de-facturación-documentos-y-líneas)
   - [2.7 Movimientos de Valor (Auditoría de value_entries)](#27-movimientos-de-valor-auditoría-de-value_entries)
   - [2.8 Ofertas Comerciales (Seguimiento, KPIs y Totales)](#28-ofertas-comerciales-seguimiento-kpis-y-totales)
3. [Módulo de CRM y Productividad Comercial](#3-módulo-de-crm-y-productividad-comercial)
   - [3.1 Oportunidades: Prospección, Pipeline de Ofertas y Cortes Históricos](#31-oportunidades-prospección-pipeline-de-ofertas-y-cortes-históricos)
   - [3.2 Contactos, Cuentas y Timeline de Actividades](#32-contactos-cuentas-y-timeline-de-actividades)
   - [3.3 Pestaña de Emails y Envío Directo por Exchange](#33-pestaña-de-emails-y-envío-directo-por-exchange)
   - [3.4 Complemento de Outlook (Add-in dTS CRM)](#34-complemento-de-outlook-add-in-dts-crm)
   - [Nombres de adjuntos en Emails y Timeline](#nombres-de-adjuntos-en-las-tarjetas-de-correo)
4. [Módulo de Compras](#4-módulo-de-compras)
   - [4.1 Directorio de Proveedores](#41-directorio-de-proveedores)
   - [4.2 Pedidos de Compra](#42-pedidos-de-compra)
5. [Módulo de Finanzas y Análisis Económico](#5-módulo-de-finanzas-y-análisis-económico)
   - [5.1 Análisis de Balances y Cuentas de Resultados](#51-análisis-de-balances-y-cuentas-de-resultados)
   - [5.2 4 Puntos Clave y 20 Ratios Financieros](#52-4-puntos-clave-y-20-ratios-financieros)
   - [5.3 Gráficos de Ratios y Simulador Financiero](#53-gráficos-de-ratios-y-simulador-financiero)
6. [Configuración, Seguridad y Control de Acceso (RBAC)](#6-configuración-seguridad-y-control-de-acceso-rbac)
   - [6.1 Ajustes Generales y Preferencias de Outlook](#61-ajustes-generales-y-preferencias-de-outlook)
   - [Modo mantenimiento de PULSE](#modo-mantenimiento-de-pulse)
   - [6.2 Generador de Presupuestos de Ventas (Plantillas Excel)](#62-generador-de-presupuestos-de-ventas-plantillas-excel)
   - [6.3 Gestión de Usuarios y Roles](#63-gestión-de-usuarios-y-roles)
   - [6.4 Inmutabilidad y Seguridad de Datos](#64-inmutabilidad-y-seguridad-de-datos)

---

## 1. Panel de Control (Dashboard Principal)
El **Panel de Control** (`/dashboard`) es el centro de mando visual para la monitorización ejecutiva y comercial en tiempo real.

* **Tarjetas KPI Superiores**:
  * **Ventas YTD vs Ppto YTD**: Compara la facturación neta real acumulada desde el 1 de enero hasta la fecha actual con el presupuesto acumulado proporcional exacto (*día a día*).
  * **Clientes Nuevos**: Panel de captación con desglose de facturación generada por clientes captados en el año (`FACT`), total de nuevas altas registradas (`TOTAL`) y clientes nuevos sin venta inicial (`S/VTA`).
  * **Cartera de Pedidos y Pendientes**: Muestra el total valorado de pedidos de venta abiertos (`CARTE`) y la mercancía despachada pendiente de emitir factura (`PEND`).
  * **Objetivo Anual (Velocímetro)**: Medidor circular interactivo que refleja el porcentaje de consecución del presupuesto total de facturación anual.
* **Gráficos de Tendencia**:
  * **Evolución Mensual (Real vs Presupuesto vs LY)**: Gráfico de barras combinadas con la facturación real mensual (azul corporativo `#003E51`), el objetivo fijado (cian `#00B0B9`) y una línea punteada de referencia con las ventas del año anterior (*Last Year*), permitiendo analizar estacionalidad y desvíos.
* **Adaptación por Rol**:
  * Los roles `ADMIN` y `DIRECCION` acceden a la visión consolidada corporativa.
  * Los roles `VENTAS` y `OPERACIONES` cargan de forma predeterminada el panel comercial filtrado por su ámbito de asignación.

---

## 2. Módulo de Ventas y Gestión Comercial

### 2.1 Cartera de Clientes & Inteligencia Geográfica
Ubicado en `/sales/customers`, ofrece un directorio analítico de clientes con facturación multianual (2023–2026 YTD), plazos de pago y geolocalización cartográfica. La vista empieza directamente con el mapa, sin la anterior fila de cuatro KPI superiores. El resumen de clientes y ventas se consulta en el pie fijo de la tabla.

* **Mapa Interactivo de Inteligencia Geográfica (Península Ibérica, Canarias y Portugal)**:
  * Proyección cartográfica dual D3 con recuadro específico e inset dedicado para Canarias.
  * **Filtrado Geográfico Bidireccional**: Al hacer clic en cualquier provincia o distrito, el territorio se resalta con relleno cian (`#00B0B9`) y contorno blanco de `1.3px`, atenuando las demás zonas y filtrando simultáneamente el ranking lateral y la tabla de clientes.
  * **Selección coordinada**: Permite pasar de una provincia a otra sin desmarcar antes la anterior. La tabla indica carga mientras llega la consulta; la duración depende de la conexión.
  * **Pin Vectorial 3D Verde Esmeralda**: Al pasar el ratón sobre cualquier cliente del ranking o del mapa, proyecta su ubicación geográfica aproximada con un halo de radar concéntrico.
* **Días Reales de Cobro (Cálculo Híbrido Contractual + Mora)**:
  * Combina los términos contractuales de Business Central (`payment_terms_code`, ej. *Contado*, *30d*, *60d*) con el cálculo proporcional de retraso por saldo vencido impagado (`balance_due_lcy > 0`).
  * Muestra el plazo al corriente (ej. `30d`) o con badge de advertencia si existe demora (ej. `78d (+18d mora)`).
* **Mercado Internacional / Exportación**:
  * Identificación automática de clientes con sede fuera de España y Portugal con su respectiva bandera nacional y código de país.
  * Botón interactivo en cabecera del mapa (`🌍 Ver Internacionales`) para filtrar simultáneamente en servidor (`territory=INTL`) y visualizar de forma dedicada los clientes extranjeros en el ranking lateral y la tabla.
* **Tabla de Alto Rendimiento y Filtros Avanzados**:
  * Scroll continuo y memoización de filas con buffer de 40 clientes.
  * Columnas secundarias (*Territorio*, *Mercado*, *Mod. Negocio*) configurables en el popover selector y optimizadas para evitar scroll horizontal.
  * Filtros por Tipo de Cliente (A–F), Términos de Pago, Vendedor, Portes y Mercado (con desplegable acotado a 5 elementos visibles).
  * Exclusión de clientes comodín de sistema (`9999999`).
  * Exportación completa a Excel (`.xlsx`) con desglose de días pactados, demora y totales.

Consulta la [guía paso a paso de filtros y totales](#ventas--clientes-guía-de-filtros-y-totales---23102026) para seleccionar una provincia, interpretar el ranking y utilizar el nuevo pie de la tabla.

---

### 2.2 Presupuestos y Seguimiento de Objetivos (Ventas vs Ppto)

Las dos vistas de presupuestos usan el mismo diseño de tablas y pestañas que el CRM. **Exportar XLSX** está a la derecha de las pestañas y descarga la vista activa.

En el **Catálogo de Productos**, **Ventas vs Presupuestos** y **Presupuesto por Product Manager**, elige **Familia**, luego **Subfamilia intermedia** y, si necesitas más detalle, **Categoría final**. En **Subfamilia intermedia**, `PRES-GAU` incluye toda la rama de indicadores de presión. Elige `PRES-GAU-SSG` (Presión indicadores acero inox.) o `PRES-GAU-UPG` (Presión indicadores OEM) para acotar la consulta a un grupo. **Categoría final** ofrece las categorías de la rama o del grupo seleccionado. Los Excel de presupuestos registran la selección en la hoja **Filtros de producto**.

Ubicado en `/sales/budgets`, es la pantalla neurálgica de seguimiento del grado de cumplimiento comercial frente al plan anual de dTS Instruments.

* **Bandeja Superior de KPIs**:
  * **Facturación (Items)**: Facturación neta devengada exclusivamente en líneas de catálogo (`Item`), aislando costes accesorios y anticipos para una comparación estrictamente homogénea frente al presupuesto anual.
  * **Objetivo Presupuestado**: Cuota comercial acumulada en el periodo seleccionado.
  * **Desviación Nominal (€) y Cumplimiento (%)**: Brecha absoluta y porcentual con código de color dinámico (verde para superávit, rojo para déficit) y micro-indicadores visuales.
  * **Cartera de Pedidos (Neta)** y **Pendiente de Facturar (Neto)**: Pedidos abiertos y albaranes entregados sin facturar, netos de la deducción cliente por cliente de prepagos vivos aplicados.
* **Modal de Transparencia Contable e Información (`InfoPopover`)**:
  * Al pulsar el icono `ℹ️` en **Facturación**, se despliega una ventana informativa con el desglose completo del periodo: *Venta Neta de Producto*, *Portes y Transportes (Cuenta 624)*, *Otras Cuentas Contables*, *Prepagos Vivos (PFV)* y *Total Facturación Documental*.
  * Al pulsar el icono `ℹ️` en **Cartera Pedidos**, se despliega el desglose que distingue los pedidos de producto (*Items*), las líneas de cuentas contables del resto de clientes (*Cuentas G/L Diferentes a SEIKO*) y los pedidos en cartera de **SEIKO FLOWCONTROL GMBH (CL100427)**, totalizando de manera explícita la suma neta viva.
* **Pestaña Por segmentos**. Ábrela en la cabecera de la tabla. Elige el ejercicio y los meses. Después selecciona uno o varios valores en **Segmento** o usa el buscador de clientes situado a su lado. Puedes combinar ambos filtros con comercial, familia y subfamilia. Revisa las ventas, el presupuesto, la desviación, el cumplimiento y las ventas del año anterior. **Exportar** descarga el resumen filtrado con su total. Los KPI y el gráfico general permanecen en su sitio al cambiar de pestaña. Si aparece **Sin segmento**, ese importe sigue incluido en el total.
* **Pestañas de detalle de ventas**:
  * **`[ 🏢 Por Clientes ]`**: Vista analítica clásica desagregada cliente a cliente con scroll infinito reactivo, badges para clientes nuevos (`NUEVO`), detección de saldo en prepagos vivos (`Prepago: X €`), tratamiento de meta agregada para clientes nuevos (`99999999`) y fila de totales fijos.
  * **`[ 👥 Por Comercial ]`** (o **`[ 👤 Mi Rendimiento ]`** para usuarios con rol comercial): Tabla de control y productividad comercial con 3 sub-pestañas especializadas:
    1. *Rendimiento y Cumplimiento*: FV Producto, AAV Producto, Facturación Neta Items, Facturación Año Anterior (LYTD), Presupuesto, Desviación y Barra de Progreso de Cumplimiento.
    2. *Desglose Contable y Prepagos*: Facturas (FV), Prepagos (PFV), Abonos (AAV), Total Documental, Portes (624), Otras Cuentas y Prepagos Vivos.
    3. *Cartera y Previsión*: Facturación actual, Cartera Neta, Pendiente Facturar, Prepagos Deducidos, Clientes Nuevos captados y Previsión Total a Cierre de Ejercicio.
* **Control de Acceso (RBAC)**: Los comerciales conectados sólo visualizan sus propios datos personales en la pestaña *Mi Rendimiento*, mientras que Dirección y Administradores disponen de la visión global del equipo y el sumatorio consolidado.
* **Exportación a Excel Contextual**: Genera el Excel correspondiente a la pestaña activa: resumen por segmentos, desglose de clientes o rendimiento por comercial.
* **Rendimiento Ultrarrápido y Reactividad**: Incorpora caché en memoria para resolución de familias/artículos, optimización de consultas B-tree por rangos de fecha e indicadores de carga no destructivos (`Loader2`) en las tarjetas KPI.

---

### 2.3 Presupuesto por Product Manager (PM)
Ubicado en `/sales/product-budgets`, enfocado al análisis presupuestario por línea de producto, marca y responsable técnico (Product Manager).

* **Unificación Total de Orígenes de Datos**:
  * Utiliza **las mismas tablas documentales** que Ventas vs Presupuestos (`sales_documents` y `sales_document_lines`), garantizando que la cifra de Facturación (Items) y los KPIs coincidan al céntimo en ambas vistas (ej. 1.524.189,01 € en 2026).
* **Desglose Jerárquico por Cliente ➔ Producto (SKU)**:
  * Cada cliente se puede expandir mediante una flecha interactiva para auditar qué referencias concretas de catálogo ha comprado, su facturación por artículo, su presupuesto asignado y su desviación.
  * Se visualiza junto a cada cliente su saldo vivo en anticipos (`Prepago: X €`) y su condición de cliente nuevo si corresponde.
* **Por segmentos**. Abre esta pestaña en la cabecera de la tabla para ver el resumen del PM seleccionado. Los KPI y el gráfico general conservan su posición. Combina **Segmento** con los filtros de periodo, comercial y producto. Usa **Exportar** para descargar el mismo resumen en Excel. Vuelve a **Por clientes y productos** para consultar el detalle de cada cliente y artículo.
* **Detección Automática de Rol PM**:
  * Si el usuario conectado es Product Manager, el sistema fija automáticamente su código PM y restringe el ámbito a su catálogo de productos asignado.
* **Gráfico de Evolución Mensual Unificado**:
  * Refleja la suma de líneas de producto mes a mes, coincidiendo exactamente la suma de las 12 barras con la tarjeta de facturación y el pie de tabla.
* **Optimización de Filtros y Líneas**: Búsqueda acelerada por subconsultas restringidas a referencias activas del PM y respuesta instantánea al alternar meses.

---

### 2.4 Pedidos de Venta (Cartera y Pendientes)
Ubicado en `/sales/orders`, centraliza los pedidos abiertos sincronizados desde Dynamics 365 Business Central.

* **Cartera Abierta**: Pedidos confirmados en fase de preparación o suministro.
* **Valoración Neta Real**: Cálculo del importe efectivo mediante `(line_amount / quantity)` excluyendo líneas a coste cero.
* **Desglose de Cuentas G/L**: Separación transparente entre artículos físicos y líneas de servicios o cuentas contables.

---

### 2.5 Catálogo de Productos y Stock
Ubicado en `/sales/products`, proporciona la consulta técnica y disponibilidad de inventario de dTS Instruments.

* **Disponibilidad en Almacén**: Stock físico actual, cantidades reservadas en pedidos abiertos y stock disponible neto.
* **Precios y Tarifas**: Precios base unitarios, costes estándar y familias de producto.

---

### 2.6 Histórico de Facturación (Documentos y Líneas)
Ubicado en `/sales/invoices`, consolida todas las facturas y abonos emitidos por la empresa.

* **Desglose Expandible de Líneas**: Consulta detallada de artículos, servicios, precios netos, descuentos y margen por línea (`line_no`).
* **KPIs Superiores de Facturación**: Facturación neta total, margen real medio ponderado (%), número de documentos emitidos y volumen total de descuentos concedidos.
* **Exportación Avanzada**: Descarga en Excel incluyendo la cabecera del documento y todas sus líneas desglosadas.

---

### 2.7 Movimientos de Valor (Auditoría de value_entries)
Ubicado en `/sales/value-entries`, vista de auditoría transaccional directa restringida a los roles `ADMIN` y `DIRECCION`.

* **Trazabilidad Completa**: Número de movimiento, fecha contable, tipo de documento (Factura o Abono), código de producto, cliente, cantidad, importes de venta y costes reales asociados.
* **Búsqueda Reactiva y Ordenación**: Filtros dinámicos en todas las columnas y exportación a Excel.

---

### 2.8 Ofertas Comerciales (Seguimiento, KPIs y Totales)
Ubicado en `/sales/quotes`. Para documentación técnica exhaustiva, consultar [Documentación de Vista: Ofertas Comerciales](file:///c:/proyectos/webapp_dts/docs/vistas/02_ventas/ofertas_comerciales.md).

* **Bandeja de KPIs de Rendimiento Superior**:
  * **Cartera de Ofertas**: Total emitido acumulado con modal informativo (`ℹ️`) que desglosa propuestas ganadas, perdidas y volumen vivo en negociación.
  * **Distribución de Ofertas (Mini Donut)**: Gráfico circular tipo anillo interactivo con el recuento total central de ofertas y leyenda lateral compacta con los importes (€) y porcentajes de ofertas ganadas (verde), perdidas (rojo) y vivas abiertas (ámbar).
  * **Valor Ponderado (IA)**: Estimación probabilística de cierre comercial (*Forecast*) calculada exclusivamente sobre las ofertas abiertas en proceso: $\sum_{\text{abiertas}} (\text{Importe} \times \text{Probabilidad} / 100)$.
  * **Previsión Cierre 60 Días**: Volumen e importe acumulado de ofertas vivas con fecha de cierre previsto en los próximos 60 días, con desglose emergente a 30 días y de 31 a 60 días, además de su valor ponderado previsto.
* **Gráficos Analíticos Dinámicos**:
  * **Evolución por Comercial**: Volumen cotizado mensual por vendedor en K€ con línea superpuesta de tasa de éxito.
  * **Panel Comparativo de Motivos de Cierre (Ganadas vs Perdidas)**: Gráficos de barras horizontales lado a lado que cuantifican el ranking de motivos de aprobación (en verde esmeralda `#10B981`) frente a los de descarte o pérdida (en rojo `#F43F5E`) con recuento y volumen en K€.
  * **Interacción Avanzada y Ergonomía Visual**: Elevación dinámica con contorno luminoso al pasar el cursor (*hover*) sin recuadros sombreados molestos, renderizado inteligente de motivos extensos en doble línea en el eje vertical y normalización automática de causas de cierre (ej. "Falta de financiación").
  * **Nomenclatura Estandarizada**: Contadores en cabecera y gráficos expresados con precisión en número de ofertas (ej. `364 ofertas`).
* **Filtros Avanzados y Cierre Previsto**:
  * Filtros por comercial, estado, probabilidad de éxito y año fiscal.
  * Selector inteligente de cierre previsto: modos *Todos*, *Sin fecha*, *Vencidas* y selección mensual interactiva (`Ctrl + Clic` o `Shift + Clic`).
* **Tabla de Ofertas con Semáforo Visual**: Insignias inteligentes para cierres vencidos (rojo pulsante), urgentes (ámbar) o programados.
* **Fila de Totales Fija (*Sticky Footer*)**:
  * Anclada permanentemente en la parte inferior de la tabla (`sticky bottom-0 z-20`) con el fondo azul corporativo (`#003E51`) y borde cian (`#00B0B9`).
  * Muestra el sumatorio exacto del importe total cotizado, la probabilidad media de éxito, el valor ponderado global previsto (*Forecast*) y la tasa media de éxito para todas las ofertas que cumplen los filtros activos.
* **Drawer Lateral y Exportación**: Edición ágil de la fecha de cierre previsto sin recargar y exportación completa a Excel (`.xlsx`).

---

## 3. Módulo de CRM y Productividad Comercial

### 3.1 Oportunidades: Prospección, Pipeline de Ofertas y Cortes Históricos
Ubicado en `/crm/pipeline`. Para especificaciones técnicas y modelos de datos, consultar [Documentación de Vista: CRM Pipeline y Oportunidades](file:///c:/proyectos/webapp_dts/docs/vistas/03_crm/crm_pipeline.md).

Esta pantalla centraliza el ciclo de vida comercial completo mediante una arquitectura modular en **3 pestañas** especializadas:

#### A. Pestaña de Prospección Comercial (`CrmProspects`)
Diseñada para que el equipo comercial registre, califique y madure cuentas potenciales antes de que existan formalmente como clientes en Microsoft Dynamics 365 Business Central, evitando la creación de registros prematuros o ficticios en el ERP.

* **Fases del Ciclo de Prospección**:
  * **Fase 0 (Sin aproximación comercial)**: Empresas identificadas o leads iniciales pendientes de contacto exploratorio.
  * **Fase 1 (Prospectos interesados)**: Interlocución activa con interés comercial o técnico confirmado.
  * **Convertidos**: Prospectos formalizados y enlazados a una ficha real de cliente de Business Central.
* **Bandeja de KPIs Superiores**:
  * Contadores en tiempo real de empresas activas en *Fase 0*, *Fase 1* y acumulado histórico de *Convertidos*.
* **Vistas Interactivas**:
  * **Tablero Kanban**: Columnas dedicadas para Fase 0 y Fase 1 con arrastre directo (*Drag & Drop*) para avanzar o retroceder la madurez del prospecto.
  * **Vista Tabla**: Listado denso con buscador reactivo (`keepPreviousData`), selector de estado (*Activos*, *Archivados*, *Convertidos*, *Todos*) y paginación rápida.
* **Ficha Lateral del Prospecto (`Drawer`)**:
  * Formulario de datos básicos: Empresa (obligatoria y con control de duplicados por comercial), Interlocutor, Email y Teléfono.
  * Historial de auditoría inmutable de cambios (quién modificó, qué valor y fecha exacta).
  * Función de **Archivar** y **Restaurar** prospectos sin pérdida de fase previa ni borrado físico.
* **Vinculación Inteligente y Reversible con Business Central**:
  * Buscador integrado en la cartera del comercial que propone coincidencias por empresa, teléfono o email.
  * Al confirmar la vinculación, el prospecto pasa a "Convertido" y sus datos de seguimiento quedan disponibles en la ficha del cliente en la WebApp.
  * **Reversibilidad total**: Si se requiere deshacer la asociación, el comercial puede pulsar *«Deshacer vinculación»*; el prospecto retorna a su fase original y los recuentos se corrigen de forma inmediata.
* **Seguimiento Comercial Local**:
  * Registro de actividades locales (*Nota interna*, *Tarea*, *Llamada*, *Visita a cliente*, *Videollamada* y *Visita no programada*) asociadas a la entidad local, visibles en la ficha del cliente tras la conversión.

---

#### B. Pestaña de Ofertas y Pipeline Renovado (`CrmPipeline`)
Gestiona las propuestas y cotizaciones vigentes garantizando rigor procedimental y consistencia con Business Central:

* **Seis Fases Abiertas en Fila Única Horizontal**:
  A diferencia del modelo clásico de cinco columnas, el tablero organiza las ofertas vivas en 6 fases secuenciales en una única fila continua con desplazamiento horizontal ergonómico:
  1. **Preliminar (5%)**: Cotización en preparación preliminar o fase embrionaria.
  2. **Presentada (20%)**: Propuesta entregada formalmente al cliente para su estudio.
  3. **Evaluación (35%)**: Análisis técnico y comparativo activo por parte del cliente.
  4. **Negociación (55%)**: Ajustes de precios, plazos o condiciones comerciales.
  5. **Aprobación (75%)**: Aprobación presupuestaria interna en el cliente pendiente de firma.
  6. **Aceptada (90%)**: Conformidad verbal o pre-adjudicación (la oferta permanece viva en el embudo).
* **Fecha de cierre previsto**: El indicador divide las ofertas abiertas en vencidas (anteriores a hoy), próximas (hoy y los cuatro días naturales siguientes) y restantes (posteriores o sin fecha válida). Las fechas de las tarjetas utilizan rojo, amarillo y gris respectivamente, y las tarjetas se ordenan por cierre previsto. El selector comercial de Oportunidades excluye a Joaquim Pla sin cambiar permisos ni datos.
  * Pulsa **Vencidas**, **Próximas** o **Restantes** para abrir el Kanban con el grupo elegido. En la fila de filtros puedes elegir el grupo también para la tabla. Pulsa **Eliminar filtros** para limpiar la selección y volver a **Todos** en el filtro de año.
* **Gestión de Ganadas y Perdidas fuera del Kanban**:
  Las ofertas cerradas (*Ganada 100%* y *Perdida 0%*) se desacoplan de las columnas del Kanban para mantener el foco en la cartera viva, presentándose en tablas dedicadas y métricas analíticas.
* **Derivación Automática de Probabilidad**:
  El porcentaje de éxito no se edita a mano; el servidor lo calcula de forma estricta según la fase para evitar desviaciones subjetivas en el valor ponderado.
* **Transiciones con Nota Comercial Obligatoria**:
  * No se permite cambiar de fase arrastrando sin justificación comercial.
  * Cada avance exige registrar la interacción realizada, la nota explicativa y la fecha estimada de cierre.
* **Catálogo Aprobado de Motivos de Cierre**:
  Al marcar una oferta como Ganada o Perdida, es mandatorio seleccionar la causa dentro del catálogo oficial:
  * *Ganadas*: **Precio**, **Servicio**, **Producto**, **Propuesta de valor**, **Afinidad**.
  * *Perdidas*: **Precio**, **Servicio**, **Financiación / Condiciones de pago**, **Relación cliente**, **Producto**, **Capacidad de producción**, **Compromiso con otros**, **Falta de financiación**, **Documentación / Certificados**.
* **Separación de Fuentes (`BC` vs `APP`)**:
  Los importes y clientes se sincronizan de forma continua desde Business Central (solo lectura), mientras que el seguimiento avanzado (fases, motivos, notas y auditoría) se almacena en tablas locales de la WebApp con control de versiones para evitar conflictos de concurrencia.

---

#### C. Pestaña de Cortes del Pipeline y Analítica Histórica (`PipelineCuts` & `CutAnalytics`)
Permite capturar y analizar fotografías inmutables de la cartera comercial a lo largo del tiempo:

* **Fotografías Temporales (Cortes)**:
  * **Corte Automático Semanal**: Programado cada **viernes a las 18:00 (hora civil de Madrid)**, capturando todas las ofertas y prospectos con sus importes netos sin IVA.
  * **Cortes Manuales**: Exclusivos para Administradores y Dirección, requiriendo justificar obligatoriamente el motivo del corte.
  * **Inmutabilidad y Revisiones**: Un corte publicado jamás se altera ni se recalcula retrospectivamente. Si se detecta una corrección, se genera una *Revisión* enlazada a la captura original.
* **8 Informes Analíticos Congelados (`CutAnalytics`)**:
  1. **Resumen General**: Importe nominal y valor ponderado total de la fotografía.
  2. **Matriz Mensual**: Distribución cruzada de ofertas abiertas entre mes de cierre previsto y fase.
  3. **Calidad de Datos**: Identificación de oportunidades sin fecha prevista o sin interlocutor.
  4. **Cierres Vencidos**: Cotizaciones cuya fecha prevista es anterior a la fecha de captura del corte.
  5. **Próximas Acciones**: Actividades y tareas pendientes de resolución.
  6. **Motivos de Ganadas y Perdidas**: Desglose cuantitativo de causas de éxito y descarte.
  7. **Evolución de Prospección**: Estado de madurez de leads y tasa de conversión acumulada.
  8. **Comparativa Dinámica entre Dos Cortes**: Análisis diferencial que detalla altas nuevas, bajas de cartera, avances/retrocesos de fase y variaciones de importe económico.
* **Exportación Segura a CSV**: Descarga individual de cada informe y del corte íntegro en formato UTF-8 con protección frente a inyección de fórmulas de hoja de cálculo.

---

#### D. Matriz de Permisos y Control de Acceso por Cartera
* **Comerciales (`VENTAS`, `OPERACIONES`)**: Visualizan y gestionan exclusivamente las ofertas y prospectos de su propia cartera.
* **Dirección (`DIRECCION`)**: Dispone de consulta global consolidada de todo el equipo comercial, cortes analíticos e informes, sin capacidad de editar ofertas ajenas.
* **Administración (`ADMIN`)**: Acceso global, generación de cortes manuales y edición administrativa de prospectos conservando el comercial propietario.

---

### 3.2 Contactos, Cuentas y Timeline de Actividades
Ubicado en `/crm/contacts` y `/crm/customers`.

* **Directorio de Interlocutores**: Registro de personas de contacto por empresa (nombre, cargo, teléfono, email, notas y ubicación).
* **Localización Física del Contacto y Centros de Trabajo**:
  * Registro de dirección específica del interlocutor (`address`, `address2`, `city`, `post_code`, `county`, `territory_code`).
  * Tarjeta de centro de trabajo en la pestaña *Información* con enlace directo a Google Maps y modal de edición rápida.
  * Búsqueda global y en tabla filtrable por localidad, provincia o código de territorio.
* **Timeline Histórico de Actividades y Ordenación Cronológica Exacta**: 
  * Registro cronológico descendente de reuniones, llamadas, notas comerciales y correos electrónicos vinculados al cliente.
  * **Ordenación por Fecha y Hora**: Todos los registros, en especial los correos de entrada y salida, se ordenan considerando la **hora exacta de envío o recepción** (`sortTimestamp` con desempate por segundos), garantizando que los correos del mismo día aparezcan en perfecto orden cronológico.
  * **Visualización de Hora**: Cada actividad en el Timeline y en el mini-timeline de la pestaña *Información* refleja su fecha y hora precisa (`13 oct. 🕒 14:35`) con el icono de reloj corporativo.
* **Gestión de Eventos, Visitas y Actividades Comerciales**:
  * **Visita no programada (`EVENT`)**: Diseñada para visitas presenciales espontáneas ("puerta fría" o visitas no planificadas). **No envía invitaciones ni correos electrónicos al contacto**, registrándose exclusivamente en la base de datos de la aplicación y en el calendario de Outlook del comercial bajo la categoría corporativa `dTS CRM` con el prefijo `[dTS CRM - Visita No Programada]`.
  * **Visita a Cliente (`VISITA`)**: Registro de visitas comerciales agendadas, con soporte de ubicación física y cálculo de ruta.
  * **Reunión Interna (`REUNION`)**: Sustituye a la anterior reunión presencial; reservada para coordinación interna de equipos dTS *(opción temporalmente en blanco para configuración en siguiente fase)*.
  * **Autocompletado de Ubicación de Empresa**: En visitas a clientes y visitas no programadas, botón directo para autocompletar la dirección con la sede social de la empresa o el centro de trabajo del contacto con un clic.
  * **Barra de Filtrado Unificada con Contadores Reactivos**: Diseño visual compartido con la pestaña de Emails, incorporando contadores dinámicos en tiempo real para cada tipología (*Todos*, *Tareas*, *Notas*, *Visitas Cliente*, *Visitas no prog.*, *Videollamadas*, *Llamadas*, *Reuniones Internas*) y filtro de estado (*Todos*, *Pendientes*, *Realizados*).
* **Ciclo de Vida de Eventos, Conclusiones y Categorización por Color en Outlook**:
  * **Checkbox de Finalización Rápida**: Disponible en todas las actividades comerciales para alternar entre pendiente y realizado con un clic.
  * **Modal Ágil de Registro de Conclusiones**: Al marcar una actividad o hacer clic en el badge `VENCIDO · FALTAN CONCLUSIONES`, el sistema solicita registrar los acuerdos o conclusiones alcanzadas, guardándolas en el CRM. Las conclusiones de visitas y videollamadas se mantienen internas y no se incluyen en la convocatoria.
  * **Cambio Dinámico de Color en el Calendario de Outlook**:
    * Eventos pendientes: clasificados bajo la categoría **`dTS CRM`** (**Azul corporativo `#003E51`**).
    * En **Visita a Cliente**, Outlook recibe solo el cambio de categoría del organizador cuando corresponde. La visita realizada se muestra en verde y la reabierta, en azul.
    * En **Videollamada**, cerrar, reabrir o guardar conclusiones actualiza solo el CRM. Ese guardado no cambia el color del evento en Outlook.
  * **Sincronización de calendario**. Si también quieres reprogramar la reunión o cambiar el mensaje o los invitados, guarda la convocatoria en una operación separada. Esa edición puede avisar a los invitados.
* **Sincronización Bidireccional Automática en Tiempo Real**:
  * **Refresco Reactivo por Foco (`onfocus` / `visibilitychange`)**: Si el comercial modifica la hora o fecha de una cita en Outlook y vuelve a la WebApp, el cambio se refleja en milisegundos sin requerir recargar la página.
  * **Polling Silencioso (cada 25s)** y sincronización garantizada al cambiar de pestaña.
  * **Sanitización Automática de Texto**: El sistema purga en backend y frontend cualquier línea de guiones bajos (`____________________`), encabezados repetidos o saltos de línea acumulados devueltos por el preview de Outlook.
* **Diseño Ergonómico y Legibilidad Optimizada de Tarjetas**:
  * Encabezado adaptable con visualización permanente de la fecha, hora, ubicación y acciones rápidas (`Editar`, `Eliminar`).
  * Línea divisoria horizontal limpia que separa el encabezado del contenido.
  * Tipografía equilibrada y descansada: títulos a 13.5px, badges a 9.5px, fecha/hora a 11px y descripción a 12.5px con interlineado ceñido (`leading-snug`).

---

### 3.3 Pestaña de Emails, Filtrado por Tipologías y Apertura en Outlook
Integrada en la ficha del contacto/cliente en el CRM (`/crm/contacts/:id?tab=emails`). Para especificaciones técnicas detalladas, consultar [Documentación de Vista: Contactos CRM y Pestaña de Emails](file:///c:/proyectos/webapp_dts/docs/vistas/03_crm/crm_contactos_mails.md).

* **Barra Unificada de Filtrado por Tipología y Oferta**:
  * Ubicada en una misma fila horizontal compacta para máxima ergonomía visual.
  * **Píldoras de Tipología**: Botones reactivos para filtrar en tiempo real por `Todas (N)` o individualmente por `Petición oferta`, `Oferta proveedor`, `Revisión oferta`, `Negociación` y `Cierre/Aceptación` con sus respectivos contadores dinámicos.
  * **Selector Compacto de Ofertas**: Desplegable adyacente para filtrar simultáneamente por *Todas las ofertas*, *Con oferta vinculada*, *Sin oferta vinculada* o una *Oferta Específica* con indicación de su número de correos acumulados.
* **Badge Interactivo de Tipología con Selector Rápido**:
  * En cada tarjeta de correo (tanto en *Emails* como en el *Timeline*), el badge de tipología (`🚚 Oferta proveedor ▾`, `📋 Petición oferta ▾`, etc.) funciona como un selector directo en 1 clic para corregir rápidamente la tipología si el comercial se equivocó al clasificarlo.
  * Diseñado con soporte nativo de alto contraste para **Modo Claro** y **Modo Oscuro** corporativo.
  * Alternativamente, se puede editar mediante el modal completo de actividad (icono de lápiz).
* **Visualización Optimizada de Correos (Límite de 5 Líneas) y Ordenación Precisa**:
  * **Ordenación Cronológica por Hora y Priorización de Exchange**: La lista de correos se ordena de forma descendente estricta según su momento exacto de llegada o envío (`sortTimestamp`). Para correos electrónicos, la hora visible evalúa prioritariamente la marca temporal real de Microsoft 365 (`attendees.sentDate` o `attendees.receivedDateTime`), garantizando máxima fidelidad con el buzón.
  * **Indicador de Fecha y Hora**: Cada correo muestra su fecha en formato corporativo y la hora exacta de recepción o envío (`13 oct. 2026 🕒 14:35`) con el icono de reloj `Clock` en azul dTS (`text-dts-secondary`).
  * Cada correo muestra por defecto exclusivamente sus primeras **5 líneas** para garantizar una navegación ágil y compacta sin saturar la pantalla.
  * Botón interactivo **"Ver más (+N líneas)"** / **"Mostrar menos"** que expande y colapsa el texto íntegro en tiempo real.
* **Diseño y Colores Unificados con el Timeline**:
  * Las tarjetas de la pestaña *Emails* y las entradas de correo en el *Timeline* utilizan exactamente la misma paleta y arquitectura visual: fondo blanco/zinc translúcido (`bg-white dark:bg-zinc-900/40`), borde suave con hover en azul turquesa dTS (`hover:border-dts-secondary/35`), fondos de estado consistentes (verde esmeralda para tramitados/conclusiones y ámbar para pendientes de conclusiones) y botones homogéneos de Outlook (`OutlookIcon`), edición y borrado.
* **Badge Interactivo de Oferta Comercial (Distinción Estricta)**:
  * Si el correo fue asociado a una cotización de Business Central, se muestra un distintivo azul independiente con su código e importe (ej. `📄 Oferta: OF-2024-001 (4.500 €)`), claramente diferenciado del badge de tipología.
  * Al hacer clic sobre el badge de la oferta, se abre de inmediato el **Drawer lateral** de la oferta con todos sus detalles sin abandonar la ficha del contacto.
* **Preparación Directa en Outlook y Ciclo de Estados de Envío**:
  * El comercial redacta el correo o carga una plantilla corporativa en la WebApp y, al pulsar **"Abrir y Preparar en Outlook"**, el sistema genera el nuevo correo en Outlook con todos los datos precargados (destinatario, asunto y cuerpo).
  * **Ciclo de Estados y Badges Informativos**:
    * `draft` (Borrador): Guardado localmente esperando revisión o despacho en Outlook.
    * `send_unconfirmed` (Envío sin confirmar): El sistema ha disparado el envío vía Microsoft Graph pero la respuesta está en proceso. Muestra el badge ámbar: `Envío sin confirmar: revisar Outlook` para prevenir duplicación accidental de envíos.
    * `sent_pending` (Referencia de envío pendiente): Correo entregado exitosamente por Microsoft 365, en proceso de archivar su copia en "Elementos enviados" y obtener el identificador estable inmutable. Muestra el badge ámbar: `Referencia de envío pendiente`.
    * `synced` (Sincronizado): Identidad inmutable confirmada y resuelta (`resolved`).
  * **Auto-sincronización Inteligente**: Al acceder a la ficha del contacto, si hay correos en estado transitorio (`draft`, `sent_pending`, `send_unconfirmed`), la aplicación sincroniza en segundo plano mediante lotes rotativos de hasta 25 referencias para verificar si ya fueron despachados.
* **Botón Directo "Abrir en Outlook" y Resolución Dinámica Web**:
  * En cada tarjeta de email de la pestaña *Emails*, en los eventos de correo del *Timeline* y en la cabecera del contacto, se incluye la acción **"Abrir en Outlook"** acompañada de un menú desplegable contextual (`...`):
  * **Comportamiento Determinista por Preferencia**:
    * **Outlook Classic / Escritorio**: Utiliza el componente Windows vinculado al usuario para localizar y verificar el mensaje exacto, incluso después de moverlo dentro del mismo buzón. Requiere instalar el ZIP actual y completar la vinculación. Es la vía de apertura para todos los usuarios con permiso CRM; Responder y Responder a todos usan la misma identidad verificada. Buscar conversación abre una búsqueda en Outlook Web.
    * **Outlook Web (M365) — Resolución Dinámica Segura**: Abre el mensaje exacto mediante el resolvedor backend del CRM (`POST /api/exchange-sync/emails/:activityId/resolve`), pre-abriendo una ventana sin riesgo de bloqueo por navegador (popup blocker) y con aislamiento de contexto (`window.opener = null`). Si el correo fue movido a otra carpeta, Microsoft Graph lo localiza de forma determinista mediante su `ImmutableId`; y si existen varias copias en el buzón, despliega un selector de carpeta/fecha para abrir la deseada.
  * **Menú Desplegable de Acciones Secundarias (`...`)**:
    1. **Abrir en Outlook Classic**: Fuerza la apertura en la aplicación de escritorio.
    2. **Abrir en Outlook Web (M365)**: Abre el correo en Microsoft 365 en el navegador mediante el resolvedor seguro.
    3. **Responder** y **Responder a todos**: Preparan una respuesta nativa al mensaje exacto, según el cliente predeterminado. Revisa los destinatarios y el contenido antes de enviarla. Requiere activar la nueva entrega; no envía automáticamente.
    4. **Buscar conversación completa**: Activa la búsqueda en Outlook para ver todo el hilo y respuestas del contacto.
    5. **Copiar datos de búsqueda**: Copia la sintaxis limpia `de:<email> asunto:"<asunto_limpio>"` para pegarla manualmente en Outlook.
  * **Si Classic no puede abrirlo**: El CRM informa del estado y ofrece elegir Outlook Web. Una apertura sin confirmar no significa que el correo se haya borrado; comprueba Outlook antes de repetir. La aplicación no sustituye automáticamente la apertura exacta por una búsqueda por asunto.

---

### 3.4 Complemento de Outlook (Add-in dTS CRM)
Extensión oficial integrada en la cinta de opciones de Microsoft Outlook (Web, Escritorio Windows y Mac). Para instrucciones completas de instalación ver [Guía de Instalación y Despliegue del Add-in de Outlook](file:///c:/proyectos/webapp_dts/docs/manual-instalacion-addin-outlook.md).

* **Autenticación Integrada y Sesión Segura en Panel (`OutlookAddinSession`)**:
  * Todas las operaciones del panel están protegidas por autenticación JWT del CRM. Si la sesión no está iniciada o caduca, el panel muestra un formulario de login corporativo embebido, impidiendo que el iframe de Outlook sea expulsado o redirigido a páginas externas.
* **Aislamiento y Seguridad por Cartera Comercial (RBAC)**:
  * Los comerciales (`VENTAS`, `OPERACIONES`) solo pueden buscar clientes, seleccionar contactos y asociar ofertas pertenecientes a su propia cartera asignada (`customerScope`), blindando la confidencialidad entre áreas de venta.
* **Persistencia con Identidad Inmutable Estable (`ImmutableId`)**:
  * Al registrar un correo, el backend traduce el identificador volátil de Office.js (`ewsId`) a un `ImmutableId` binario permanente en Microsoft Graph, almacenando el tenant, buzón y estado de resolución determinista (`resolved`), lo que garantiza que el correo pueda reabrirse fielmente en el futuro aunque sea movido de carpeta en Outlook.
* **Bloqueo en Modo Demostración**: Si el complemento se abre fuera de Outlook (navegador estándar), se activa el modo de prueba visual pero se bloquea el guardado real para proteger los datos de producción.
* **Botón Ribbon "Registrar en dTS CRM"**: Acceso en caliente desde la barra superior de Outlook mientras se lee o redacta cualquier correo en Windows, Mac o Web.
* **Carga Inmediata y Skeleton Loading**: Apertura instantánea con animación estructurada corporativa dTS, desacoplando la lectura pesada del cuerpo del correo para iniciar la consulta al CRM en milisegundos.
* **Presentación Limpia y Ergonómica**: Visualización directa de las direcciones de correo en los campos **De:** y **Para:**, eliminando etiquetas superfluas y aprovechando todo el ancho del panel.
* **Detección Contextual Inteligente**: Reconocimiento automático del contacto y empresa (evalúa el remitente en recibidos o el destinatario en enviados).
* **Asociación y Selección Manual de Contactos por Empresa**:
  * Cuando el remitente no está registrado previamente, el comercial puede buscar la empresa cliente (`customers`) de su cartera.
  * Selector dinámico con todos los contactos de dicha cuenta registrados en Business Central (`Nombre`, `Cargo/Rol`, `Email`), incluyendo buscador por texto y sugerencias inteligentes.
* **Vinculación a Ofertas Dinámica y Opcional**:
  * Al asociar una empresa, se cargan de inmediato sus ofertas comerciales abiertas para vincular el correo a la cotización correspondiente.
  * Si la oferta forma parte del seguimiento comercial local, el correo se registra como actividad sin alterar de forma automática su fase de cierre.
* **Etiquetado Comercial en 5 Tipologías Oficiales**: Clasificación en un clic (`📋 Petición oferta`, `📦 Oferta proveedor`, `📝 Revisión oferta`, `💬 Negociación`, `📄 Cierre/Aceptación`).
* **Limpieza y Acortado Inteligente de RGPD y Firmas**:
  * Filtro automático robusto de cláusulas legales de privacidad (RGPD / LOPD), cadenas repetitivas de reenvíos, firmas pesadas y saltos de línea acumulados.
* **Prevención Activa de Duplicados en Cartera**: Detección determinista por `ImmutableId` cruzado con el comercial, empresa y contacto (`✓ Ya registrado en dTS CRM`).
* **Resumen de Destino Previo al Guardado**: Tarjeta de confirmación visual que muestra la empresa cliente y el contacto vinculado antes de pulsar guardar.

---

### 3.5 Abrir correos con el nuevo componente de Outlook Classic

**Disponible solo para cuentas habilitadas por el administrador.** La vía web ya está validada en producción. El componente de Classic está preparado y sus tablas creadas; falta confirmar el despliegue, la instalación y la prueba completa antes de darlo por operativo para el equipo.

1. Conecta tu cuenta corporativa en **Ajustes** y comprueba que es el mismo buzón configurado en Outlook Classic para Windows.
2. Sigue la [instalación de Classic](manual-instalacion-addin-outlook.md#7-instalador-interno-para-abrir-correos-en-outlook-classic): extrae el ZIP, ejecuta el BAT y confirma el código mostrado en la página del CRM que se abrirá.
3. Vuelve a la ventana del componente y pulsa **«Ya he confirmado en el CRM»** para completar la vinculación.
4. En la ficha del contacto, pestaña **Emails** o **Timeline**, pulsa **Abrir en Outlook Classic**. Si el CRM presenta varias copias, elige la que corresponda. Si muestra un botón adicional para abrir Classic, púlsalo; el navegador puede pedir autorización para abrir la aplicación.
5. Comprueba que se muestra el correo correcto. Si no puede abrirse o no llega la confirmación, puedes elegir **Abrir en Outlook Web**.

En `/outlook-classic` puedes consultar y revocar tus equipos. Para volver a vincular un equipo, ejecuta `Vincular_Outlook_dTS.bat`. Para retirarlo, utiliza `Desinstalar_Outlook_dTS.bat` y revoca su acceso en el CRM. Cada usuario Windows debe instalar y vincular su propia cuenta.

Esta entrega abre mensajes; no modifica el envío, la respuesta ni la búsqueda de conversaciones. Nuevo Outlook, Mac, PST, archivo en línea y buzones compartidos no quedan cubiertos por la aceptación del componente Classic. Consultar una actividad del CRM no otorga acceso al buzón privado de otro usuario.

---

## 4. Módulo de Compras

### 4.1 Directorio de Proveedores
Ubicado en `/purchases/vendors` (Acceso para roles `ADMIN`, `DIRECCION` y `OPERACIONES`). Para documentación técnica y operativa exhaustiva, consultar [Documentación de Vista: Cartera de Proveedores](file:///c:/proyectos/webapp_dts/docs/vistas/04_compras/compras_proveedores.md).

* **Directorio Maestro de Proveedores**: Listado sincronizado en tiempo real desde Business Central con filtros por búsqueda de texto, ejercicio anual y estado de bloqueo.
* **Mapa Geoespacial Interactivo D3 Mundial (`WorldGeoVendorsMap`)**:
  * Cartografía global vectorial TopoJSON de alta fidelidad con proyección D3 Mercator.
  * Inferencia inteligente de países de origen mediante códigos ISO, prefijos VAT y sedes de fabricantes.
  * Selector de métrica en mapa (Volumen de compras € vs Deuda viva €).
  * Presets de zoom regional rápido (Mundo, Europa, España, América, Asia).
  * Panel lateral con Top 5 de países y filtrado interactivo bidireccional sobre la tabla con un clic.
* **KPIs Financieros de Compras**: Cartera total de proveedores, volumen de compras devengadas (`value_entries`), saldo vivo de deuda pendiente y alertas de saldo vencido.
* **Drawer Lateral de Detalle del Proveedor (`VendorDetailDrawer`)**: Consulta rápida con condiciones comerciales y de pago pactadas (días de crédito, forma de pago, moneda), datos fiscales, pedidos abiertos de compra y facturación histórica.
* **Exportación a Excel**: Descarga estructurada con filtros aplicados y formato de importes.

### 4.2 Pedidos de Compra
Ubicado en `/purchases/orders`.

* **Cartera de Compras**: Consulta integral de pedidos de aprovisionamiento emitidos a fabricantes y proveedores.
* **Seguimiento de Recepción**: Control de líneas de pedido, cantidades pendientes de recibir, fechas prometidas de entrega y albaranes de recepción asociados.
* **Exportación a Excel**: Descarga de pedidos de compra para control de aprovisionamiento y logística.

---

## 5. Módulo de Finanzas y Análisis Económico

*(Acceso exclusivo para roles de Dirección y Administración).*

### 5.1 Análisis de Balances y Cuentas de Resultados
Ubicado en `/finance/balances`.

* Estructura financiera patrimonial (Activo Corriente, No Corriente, Pasivo y Patrimonio Neto) y Cuenta de Pérdidas y Ganancias multianual.

### 5.2 4 Puntos Clave y 20 Ratios Financieros
Ubicado en `/finance/key-points` y `/finance/ratios-table`.

* **4 Puntos Clave**: Liquidez, Solvencia, Rentabilidad y Endeudamiento.
* **20 Ratios Financieros**: Cuadro de mando económico con ratios de liquidez inmediata, rotación de activos, período medio de cobro/pago, margen EBITDA y ROE/ROA.

### 5.3 Gráficos de Ratios y Simulador Financiero
Ubicado en `/finance/ratios-charts` y `/finance/simulations`.

* Proyecciones dinámicas y simulaciones de escenarios económicos para la toma de decisiones estratégicas.

---

## 6. Configuración, Ajustes y Control de Acceso (RBAC)

### 6.1 Ajustes Generales y Preferencias de Outlook (`/settings`)
*(Disponible para todos los roles: `ADMIN`, `DIRECCION`, `VENTAS`, `OPERACIONES`)*

* **Integración con Microsoft 365 (Microsoft Graph)**:
  * Vinculación segura OAuth 2.0 con el buzón corporativo de dTS Instruments.
  * Diagnóstico del estado de la conexión, visualización del correo vinculado y estado de sincronización.
  * **Detección de Sesión Expirada**: Aviso específico si el token requiere consentimiento interactivo (`AADSTS65001 / consent_required`) con botón de un clic para **"Reconectar con Microsoft 365"**.
  * Botones para forzar sincronización manual de borradores y eventos o desconectar la cuenta.
* **Cliente de Outlook Predeterminado**:
  * Selector dual entre **Outlook de Escritorio (App Windows/Mac)** y **Outlook Web (Microsoft 365)**.
  * **Instalación de Classic**: En `/outlook-classic`, descarga el ZIP, extráelo completo y ejecuta `Instalar_Outlook_dTS.bat` sin administrador. Ajustes descarga este mismo paquete actual y permite acceder a la vinculación; el configurador antiguo ya no está disponible. La distribución interna no exige certificado; Windows puede mostrar un aviso de editor desconocido.
  * **Memorización persistente en el navegador local (`localStorage`)**: El ajuste se recuerda de forma global para toda la WebApp y aplica tanto a la redacción como a la apertura de correos existentes en la ficha de contactos y el timeline del CRM.
  * Botón de prueba inmediata para validar la apertura de Outlook.

#### Modo mantenimiento de PULSE

1. Con una cuenta ADMIN, abre **Configuración → Ajustes Generales → Modo mantenimiento**. Usa **Vista previa** para abrir la escena navideña sin activar el aviso.
2. Avisa a los usuarios para que guarden su trabajo. Enciende el interruptor y confirma que quieres activar el mantenimiento.
3. Al terminar, vuelve a Ajustes Generales y apaga el interruptor.

Durante el mantenimiento, ADMIN y DIRECCIÓN pueden seguir trabajando con sus permisos habituales. Los demás usuarios ven la página navideña después de iniciar sesión. Al desactivarlo, una pestaña en primer plano recupera el acceso en torno a 15 segundos, sin recargar.

### 6.2 Generador de Presupuestos de Ventas (Plantillas Excel) (`/settings/budget-generator`)
*(Acceso configurable dinámicamente mediante la matriz de permisos de rol `role_modules` desde Gestión de Usuarios)*

* **Propósito**: Automatiza la confección de plantillas de trabajo en Excel para la elaboración del presupuesto de ventas del ejercicio siguiente (ej. 2027 a partir del año en curso 2026), integrando la comparativa completa del ejercicio cerrado anterior (ej. 2025).
* **Parámetros Configurables**:
  * **Comercial / Vendedor**: Permite descargar la plantilla global consolidada o segmentada para un comercial específico.
  * **% Incremento en Precio de Venta**: Aplica un incremento porcentual configurable sobre los precios medios netos de catálogo.
  * **Protección Opcional**: Por defecto genera la hoja desbloqueada para permitir a los comerciales insertar libremente nuevas filas para presupuestar nuevos clientes o productos.
* **Estructura del Libro Excel (23 Columnas)**:
  * **Identificación del Cliente y Zona**: Código de vendedor, código de cliente, nombre de cliente y **Comunidad Autónoma** (columna D, resuelta automáticamente por código postal o provincia, con soporte para países internacionales).
  * **Jerarquía de Producto**: Product Manager, Familia, Desc. Familia, Subfamilia, Desc. Subfamilia, **Nº producto** (columna J, situado inmediatamente a la izquierda de la descripción) y Descripción.
  * **Bloque de Unidades Físicas**:
    * **`UdFacturadas {Año Anterior}`** (columna L, ej. 2025): Unidades cerradas del año previo con fondo gris claro (`#F3F4F6`) y cabecera pizarra (`#475569`) para distinguirla nítidamente del año en curso.
    * **`udFacturadas {Año} hasta hoy`** (columna M, ej. 2026: `udFacturadas 2026 hasta hoy`): Unidades netas reales del año en curso.
    * **`UdCartera`** (columna N): Unidades vivas pendientes en pedidos de cartera abierta.
  * **Columnas Editables (Entrada Comercial)**:
    * **`UdPrevision 31/12/{Año}`** (columna O): Estimación en blanco con fondo amarillo suave para previsión de cierre.
    * **`UdObjetivo {Año Siguiente}`** (columna P): Meta en unidades con fondo amarillo suave para fijar el objetivo del siguiente año.
  * **Precios Unitarios**: Precio de venta actual (columna Q) y precio proyectado con el % configurado (columna R, solo lectura).
  * **Bloque de Importes Monetarios (€)**:
    * **`Facturacion {Año Anterior}`** (columna S, ej. 2025): Importe neto cerrado del año anterior con fondo gris claro (`#F3F4F6`) y cabecera pizarra (`#475569`) para distinguirlo de los datos corrientes.
    * **`total linea fact. {Año} hasta hoy`** (columna T, ej. 2026: `total linea fact. 2026 hasta hoy`): Importe acumulado facturado en el año en curso.
    * **`€ Cartera`** (columna U): Importe valorado de la cartera viva.
  * **Fórmulas Vivas Automáticas**:
    * Columna V (`€ Previsión {Año} = O * Q`): Proyección de cierre en euros protegida contra borrado accidental.
    * Columna W (`€ Objetivo {Año Siguiente} = P * R`): Meta calculada en euros protegida contra borrado accidental.
* **Exclusión de Cuentas Contables y Regla Permanente de Seiko**:
  * Filtra automáticamente cuentas `G/L Account` (`624%`, `438%`, `700%`, etc.), incluyendo únicamente referencias comerciales de catálogo (`Item`).
  * **Excepción Permanente de Negocio:** Para **SEIKO FLOWCONTROL GMBH (`CL100427`)**, las líneas facturadas bajo la cuenta contable `7050004` (*Comisiones Seiko*) son autorizadas de forma permanente y se unifican bajo el producto `SEICOMIS`. De esta manera, el comercial dispone en una única fila de la facturación histórica completa (ej. 2025) y del ejercicio en curso (ej. 2026) sin dispersión.

### 6.3 Gestión de Usuarios y Roles (`/users`)

* **Vinculaciones Outlook:** pestaña para consultar conexiones y equipos de todos los usuarios y revocar vínculos. [Procedimiento](#administración-de-vinculaciones-outlook-19102026).
*(Acceso exclusivo para rol `ADMIN`)*

* Control de acceso basado en roles: `ADMIN`, `DIRECCION`, `VENTAS`, `OPERACIONES`, `PRODUCCION`, `TESTER`.
* Matriz de permisos modulares dinámicos (`role_modules`) gestionada mediante Supabase y configurable visualmente desde la pestaña "Permisos de Roles".
* Asignación granular de módulos y vistas a cada rol (incluyendo el Generador de Presupuestos).

### 6.4 Inmutabilidad y Seguridad de Datos
* Los datos de negocio procedentes de Dynamics 365 Business Central son de **estricta solo lectura**.
* Únicamente se permite la persistencia de datos en metadatos propios del CRM (ofertas locales, actividades, tareas y configuraciones de usuario) y tablas de control de acceso RBAC.

---

*Manual de dTS Instruments v6.5 — Actualizado a 9 de octubre de 2026.*


## Cambio de cliente Outlook y recuperación de correos antiguos

Para pasar de Classic a Web, entra en **Ajustes → Cliente de Outlook predeterminado** y selecciona **Outlook Web**. La apertura principal de correos usará esa preferencia; las opciones explícitas del menú permiten elegir otro destino. Mantén conectada tu cuenta Microsoft 365 y utiliza el mismo buzón en Web. No tienes que registrar otra vez tus correos ni desinstalar Classic.

La preferencia se guarda en ese navegador: debes elegirla de nuevo si cambias de equipo o navegador. Puedes volver a Classic si su componente permanece instalado, vinculado y autorizado.

Decisión del 16/10/2026: no habrá recuperación automática de correos antiguos. Antoni continuará registrando los nuevos desde esta fecha. Los registros anteriores y sus asociaciones se conservan; no se borran ni se ocultan. Conectar Microsoft 365 o vincular un equipo no inicia una migración histórica.

## Responder y responder a todos: validación en producción

El menú de cada correo en Emails y Timeline ofrece dos acciones distintas: **Responder** y **Responder a todos**. Ambas usan tu preferencia de Ajustes. Outlook determina los destinatarios a partir del mensaje original y abre la respuesta para que la revises; no debes asumir que Responder a todos envía a las mismas personas que Responder.

En Web se crea y abre un borrador dentro del hilo. Si el navegador bloquea la ventana, permite ventanas emergentes y repite. Si se informa de un borrador sin confirmar, revisa primero **Borradores** en Outlook: no se reintenta automáticamente. En Classic se requiere actualizar el componente a 1.1.0 y abrir un correo para que el CRM reconozca la versión.

El usuario confirmó el 16/10/2026 el funcionamiento de ambas acciones en Classic y Web desde producción. Esta confirmación corresponde a apertura y respuestas; la captura y visualización de nombres de adjuntos también fue confirmada posteriormente con un correo real el 16/10/2026. No exige volver a importar correos ni recuperar el histórico. [Instalación y comprobaciones](manual-instalacion-addin-outlook.md#9-actualización-para-responder-y-responder-a-todos).

## Nombres de adjuntos en las tarjetas de correo

Captura y visualización de nombres verificadas por el usuario con un correo real el 16/10/2026. Al registrar un correo nuevo desde el complemento, el CRM conserva los nombres de los adjuntos y los muestra debajo del texto tanto en Emails como en Timeline. Verás los tres primeros; «+N más» despliega los restantes. Los nombres no son enlaces: para abrir un archivo, abre el correo en Outlook.

Las imágenes que Outlook marque como incrustadas, por ejemplo las de la firma, no aparecen en la lista. Un archivo de imagen adjunto normal sí puede aparecer. «Información no disponible» indica que no se pudieron obtener los nombres; «Lista parcial» indica que la información está incompleta o ha alcanzado el límite. Un borrador nuevo preparado desde el CRM confirma sus adjuntos después de enviarse y conciliarse.

Los correos antiguos no cambian. No se borran ni se vuelven a importar automáticamente. Si cambias de correo con el panel abierto y aparece el aviso correspondiente, vuelve a abrir el complemento sobre el mensaje que quieras registrar. No necesitas reinstalar el componente Classic ni volver a vincular tu equipo.

## Correos: eliminar del CRM y contadores por oferta (16/10/2026)

El icono de papelera de Emails y de los correos del Timeline muestra «Eliminar del CRM». Tras confirmar, elimina el registro y sus detalles guardados en la app; el mensaje original y sus archivos permanecen en Outlook. La acción no solicita borrar mensajes ni cancelar eventos en Microsoft 365. El borrado de otras actividades vinculadas al calendario conserva su comportamiento anterior.

En Emails, al elegir una oferta, los números de las tipologías y «Todos» cuentan únicamente los correos de esa oferta. También se recalculan con «Solo con oferta vinculada» y «Sin oferta vinculada». Al seleccionar una tipología se reduce la lista, pero se mantienen visibles los totales de las demás tipologías dentro del filtro de oferta actual. Al volver a «Todas las ofertas», se recuperan los totales del contacto.

Correcciones comprobadas automáticamente; pendiente de comprobación real después de desplegar.

### Verificación real comunicada el 16/10/2026

El usuario indicó: «he probado sincronizar un correo con adjuntos y los muestra perfectamente, esa funcionalidad ya esta verificada». Queda registrada la captura y visualización correcta de los nombres para el correo probado. No se especificó si se utilizó Classic o Web, si era enviado o recibido, ni se confirmó individualmente la matriz completa (ambas pestañas, expansión, modos claro/oscuro, incrustados o conciliación de borradores).

La corrección del borrado exclusivo del CRM y los contadores de tipología por oferta son cambios posteriores independientes: su verificación real sigue pendiente de confirmación. No se inicia ninguna recuperación histórica ni se modifica ningún registro por esta actualización documental.

## Uso general de Outlook verificado (19/10/2026)

**Entrega preparada para desplegar y validar.** Se retira el fallback antiguo de apertura y el configurador `dts-mail` de Ajustes y de las descargas públicas. Abrir un mensaje concreto, Responder y Responder a todos utilizan siempre la identidad verificada: Microsoft Graph en Web y componente `dts-outlook` en Classic. Si falta una identidad o un equipo vinculado, se explica el problema y se ofrece la configuración o Web; no se busca otro mensaje por asunto.

La búsqueda de conversaciones se conserva como **«Buscar conversación en Outlook Web»**, independiente de la preferencia Classic/Web. Copiar datos de búsqueda continúa disponible. La redacción de correos nuevos y los eventos de calendario conservan sus flujos existentes; no son el fallback antiguo de apertura de mensajes.

Ajustes descarga **`/downloads/outlook-classic/OutlookClassic.zip`**, versión **1.1.0**, cuando su metadata está publicada, y enlaza a **`/outlook-classic`** para vincular, revisar o revocar equipos propios. Extraer el ZIP completo y ejecutar `Instalar_Outlook_dTS.bat` con el usuario Windows habitual, sin administrador. Si el componente ya estaba instalado y la base restaurada perdió el vínculo, usar `Vincular_Outlook_dTS.bat`. El ejecutable no cambia en esta entrega; no es necesario reinstalar un componente 1.1.0 que funciona y conserva su vínculo.

El acceso se administra mediante los permisos de rol ya existentes para CRM/Contactos y los perfiles activos. No hay excepciones por correo electrónico. Las antiguas variables `CRM_EMAIL_IDENTITY_ENABLED`, `CRM_EMAIL_IDENTITY_EMAILS`, `CRM_OUTLOOK_CLASSIC_ENABLED` y `CRM_EMAIL_REPLY_ENABLED` dejan de controlar el flujo; pueden retirarse de Dokploy al desplegar. No alteran ya la disponibilidad aunque conserven valores antiguos. Se mantienen OAuth por usuario, pertenencia al buzón y cartera, firma de solicitudes, versión compatible del componente y vinculación/revocación de cada equipo. Los permisos se revisan en backend en cada operación.

**Despliegue:** publicar backend y frontend de esta entrega, recargar la app y comprobar perfil activo/rol, apertura Web/Classic, respuestas, descarga del ZIP y búsqueda Web. No requiere SQL adicional si ya están recuperados el esquema de identidad, las tablas Classic y `action`. No se modifica ninguna tabla sincronizada desde BC ni se inicia recuperación histórica. Tras desplegar, comprobar también que denegar el permiso de CRM por rol impide las operaciones aunque el equipo permanezca vinculado.

## Administración de vinculaciones Outlook (19/10/2026)

En **Gestión de usuarios → Vinculaciones Outlook**, un administrador puede consultar todos los usuarios y sus equipos. Esta pestaña es distinta de Ajustes → Vincular y gestionar mis equipos, donde cada usuario solo gestiona los propios.

Se muestran conexión Microsoft 365 registrada, buzón y última sincronización; por equipo, nombre, versión, estado vigente/revocado, fecha de vinculación y último uso registrado. «Vigente» no significa que el equipo esté conectado ahora. «Conexión registrada» tampoco es una verificación en tiempo real del buzón. Los estados «Requiere reconexión» o «Requiere consentimiento» indican que el usuario debe revisar su conexión en Ajustes.

Usar el buscador y los filtros para localizar usuarios, equipos o vinculaciones revocadas. «Actualizar» vuelve a consultar el estado. «Revocar» exige confirmar usuario y equipo: bloquea nuevas aperturas Classic con ese vínculo, sin borrar correos ni desconectar Microsoft 365. El equipo seguirá visible como revocado; para volver a utilizarlo habrá que vincularlo de nuevo. No afecta a Outlook Web ni cierra correos que ya estaban abiertos.

La pestaña requiere una cuenta ADMIN activa. No hay SQL ni permisos individuales nuevos. Entrega preparada y comprobada automáticamente; pendiente de desplegar y verificar por el administrador.

## Avisos de apertura de correos sin desplazar la vista (19/10/2026)

Los mensajes de Outlook aparecen en un panel flotante en la parte inferior derecha. No agrandan la ficha ni desplazan las tarjetas de Emails o Timeline. Se cierran solos a los **10 segundos** y también pueden cerrarse con la **X**.

Si cambia el estado, el nuevo mensaje dispone de otros 10 segundos. Los botones para abrir, escoger equipo o copia y configurar Classic se mantienen dentro del panel. Si el aviso desaparece antes de utilizarlos, vuelve a solicitar la apertura desde la tarjeta. Cerrar el mensaje no cancela una apertura que ya está en curso; su resultado puede mostrar un aviso nuevo.

Entrega preparada y comprobada automáticamente; pendiente de comprobar la presentación en la app después de publicar el frontend.


### Prueba de arranque de Classic sin borrador (19/10/2026)

En Ajustes Generales, «Probar Apertura en Outlook» muestra la ventana principal de Classic sin crear correos ni actividades. Actualizar el ZIP e instalar con `Instalar_Outlook_dTS.bat` (1.1.1); conserva la vinculación. La acción local `dts-outlook://v1/launch` no accede a mensajes ni acredita una apertura verificada. Las versiones 1.1.0 siguen siendo compatibles con abrir y responder. La prueba Web abre directamente la bandeja de entrada sin crear borradores. Sin SQL. Pendiente de prueba del usuario con Classic abierto y cerrado.


**Prueba Web actualizada (19/10/2026):** En Ajustes, «Probar Apertura en Outlook» abre la bandeja de entrada de Outlook Web en otra pestaña, sin generar borradores ni actividades. Puede solicitar inicio de sesión Microsoft. No necesita actualizar el componente Windows ni ejecutar SQL. Pendiente de confirmación del usuario.


### Diagnóstico de tiempos Classic (19/10/2026)

Componente 1.1.2: instalar el ZIP actualizado conservando la vinculación. Sin SQL. El navegador registra preparación (equipos y solicitud), espera de clic adicional y confirmación en consola `[Classic timing]`; backend registra `classic_timing` por etapa y UUID de solicitud. El componente guarda tiempos de carga, consulta al backend, conexión/arranque de Outlook, localización y visualización en `%LOCALAPPDATA%\dTS\OutlookClassic\timings.jsonl` (se trunca al superar 256 KiB). Solo UUID técnico, versión, etapa y tiempos: sin asunto, cuerpo, destinatarios ni tokens. Una etapa registrada no acredita éxito; prevalece la confirmación autenticada existente. Comparar un correo con Classic abierto y otro con Classic cerrado; el tiempo total del navegador puede incluir confirmación manual adicional. Pendiente de medición real con esta versión.


## Manual ilustrado de CRM Clientes y Contactos

Consulta el [manual práctico desde cero](manuales/crm-clientes-contactos/manual-crm-clientes-contactos.md) o su [PDF para formación](../output/pdf/manual-crm-clientes-contactos.pdf). Contiene 34 capítulos con procedimientos, 11 capturas reales y seis diagramas explicativos. Edición 1.25, 14/12/2026.


## Cierre de las pruebas principales de Outlook (20/10/2026)

El usuario confirma: «adjuntos tras editar aprobado», «correo preparado desde crm aprobado» y «segundo usuario pruebas ok». Estas tres aceptaciones completan la lista principal junto con las aprobaciones de prueba sin borradores, vinculaciones, permisos por rol, avisos flotantes y contadores por oferta. Se mantienen las validaciones anteriores de apertura y respuestas Classic/Web, enviados/recibidos, cambio de carpeta, adjuntos y borrado exclusivo del CRM.

La apertura con Classic abierto y cerrado también finalizó correctamente con 1.1.2 (2,51 s y 6,23 s desde solicitud emitida hasta confirmación, respectivamente). No se aplica optimización de rendimiento. Este cierre es aceptación funcional del recorrido principal; no certifica todos los escenarios posibles. Los nombres de adjuntos muy largos, la selección de varias copias y múltiples cuentas siguen sin confirmación específica. PST, archivo en línea y buzones compartidos no quedan acreditados por estas pruebas. Sin cambios de código, SQL ni datos.


## Acceso por rol y pruebas locales — 20/10/2026

Oportunidades ya no depende de un piloto, de un correo concreto ni de `CRM_PROSPECTS_PILOT_ENABLED`. El administrador asigna el acceso desde Gestión de Usuarios mediante los permisos **CRM** y **CRM: Oportunidades** del rol; ambos deben estar concedidos. El backend comprueba estos permisos también para Admin. Si falla la comprobación, la vista muestra un aviso y no abre un pipeline alternativo.

- **Admin:** consulta global, creación de prospectos propios, edición de datos y fases de cualquier prospecto y seguimiento APP de cualquier comercial. No cambia propietarios; archivo, restauración y vinculación de prospectos conservan sus restricciones de propietario.
- **Dirección:** consulta global y creación de cortes manuales; sin edición comercial.
- **Otros roles autorizados, incluido Tester:** prospectos propios y ofertas de su código comercial. Un código comercial ausente no concede acceso global.
- **Business Central y CRM:** las ofertas se crean en BC. Cuando n8n sincroniza una oferta desde 2025 con contacto válido, crea un seguimiento APP vacío si falta. A partir de ahí el comercial puede completar fase, tipo y cierre previsto según sus permisos. Cambiar el importe en BC conserva lo registrado en el CRM. Las ofertas sin seguimiento y las filas BC son de consulta.
- **Automatizaciones:** los cortes programados requieren `CRM_CUTS_AUTOMATION_ENABLED=true`; el calendario de prospectos requiere `CRM_PROSPECTS_OUTLOOK_ENABLED=true`. Son opciones independientes, desactivadas por defecto para las pruebas locales. Los cortes manuales siguen disponibles para Admin y Dirección.

Para probar: reiniciar la aplicación desde `C:\proyectos\webapp_dts`, acceder como Admin y abrir CRM → Oportunidades. Revisar Prospección (crear y editar), Ofertas (filtros, Kanban y tabla) y Cortes. Los cambios manuales desde la app local utilizan la misma base compartida. No se ha desplegado en producción ni cambiado permisos en Supabase.



### Finalización de oferta sin informar (20/10/2026)

En Oportunidades y en la ficha del contacto, la fecha de finalización se muestra vacía cuando el valor recibido es nulo o `0001-01-01` (incluido su formato con hora). Las fechas reales se conservan. Es una corrección de visualización: no modifica los registros importados desde Business Central.


### Embudo de seis columnas ajustado al ancho (20/10/2026)

Las seis fases abiertas se presentan en una sola fila de columnas iguales, sin separación entre columnas ni ancho mínimo que fuerce desplazamiento horizontal. El margen lateral interior se reduce a 4 px y las cabeceras pueden repartir su contenido en varias líneas. Se mantienen los tamaños de letra, los filtros, el arrastre, la vista tabla y los modos claro y oscuro. La altura y el desplazamiento vertical de cada columna se conservan.


### Correos históricos y resumen inicial — 21/10/2026

Los registros EMAIL se conservan en Emails y Timeline, pero no forman parte de Agenda de Hoy, Pendientes de Cierre ni sus contadores personales o de equipo en la ventana inicial. Esta exclusión se aplica también a correos antiguos que tengan el indicador de completado a false; no requiere borrar ni actualizar el histórico mediante SQL.

Las rutas de registro de correo lo guardan como completado a efectos de actividad. En los borradores, el estado de envío sigue controlado por exchange_sync_status: este indicador no significa que el correo se haya enviado. Las reuniones, llamadas, visitas, videollamadas, tareas y eventos mantienen su funcionamiento. Solo REUNION se etiqueta como Reunión; los tipos no reconocidos se muestran como Actividad.

Si un correo necesita una acción futura, crear una tarea independiente desde el CRM, con fecha y estado propios. La fecha del correo se conserva como dato histórico.


### Conclusiones y color de los eventos en Outlook — 21/10/2026

Al guardar conclusiones no vacías, el CRM completa la actividad. En **Visita a Cliente** se actualiza exclusivamente la categoría del organizador cuando hace falta. En **Videollamada** el cierre, la reapertura y las conclusiones se guardan en el CRM sin enviar ninguna actualización a Outlook, cualquiera que sea la respuesta de los invitados. Los correos no se exportan como eventos.

Si se guarda otra modificación mientras se está enviando la anterior, se conserva y se envía una nueva lectura de los datos al finalizar. Los errores de permisos, categorías o actualización ya no se ocultan como sincronización correcta. Sin cuenta o calendario habilitado se conserva el estado de falta de conexión.

La sincronización habitual de Outlook/CRM vuelve a intentar hasta 20 actualizaciones pendientes, fallidas o sin conexión de eventos ya vinculados. No crea otra convocatoria para sustituir un evento cuya actualización falló. Una lectura desde Outlook no confirma que los cambios del CRM hayan llegado al calendario ni borra un envío pendiente. Si detecta una categoría distinta de la esperada en un evento CRM, registra `out_of_sync`; este estado histórico no dispara reparaciones masivas.

**Comprobación pendiente:** reiniciar la app local, finalizar una visita con invitación o registrar conclusiones y comprobar que quedan en el CRM y el contacto no recibe ninguna actualización. Separar la edición de fecha, hora, ubicación o invitados del cierre: guardar primero la convocatoria y después la finalización. Cambiar la convocatoria puede avisar a los invitados.

Las pruebas automatizadas comprueban concurrencia, estados, reintentos y errores de Microsoft Graph. La aceptación real en Outlook queda pendiente de esa comprobación del usuario. No se ha realizado una reparación masiva ni modificado tablas de Business Central. No se necesita SQL adicional.


### Convocatorias con varios invitados — 21/10/2026

En la ficha de un contacto de cliente, **Eventos → Nueva actividad** permite configurar invitados para **Visita a Cliente** y **Videollamada**. Los mismos campos están disponibles al editar estas actividades desde la ficha, agenda o resumen inicial. Esta selección de contactos de empresa corresponde a actividades de cliente; no modifica el formulario de prospectos sin cliente BC.

1. Elegir el tipo, título, fecha y hora. En las visitas, indicar la dirección.
2. La casilla **Enviar invitación por correo / calendario** aparece activada al crear una visita o videollamada. El contacto de la ficha se selecciona si tiene email válido. Desactivarla permite un apunte personal sin invitados.
3. En **Contactos invitados de la empresa**, seleccionar o deseleccionar destinatarios. Solo se ofrecen contactos de esa empresa y los que carecen de email válido no pueden añadirse. El servidor vuelve a verificar empresa y cartera.
4. Solo en **Videollamada**, utilizar **Otros invitados** para escribir emails externos. Confirmar con Enter o Añadir; también se admiten direcciones separadas por coma, punto y coma o espacios. Cada dirección se puede quitar. Se validan y se eliminan duplicados al preparar la convocatoria. No se crean contactos nuevos.
5. Elegir duración (60 minutos por defecto) y escribir el **Mensaje para los invitados**. Este es el contenido externo. La descripción y las conclusiones son internas y no se envían.
6. Guardar. El backend sincroniza una sola convocatoria con todos los invitados; las videollamadas incluyen Teams y las visitas no. Es necesario tener Microsoft 365 conectado y la sincronización de calendario habilitada. El contacto decide si acepta y su proveedor determina cómo incorpora el evento al calendario.
7. Al editar fecha, mensaje, ubicación o participantes se actualiza el mismo evento. Al retirar invitados o borrar la actividad vinculada, Outlook gestiona las actualizaciones/cancelaciones. Desactivar el envío en una actividad ya invitada retira sus asistentes. Los participantes pueden ver a los demás invitados.

**Privacidad y finalización.** Las conclusiones son internas en visitas y videollamadas. Deja los cambios de hora, participantes o mensaje para un guardado separado. En las pruebas automatizadas se comprobó el cierre con invitados que aceptaron, rechazaron o dejaron la invitación pendiente. La recepción de avisos en buzones reales sigue pendiente de comprobar.

**Datos y permisos:** la configuración y la lista resuelta se guardan en `crm_activities.attendees.calendarInvitation`. La fusión conserva el resto del JSON. No se necesitan tablas, columnas ni SQL nuevos. Los contactos y clientes de Business Central se consultan en solo lectura. Solo el propietario o Admin puede cambiar invitados; se mantiene la comprobación de cartera para el comercial.

**Prueba real pendiente:** crear una visita con dos contactos, comprobar convocatoria sin Teams; crear una videollamada con contactos y un email externo, comprobar enlace y recepción; añadir/quitar participantes y reprogramar; completar con una conclusión interna y verificar que no llega al destinatario. Comprobar también el modo sin invitación y los estilos claro/oscuro.


## CRM: actualización de uso del 22/10/2026

### Contactos y permisos

El buscador del directorio de Contactos ignora tildes y mayúsculas en los campos que ya consultaba: «Jose» coincide con «José», y «garcia» con «García». Se conservan los datos originales y el ámbito de cartera. La mejora se aplica a esa tabla, sin prometer el mismo comportamiento en todos los selectores.

Ventas queda limitado en el backend a los clientes de su código comercial y sus contactos. Admin, Dirección, Tester y Producción tienen alcance global definido para Clientes y Contactos; los permisos de entrada a vistas se administran por rol. Sigue pendiente la comprobación completa de Tester/Producción en la interfaz. Alcance de lectura global y permiso de editar actividades o invitados son controles distintos.

### Visitas y videollamadas

Al crear una visita o videollamada, la primera columna contiene los datos de agenda y el **Mensaje para los invitados**. La segunda mantiene envío, selección de contactos, duración y emails externos en videollamadas. **Conclusiones / Resultado** queda debajo de ambas, a todo el ancho. Esta redistribución se aplica al alta; la edición conserva su disposición vigente. Los modos claro/oscuro y el formulario apilado en pantallas estrechas se mantienen.

En videollamada la ubicación es siempre **sala Teams**, visible en solo lectura al crear y editar. El servidor impone ese valor y lo exporta a Outlook. El enlace de unión a Teams sigue siendo generado por Microsoft 365. No se ejecuta una actualización masiva de eventos anteriores.

Para enviar una visita: marcar **Enviar invitación por correo / calendario**, seleccionar destinatarios con email válido, indicar fecha y hora y guardar con Microsoft 365 conectado y calendario habilitado. El destinatario recibe una convocatoria que puede aceptar; los detalles y conclusiones internos no se incluyen. La recepción real de una invitación de visita está confirmada por el usuario.

En una convocatoria real a Gmail se detectaron `Content-Language: en-US` y `LANGUAGE=en-US` pese a que el texto y el buzón estaban en español. Las nuevas convocatorias públicas declaran español mediante la propiedad de idioma del elemento de Exchange y `lang="es-ES"` en el HTML. Al completar una actividad se conserva la actualización de categorías sin reenviar campos de invitación que no cambian. Pendiente comprobar una nueva recepción después del despliegue; lo ya enviado conserva sus marcas.

### Agenda semanal compacta

Cada tarjeta tiene dos líneas: fecha/hora, icono, tipo y asunto; después empresa/contacto y estado. Los textos largos se recortan. Pulsar la tarjeta abre el detalle en un panel lateral dentro de la app, con el contenido completo y adjuntos registrados si es un correo. Desde allí se accede a editar los eventos según `can_edit`. Los correos son de solo lectura y no ofrecen edición desde la agenda. La consulta no abre el original de Outlook ni descarga archivos.

Los emails se muestran como recibidos/enviados cuando está informado y no reciben el aviso de reunión pendiente de conclusiones. La agenda semanal y el resumen inicial de jornada tienen funciones distintas: los emails históricos se excluyen del resumen inicial y de sus pendientes.

### Manual de formación y estado de entrega

La edición **1.1, de 22/10/2026**, del [manual de CRM Clientes y Contactos](manuales/crm-clientes-contactos/manual-crm-clientes-contactos.md) amplía sus 34 capítulos y conserva las capturas reales del 19/10. Incluye seis diagramas, dos de ellos nuevos para agenda y convocatoria, y un [PDF actualizado](../output/pdf/manual-crm-clientes-contactos.pdf).

Los cambios están sincronizados en la carpeta local; no se da por realizado su despliegue. Búsqueda, formularios y agenda tienen compilaciones correctas; las invitaciones y la ubicación tienen pruebas automatizadas. La comprobación de recepción del idioma corregido y de sala Teams en una invitación real sigue pendiente.


### Descargar el manual desde la aplicación

En **Ayuda → Manuales de usuario** se muestra el manual CRM con versión, fecha y tamaño. **Ver PDF** lo abre en otra pestaña; **Descargar PDF** guarda una copia para consulta sin conexión. Los botones recuperan el archivo con la sesión de la app. Si se bloquea la ventana, permitir ventanas emergentes o utilizar la descarga.

El acceso se ofrece únicamente en el menú **Ayuda → Manuales de usuario**; se han retirado los enlaces de Clientes, Contactos y de la ficha del contacto. Se necesita un perfil activo con permiso para CRM y al menos una de las vistas Clientes o Contactos. Los permisos se administran desde los roles actuales; no se crea un permiso independiente ni una tabla nueva. La sección de Ayuda puede abrirse con sesión iniciada, pero solo lista los documentos autorizados.

El PDF de uso interno se incluye en cada despliegue. Administración debe publicar el manual actualizado junto con la aplicación; los archivos ya descargados no se sustituyen automáticamente. Entrega local preparada, sin afirmar despliegue ni aceptación real de la descarga en producción.


### Ventas → Clientes: guía de filtros y totales - 23/10/2026

1. Pulsa una provincia en el mapa. La etiqueta de zona y el filtro **Territorio** muestran la misma provincia; el ranking lateral y la tabla pasan a esa selección.
2. También puedes abrir los filtros avanzados y elegir la provincia en **Territorio**. Se activa la misma zona del mapa. Los nombres de provincias se muestran en español; por ejemplo, Vizcaya corresponde también a los datos importados como Bizkaia.
3. Combina la zona con comercial, tipo de cliente, mercado, modelo de negocio, condiciones de pago o portes. Se mantienen los criterios comunes en mapa, tabla y exportación.
4. En el ranking, **Top 10** muestra solo los primeros diez de la selección; **Todos** permite revisar el conjunto completo de esa selección.
5. Para quitar la zona, vuelve a pulsarla, elimina su etiqueta, elige **Todos** en Territorio o restablece los filtros. El mapa y la tabla se desmarcan conjuntamente.

El mapa ya no se limita a los primeros 600 clientes. En una comprobación de solo lectura del 23/10, Vizcaya devuelve los mismos 31 clientes en el mapa y en la tabla de la cartera global utilizada para validar. Con filtros o permisos distintos, el total puede cambiar. Esta entrega está preparada localmente; verificar visualmente ambos recorridos después de desplegar.

Para interpretar el resumen de la tabla:

1. Consulta el pie **Totales**: muestra el número de clientes, ventas de 2023, 2024, 2025, 2026 (YTD) y acumulado. Incluye todos los resultados filtrados, aunque todavía no hayas desplazado la tabla hasta el final. **Top 10** limita solamente el ranking y no modifica estos totales.
2. El pie permanece visible al desplazar la tabla y se adapta a las columnas activadas. No suma porcentajes de margen, días de cobro ni campos descriptivos; conserva los importes negativos de los abonos. El acumulado corresponde a los cuatro ejercicios mostrados, no a toda la vida del cliente.
3. **Calculando…** indica que se está cargando la cartera. Si aparece **No se pudieron calcular**, recarga y comprueba la conexión antes de utilizar los importes. Una cartera vacía muestra cero clientes y cero euros.

La exportación Excel contiene los registros filtrados, pero no añade la fila visual de totales. El mapa puede representar como máximo 100 marcadores; ese límite no recorta la cartera ni los totales. Se mantienen los modos claro y oscuro. Los nombres de provincias son etiquetas de la app y no modifican los valores importados desde Business Central.

### Ficha del cliente: segmentos y potencialidad anual - 26/10/2026

1. Abre la empresa y busca **Segmentos y potencialidad**.
2. Pulsa **Añadir segmento** y busca por familia o subfamilia. Las opciones muestran ambos nombres; dTSTemp, dTSPres y dTSFlow requieren escoger una subfamilia. dTSCal, dTSLevel y dTSSens se seleccionan directamente.
3. Introduce la estimación anual en euros (ejemplo: **12.500,00**) y guarda. Se puede dejar vacía si aún no la conoces; cero significa una estimación de cero euros.
4. Repite para los demás segmentos del cliente. No se admite el mismo segmento dos veces.
5. El lápiz permite editar el importe; la papelera permite quitar la fila con confirmación. El pie suma los importes conocidos y avisa si hay estimaciones pendientes. Facturación muestra las ventas netas del año, sin IVA ni líneas de cuentas, y no se edita manualmente. Los segmentos con ventas aparecen automáticamente; las líneas sin clasificar se avisan.

El comercial edita sus clientes y Admin puede editar todos los autorizados. Si no ves controles, tu acceso a ese cliente es de consulta. Si aparece un aviso de tabla pendiente, Administración debe ejecutar el SQL de esta entrega. La funcionalidad no actualiza Business Central y requiere instalarse y probarse antes de utilizar datos reales.

### Manual descargable - revisión histórica del 26/10/2026

El PDF de **Ayuda → Manuales de usuario** se actualiza a **edición 1.2, 26/10/2026**, con 35 capítulos y 43 páginas. Incluye contactos compactos con navegación directa, segmentos y potencialidad anual, referencia por `client_id` estable de BC y una sección diferenciada de Ventas-Clientes (mapa, filtros y pie de totales). Se conserva el estado pendiente de instalación/pruebas reales de segmentos. Markdown, PDF fuente y PDF/catálogo de `backend/assets/user-manuals` se mantienen coordinados y revisados visualmente. La copia local está preparada; la de producción requiere publicar estos archivos junto con la app.


### Filtros de producto en Segmentos y potencial

En CRM > Clientes, usa **Familia**, **Subfamilia intermedia** y **Categoría final** para acotar la facturación y las líneas sin clasificar. El Excel refleja la selección. Restablece los filtros de producto para consultar la potencialidad anual por cliente y segmento.

### Segmentos: facturación anual - 02/11/2026

Consulta la ficha para ver la facturación por segmento y añade o edita su potencialidad con el lápiz. La cifra suma facturas y resta abonos de productos; las cuentas no se incluyen. Una fila automática continúa visible si tiene ventas aunque se quite su potencialidad. Se añade dTSPres → Gauges y Process se denomina Process-Seiko. La prueba de la ficha en la aplicación sigue pendiente.


### Manual CRM descargable - 02/11/2026

La edición 1.3 incorpora la facturación por segmento y los segmentos Gauges y Process-Seiko. El PDF disponible en Ayuda se actualiza junto a la aplicación. La instalación en producción y la aceptación funcional de esta funcionalidad siguen pendientes.


### Actualización CRM - 03/11/2026

La ficha compartida reúne contacto y localización en un bloque compacto. En CRM Clientes, **Segmentos y potencial** muestra tres KPI con explicación y fórmulas, tarjetas de familia y una tabla con filtros integrados, desplazamiento automático y totales. El filtro **Sin segmento** muestra productos pendientes por cliente; **Excel** exporta todas las filas filtradas. La facturación clasificada y el importe sin clasificar se presentan por separado; este último solo responde a vendedor y cliente. La potencialidad se edita desde la ficha. Verificar la vista y la descarga en la versión de aplicación utilizada.


## Actualización de permisos CRM - 5 de noviembre de 2026

El acceso a cada vista se gestiona mediante permisos de rol. Admin y Dirección tienen ámbito global en las vistas autorizadas y pueden editar los datos habilitados, crear y editar prospectos, registrar actividades y gestionar potencialidad. Pueden crear cortes manuales indicando el motivo obligatorio. El acceso individual anterior de Antoni a Oportunidades se ha retirado y depende del rol. Los seguimientos de ofertas solo se editan desde la app con fuente APP; las tablas sincronizadas desde Business Central siguen siendo de lectura. Los 11 casos funcionales fueron confirmados por el usuario; la actualización y ejecución de las pruebas automatizadas sigue pendiente.

En Contactos Prospectos la ficha muestra Información, Timeline y Eventos. El registro de emails para prospectos queda pendiente. Las indicaciones anteriores de esta documentación que limiten Dirección a consulta quedan sustituidas por esta actualización.


## Contactos Prospectos: ficha, edición y filtro por vendedor - 5 de noviembre de 2026

CRM - Contactos incluye Contactos Prospectos con tabla de contactos activos y acceso a la ficha completa. Admin y Dirección disponen de un filtro por comercial; el backend lo aplica antes de paginar y protege las carteras de otros roles. La ficha presenta Información, Timeline y Eventos. El botón Editar abre el formulario lateral con los datos existentes del prospecto y permite guardar con control de versión. Se conservan las acciones de vinculación y seguimiento existentes. El registro de emails para prospectos queda pendiente.

La compilación y la prueba específica del filtro se completaron; la validación visual y funcional del formulario lateral queda pendiente. Las pruebas automatizadas anteriores de permisos necesitan actualización y ejecución.

## Actualización del panel y Prospección - 6 de noviembre de 2026

El panel ejecutivo incorpora una agenda diaria de eventos, sincronizada con el selector de vendedor de Facturación y Presupuestos. Muestra días laborables de lunes a viernes y permite consultar eventos, incluidos los de prospectos. No muestra correos, tareas ni notas. Al pulsar un evento con contacto asociado se abre la ficha de ese contacto en Eventos; cuando no hay contacto asociado, incluidos los prospectos, se abre el detalle de la actividad. El nombre destacado indica el creador y puede no coincidir con el comercial asignado al cliente.

En Oportunidades > Prospección, Admin y Dirección disponen de un filtro de vendedor en Kanban y tabla. Solo Admin puede eliminar un prospecto tras confirmar la eliminación definitiva de su historial y actividades en el CRM. El cliente de BC y los eventos ya creados en Outlook se conservan. En Clientes > Segmentos y Potencial, los indicadores siguen el orden dTSTemp, dTSFlow, dTSPres, dTSLevel, dTSCal y dTSSens.

## Oportunidades: Kanban de ofertas - 6 de noviembre de 2026

En cada tarjeta se muestran número de oferta, fecha de cierre prevista, cliente y contacto. El importe total sin IVA aparece con dos decimales a la derecha, en la misma línea del contacto. Las tarjetas se ordenan por fecha de cierre ascendente dentro de cada fase; las que no tienen fecha válida aparecen al final. El detalle completo se abre al seleccionar la tarjeta. Cada fase muestra el número de ofertas y «Ofertado: importe (Pond: importe)»: el total sin IVA y el valor ponderado total según los filtros aplicados. Se redondean a euros enteros y se muestran con el símbolo € junto a la cifra; el color identifica la fase.

En la vista de tabla, la cabecera permanece visible y el desplazamiento vertical y horizontal se realiza dentro de la tabla. Al bajar se muestran más ofertas en bloques de 50; los datos ya están cargados para conservar los cálculos completos de los indicadores y del Kanban. Pulsa una fila para abrir la oferta.

## Eventos CRM: descripción y editor de conclusiones - 9 de noviembre de 2026

En las visitas a cliente y videollamadas, la sincronización desde Outlook conserva la descripción interna del CRM y no la sustituye por el texto público de la convocatoria. Las conclusiones de estas convocatorias permanecen privadas en el CRM. La corrección no recupera textos sobrescritos anteriormente.

Para escribir con más espacio, pulsa **Ampliar** junto a Conclusiones. Edita el texto y pulsa **Aplicar** para devolverlo al formulario; después guarda o completa el evento. **Cancelar** cierra la ventana sin aplicar sus cambios. La función también está en las actividades de prospectos y en el editor de eventos de la agenda comercial.

## Avisos de asignación y eventos de prospectos - 10 de noviembre de 2026

Al crear o reasignar un prospecto para otra persona, el vendedor recibe un aviso hasta que abre el prospecto. Se muestra en la bienvenida y en la agenda comercial; Dirección y Admin lo ven en la agenda ejecutiva y pueden filtrar por vendedor. Abrirlo con una cuenta distinta a la destinataria no lo marca como leído. La bienvenida abre por defecto Agenda de hoy y su enlace lleva a la agenda del panel.

La pestaña Eventos de Contactos Prospectos usa los filtros, contadores y colores de Contactos BC. La creación de reuniones internas y la eliminación individual de actividades de prospectos siguen pendientes. Los cambios requieren comprobación visual y funcional con usuarios reales.

### Actualización del historial de ofertas 12 de noviembre de 2026

El backend consulta las actividades de oferta en `crm_offer_activities` y los correos con oferta guardada en `crm_activities`. El complemento registra la asociación en el correo y, cuando existe seguimiento, también en el historial CRM. Ya no se consulta ni escribe `sales_quote_activities` desde estos flujos: la tabla y sus datos restantes se conservan, pero las entradas que solo existan allí no se migran ni aparecen automáticamente en el historial nuevo. La auditoría y las notas de cambio de fase se conservan y protegen; el seguimiento de fuente BC continúa en solo lectura.

El usuario confirmó la vinculación de eventos con oportunidades en la app local tras migrar la validación al seguimiento del CRM.

### Vinculación de eventos con ofertas 12 de noviembre de 2026

En la ficha del contacto, crea o edita un evento y selecciona una oferta abierta de la misma empresa en **Oferta vinculada (opcional)**. La relación requiere contacto y admite una sola oferta. Para corregirla selecciona otra oferta o **Sin oferta vinculada** y guarda. Las sugerencias por título requieren confirmación. La ficha de oferta muestra los eventos vinculados y la próxima acción pendiente con fecha más cercana. Las ofertas de BC conservan el seguimiento en solo lectura; los eventos ya vinculados se mantienen al cerrar la oferta.

La fase se comprueba en el seguimiento del CRM al mostrar el selector y al guardar. Las ofertas sin fase también se pueden vincular. Un vínculo anterior se conserva cuando la oferta se cierra.

El formulario de oferta muestra el importe, la previsión y la probabilidad de solo lectura en la cabecera; los parámetros se distribuyen en dos columnas y el comprador ocupa una línea con acceso a su contacto. **Historial de eventos** reúne eventos, cambios y correos disponibles en una lista compacta. El botón **Crear evento** está junto al título y abre el formulario de contacto con la oferta preseleccionada; desde el embudo debe seleccionarse primero el contacto. Las tarjetas abren el evento o el detalle histórico. Se retiró del formulario el apartado de observaciones, conservando los datos existentes.

## Seguimiento unificado de ofertas · 1 de diciembre de 2026

- **Ventas → Ofertas** permite consultar y exportar el documento y el seguimiento del CRM. Edita el seguimiento desde **CRM → Oportunidades** o la pestaña **Ofertas** de la ficha del contacto.
- En ambas vistas, **Año** empieza en **Todos** y permite seleccionar desde 2025. En Oportunidades, puedes usar **Fecha de cierre previsto** desde el KPI o la fila de filtros. **Eliminar filtros** recupera todos los años.
- El selector del complemento de Outlook muestra la fase del CRM tanto al detectar la empresa como al seleccionarla a mano. Puedes elegir una oferta **Sin fase** y registrar el correo conservando el seguimiento.
- Los cortes nuevos capturan el documento, el seguimiento y el primer evento pendiente con fecha. Los cortes publicados conservan sus datos originales.
