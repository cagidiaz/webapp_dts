# Histórico de pedidos de venta de PULSE

El [plan v2 en Word](Plan-Corporativo-PULSE-v2.docx) y su [PDF](Plan-Corporativo-PULSE-v2.pdf) documentan la propuesta del 22 de diciembre de 2026. Para comprobar la instalación existente, usar las consultas de lectura de esta guía. Las fases y los pasos de instalación del plan reflejan la situación inicial.

## Funcionamiento

- **API tablas BC** sincroniza las líneas de pedidos de venta. En la versión publicada revisada, el disparador de esta ruta tiene un intervalo de siete minutos sujeto a los filtros del flujo. El nodo **Marcar inicio pedidos** precede a la lectura de BC. El nodo **Sinc. Pedidos de Venta** llama a `order_history.sync_sales_orders_v1`.
- El saldo inicial se registra como `INITIAL`. Los eventos posteriores son altas, cambios, desapariciones y reactivaciones observados por pedido y línea. Una desaparición por sí sola no acredita una cancelación. Una línea creada y facturada entre dos lecturas puede faltar en el historial.
- **Cierre diario de cartera de pedidos** figura activo en n8n. La [plantilla de cierre](cierre-diario-cartera-n8n.json) está inactiva, sin credenciales ni rama manual. Usa EUR y el horario comunicado por el responsable, de lunes a viernes a las 17:15 en Europe/Madrid. El conector no permite cotejar los nodos internos del cierre publicado. No importar en paralelo con el cierre existente. Para una recuperación, verificar primero horario, entorno, moneda y conexión. La consulta de la plantilla guarda datos al ejecutarse.
- El cierre requiere un lote aceptado del día de hasta 45 minutos de antigüedad, recuento coincidente y líneas válidas. Guarda una sola fotografía diaria. El importe incluye lo pendiente de enviar y lo enviado sin facturar, antes de compensar anticipos.

## Comprobaciones de solo lectura

1. [Verificar el histórico](verificar-historico-pedidos.sql) comprueba el esquema, los cinco disparadores, los recuentos y los permisos. El recuento de cierres corresponde a líneas almacenadas. Para contar días, usar `count(distinct snapshot_date)` por origen.
2. [Conciliar por pedido](conciliar-cartera-por-pedido.sql) requiere sustituir las fechas de ejemplo por las de dos cierres reales del mismo origen. Las facturas y abonos se agrupan por fecha de registro posterior a la apertura y hasta el cierre inclusive. Revisar los documentos sin referencia, los avisos y las diferencias de corte horario. Con un solo cierre queda pendiente la conciliación de saldos.
3. Antes de usar estos datos en Book-to-Bill, validar las altas entre lecturas, los abonos, las cancelaciones, los anticipos y la comparabilidad de importes y monedas.

## Scripts de instalación para un entorno nuevo

Los scripts siguientes crean objetos y se ejecutan una sola vez. No volver a aplicarlos sobre el entorno ya instalado. Requieren la tabla de pedidos con clave única de documento y línea y campos de actividad y archivo.

1. [Esquema, tablas y disparadores](../../backend/prisma/migrations/add_sales_order_history.sql).
2. [Función de sincronización](../../backend/prisma/migrations/sync_sales_orders_v1.sql). Con `p_apply=true` actualiza también `public.sales_orders` y archiva líneas ausentes. Mantener un solo escritor y validar la empresa, la paginación completa, las claves y los recuentos antes de aplicar el lote. Una descarga parcial puede parecer completa.
3. [Función de cierre diario](../../backend/prisma/migrations/capture_sales_order_daily_snapshot_v1.sql).

La revisión local probó los cinco scripts con datos ficticios en PostgreSQL en memoria, sin ejecutar consultas en producción. La conciliación por pedido sigue pendiente de validación con cierres reales.
