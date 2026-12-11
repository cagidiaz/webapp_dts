# Seguimiento de ofertas y sincronización con Business Central

Publicado el 1 de diciembre de 2026. Actualizado el 11 de diciembre de 2026.

## Origen de los datos

| Tabla | Responsabilidad |
| --- | --- |
| `sales_quotes` | Número, cliente, comercial, fecha, importe y demás datos del documento de Business Central. La aplicación los consulta en solo lectura. n8n actualiza la importación. |
| `crm_offer_followups` | Fase, probabilidad, tipo, fechas de seguimiento, motivos, observaciones y contacto. Se relaciona con `sales_quotes` por `document_no`. La edición en CRM requiere una fila de seguimiento, permisos y acceso a la cartera. |
| `crm_activities` y `crm_offer_activities` | Eventos, correos e historial comercial. Las notas de cambio de fase y la auditoría se conservan. |

Ventas → Ofertas, Oportunidades, la pestaña Ofertas de un contacto, los cortes nuevos, el selector del complemento de Outlook y la vinculación de eventos usan el seguimiento del CRM. Una oferta sin seguimiento conserva los datos del documento y muestra los campos comerciales vacíos. Los cortes publicados mantienen la fotografía original.

## Workflow publicado de n8n

En «API tablas BC», la rama de ofertas sigue el recorrido `BC Quotes → If6 → Split Out20 → Edit Fields11 → Upsert Quotes`. La consulta de Business Central limita los campos solicitados a datos del documento y al código de contacto. `Upsert Quotes` guarda primero el documento y, en la misma sentencia, crea una fila de seguimiento con los campos comerciales vacíos si la fecha de documento es desde el 01/01/2025, el contacto pertenece al cliente y aún no existe seguimiento. El código de contacto se comprueba contra `contacts.contact_no`. Para un seguimiento existente, n8n actualiza el contacto e incrementa la versión solo si BC envía un código distinto que pertenece al cliente de la oferta. La fase, las fechas, los motivos y las notas se conservan.

| Resultado del nodo | Cómo interpretarlo |
| --- | --- |
| `seguiminto_sincronizado` | Etiqueta publicada para un alta de seguimiento o un cambio efectivo de contacto. |
| `existente_conservado` | El documento se sincronizó y conservó su seguimiento. |
| `pendiente_contacto` o `pendiente_fecha` | Se guardó el documento. El alta del seguimiento requiere un contacto válido o una fecha válida y que la oferta se procese otra vez. |
| `datos_documento_incompletos` | Falta número, cliente o código de comercial. Corrige el dato antes de reprocesar la oferta. |
| `anterior_a_2025` | El documento se sincronizó y queda fuera del alta automática de seguimientos. |

## Retirada del esquema antiguo en producción

El 11 de diciembre de 2026 se eliminaron `sales_quote_activities` y `sales_quotes_crm` de `dts_produccion` después de verificar el respaldo de las dos tablas. Los 133 correos antiguos ya estaban vinculados a las mismas ofertas en `crm_activities`. Tras el borrado se confirmaron 2.058 seguimientos y 334 correos en las tablas activas.

Se superaron las pruebas en producción de apertura y edición de oportunidades, historial de correos, seguimiento en Ventas → Ofertas y en la ficha del contacto, carga del listado de Cortes y búsqueda de una oferta desde Outlook.

Los cortes usan las fases del CRM y se exportan sin la columna Fuente. Ventas sigue usando `cerrado` y `pedido_confirmado` como datos del documento de Business Central.

### Columnas de seguimiento retiradas de sales_quotes

El 11 de diciembre de 2026 se retiraron de `public.sales_quotes` en `dts_produccion` las columnas `estado_oferta`, `confirmacion_date`, `cierreprev_date`, `motivo_ganada`, `motivo_perdida`, `observaciones`, `probabilidad_exito`, `oferta_type` y `valor_oferta_ponderado`. El seguimiento se guarda en `crm_offer_followups` y la app calcula el valor ponderado a partir del importe de la oferta y la probabilidad del seguimiento.

Antes de la retirada se verificó un respaldo de las nueve columnas para las 2.058 ofertas, identificadas por `document_no`. Se cotejaron todos los valores, incluidos los nulos, y se verificó la suma SHA-256. Después se confirmó que las nueve columnas ya no existían y que seguían disponibles las 2.058 ofertas, los 2.058 seguimientos y los 335 correos.

Pruebas funcionales superadas en producción:

- **Ventas → Ofertas:** consulta de importes, fase, probabilidad y valor ponderado, y filtro por cierre previsto.
- **Oportunidades:** guardado de un cambio de seguimiento y comprobación al volver a abrir la oferta.
- **n8n:** ejecución de `Upsert Quotes` sin errores y conservación del seguimiento de la oferta procesada.
