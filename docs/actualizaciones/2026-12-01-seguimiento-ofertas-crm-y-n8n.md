# Seguimiento de ofertas y sincronización con Business Central

Publicado el 1 de diciembre de 2026. Actualizado el 10 de diciembre de 2026.

## Origen de los datos

| Tabla | Responsabilidad |
| --- | --- |
| `sales_quotes` | Número, cliente, comercial, fecha, importe y demás datos del documento de Business Central. La aplicación los consulta en solo lectura. n8n actualiza la importación. |
| `crm_offer_followups` | Fase, probabilidad, tipo, fechas de seguimiento, motivos, observaciones y contacto. Se relaciona con `sales_quotes` por `document_no`. La edición en CRM requiere una fila de seguimiento, permisos y acceso a la cartera. |
| `crm_activities` y `crm_offer_activities` | Eventos, correos e historial comercial. Las notas de cambio de fase y la auditoría se conservan. |

Ventas → Ofertas, Oportunidades, la pestaña Ofertas de un contacto, los cortes nuevos, el selector del complemento de Outlook y la vinculación de eventos usan el seguimiento del CRM. Una oferta sin seguimiento conserva los datos del documento y muestra los campos comerciales vacíos. Los cortes publicados mantienen la fotografía original.

## Workflow publicado de n8n

En «API tablas BC», la rama de ofertas sigue el recorrido `BC Quotes → If6 → Split Out20 → Edit Fields11 → Upsert Quotes`. La consulta de Business Central limita los campos solicitados a datos del documento y al código de contacto. `Upsert Quotes` guarda primero el documento y, en la misma sentencia, crea una fila de seguimiento con los campos comerciales vacíos si la fecha de documento es desde el 01/01/2025, el contacto pertenece al cliente y aún no existe seguimiento. El código de contacto se comprueba contra `contacts.contact_no`. Para un seguimiento existente, n8n actualiza el contacto e incrementa la versión solo si BC envía un código distinto que pertenece al cliente de la oferta. La fase, las fechas, los motivos y las notas se conservan.

La rama anterior que escribía en `sales_quotes_crm` queda fuera del recorrido de ofertas, igual que los nodos anteriores `Upsert Quotes CRM2` y `Upsert Quotes CRM3`. La conexión de pedidos de compra que usa `Upsert Quotes1` es independiente.

| Resultado del nodo | Cómo interpretarlo |
| --- | --- |
| `seguiminto_sincronizado` | Etiqueta publicada para un alta de seguimiento o un cambio efectivo de contacto. |
| `existente_conservado` | El documento se sincronizó y conservó su seguimiento. |
| `pendiente_contacto` o `pendiente_fecha` | Se guardó el documento. El alta del seguimiento requiere un contacto válido o una fecha válida y que la oferta se procese otra vez. |
| `datos_documento_incompletos` | Falta número, cliente o código de comercial. Corrige el dato antes de reprocesar la oferta. |
| `anterior_a_2025` | El documento se sincronizó y queda fuera del alta automática de seguimientos. |

## Validación y retirada del esquema antiguo

El usuario confirmó las pruebas locales de ofertas, cortes, complemento y vinculación de eventos. También confirmó la prueba de solo lectura y las comprobaciones solicitadas en el workflow publicado. El paso 2 se desplegó en producción y se verificó la retirada de `crm_offer_followups.source` en Supabase.

El modelo Prisma, los scripts antiguos y sus pruebas aún conservan referencias al esquema anterior. Antes de borrar nada, deben revisarse las vistas, funciones, triggers y claves foráneas reales de Supabase, especialmente la relación de `sales_quote_activities` con `sales_quotes_crm`. Hay que respaldar el histórico pendiente de revisión. `cerrado` y `pedido_confirmado` se mantienen porque Ventas los usa como datos del documento. El histórico de cortes se vació el 10 de diciembre. Los cortes nuevos usan las fases del CRM sin distinguir fuentes y su exportación CSV prescinde de esa columna.
