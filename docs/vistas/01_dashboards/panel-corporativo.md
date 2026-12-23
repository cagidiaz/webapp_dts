# Panel Corporativo de PULSE

El Panel Corporativo está en `/corporate`. Durante la transición convive con el Panel Financiero, que conserva `/dashboard` como pantalla de inicio. El menú lateral abre el Corporativo y el enlace de la cabecera vuelve al Financiero.

Las tarjetas conservan la forma y la sombra de PULSE. Su superficie azulada tiene transparencia, un desenfoque suave y un borde visible en ambos temas. Todas tienen la misma altura, ajustada a la tarjeta con más contenido. Los títulos ocupan una línea y los indicadores usan tipografía y espacios compactos. El icono de información cambia de color al pasar el puntero y muestra un anillo al recibir el foco del teclado.

## Acceso desde Ajustes

La migración `backend/prisma/migrations/add_corporate_dashboard_module.sql` registra la vista en la matriz existente. Crea un permiso por rol y habilita inicialmente a ADMIN y DIRECCION. Si se vuelve a aplicar, conserva los permisos ya configurados.

Un administrador puede activar o desactivar la vista en **Configuración → Gestión de Usuarios → Permisos de Rol → Panel Corporativo**. La selección se aplica a todos los usuarios del rol. El menú requiere que exista un permiso habilitado. El endpoint de datos comprueba además que el perfil esté activo, pertenezca a ADMIN o DIRECCION y tenga permiso para la vista activa. El acceso directo por URL recibe el mismo control del servidor.

## Indicadores

Los importes usan las reglas del servicio de rendimiento comercial de PULSE con datos sincronizados de Business Central. La consulta emplea el ejercicio en curso y el límite de fecha del servicio de ventas. Cada tarjeta incluye un icono de información con su fuente, alcance y fórmulas.

| Indicador | Cálculo y fuente |
|---|---|
| Facturación neta | Facturas ordinarias + facturas de anticipo − abonos y devoluciones. Importes sin IVA de documentos registrados en `sales_documents`. Incluye cuentas contables. |
| Facturación del mes | Suma las facturas sin IVA y resta los abonos sin IVA registrados en `sales_documents`, desde el día 1 hasta hoy en `Europe/Madrid`. La comparación toma el mismo tramo del año anterior y limita el corte al último día del mes en un cambio de año bisiesto. La variación en euros y, cuando el importe anterior es positivo, el porcentaje entre paréntesis comparten una línea. El valor es verde si sube, rojo si baja y neutro si queda igual. Sin documentos valorados en uno de los periodos, queda pendiente la comparación. |
| Presupuesto comercial acumulado | Suma de `sales_budgets.monthly_budget` de los meses del periodo. Cumplimiento = ventas sin cuentas contables ÷ presupuesto × 100. Desviación = ventas sin cuentas contables − presupuesto. Cuando el objetivo es cero, la tarjeta informa de que no hay objetivo cargado. |
| Avance del objetivo anual | Compara las mismas ventas acumuladas sin cuentas contables con el presupuesto comercial de todo el ejercicio, calculado con `sales_budgets.monthly_budget`. Avance = ventas acumuladas ÷ objetivo anual × 100. Pendiente = objetivo anual − ventas acumuladas, con un mínimo de 0 €. El avance puede superar el 100 %. Si el objetivo anual es cero o negativo, la tarjeta informa de que falta un objetivo y deja el avance y el pendiente sin calcular. |
| Cartera actual | Pendiente de envío + enviado sin facturar. Las líneas activas de `sales_orders` se valoran al precio efectivo de línea, obtenido al dividir el importe de línea entre la cantidad. Los anticipos vivos del mismo cliente se compensan primero con lo enviado sin facturar y después con el pendiente de envío. |
| Cartera vencida | Cuenta los pedidos distintos con líneas activas de producto pendientes de enviar y fecha de envío anterior a hoy en `Europe/Madrid`. Importe = suma de importe neto de línea × cantidad pendiente ÷ cantidad total, antes de compensar anticipos. Junto al recuento de líneas vencidas se indican en rojo y entre paréntesis las líneas pendientes con fecha nula o anterior a 2000. El tooltip «Fecha inválida» indica que esas líneas se cuentan aparte. Las líneas vencidas sin importe calculable se muestran en otra fila si las hay. Se calcula sobre la cartera actual. |
| Cobertura de cartera | Meses de cobertura = cartera actual tras anticipos ÷ facturación mensual media. La media suma las facturas sin IVA y resta los abonos sin IVA de los últimos tres meses naturales completos, según fecha de registro, y divide el total entre tres. Usa `sales_documents` y la cartera del servicio de ventas. El mes en curso se excluye según la zona `Europe/Madrid`. Si alguno de los meses carece de documentos valorados o la media es cero o negativa, la cobertura se muestra como «Sin base de cálculo». Es una referencia de volumen, no una previsión de fechas de facturación. |
| Ofertas ponderadas a 90 días | Importe ponderado = suma de importe de oferta × probabilidad de éxito ÷ 100. Muestra también el número de ofertas y la suma sin ponderar. Cruza `sales_quotes` y `crm_offer_followups` por número de oferta. Exige importe positivo, probabilidad mayor que 0 y menor que 100, y fecha prevista entre hoy y hoy + 90 días, incluidos ambos extremos, en `Europe/Madrid`. Incluye los estados preliminar, presentada, enviada, evaluación, negociación y aprobación. Excluye ofertas cerradas, confirmadas o con factura que referencia su número de oferta. Se presenta por separado y no modifica las cifras de cartera confirmada. |
| Conversión de ofertas | Conversión = ganadas ÷ (ganadas + perdidas) × 100. Usa las ofertas de `sales_quotes` emitidas desde el comienzo del ejercicio hasta hoy en `Europe/Madrid` y su estado actual en `crm_offer_followups`. Normaliza mayúsculas y espacios de los estados. Las abiertas, las aceptadas sin marcar como ganadas y las que carecen de estado quedan fuera del cálculo. Sin ofertas resueltas se muestran ambos recuentos en cero y el porcentaje queda sin calcular. |
| Concentración de clientes | Cuota = facturación neta de los cinco clientes principales ÷ facturación neta total de la empresa × 100. Agrupa las facturas y los abonos sin IVA de `sales_documents` por cliente, desde el inicio del ejercicio hasta hoy en `Europe/Madrid`. Elige hasta cinco clientes identificados con saldo positivo, muestra su importe conjunto y cuenta todos los clientes identificados con saldo positivo. El total de empresa incluye los saldos negativos y los documentos sin cliente identificado. El porcentaje solo se calcula con total positivo. |
| Margen bruto de productos | Margen en euros = ventas netas de producto − coste real en moneda local. Margen porcentual = margen ÷ ventas netas de producto × 100. Reutiliza el cálculo de Margen de productos, sobre los movimientos de valor de las líneas registradas en el ejercicio hasta hoy. Incluye abonos y costes de líneas de cantidad distinta de cero con venta a cero. Excluye anticipos y líneas de cuentas contables. Se muestra como provisional hasta validar los ajustes de coste. |
| Rentabilidad por familia | Bloque con barras de margen en euros y porcentaje sobre las ventas netas de cada familia. Usa las mismas líneas y fechas que Margen de productos. Muestra las cuatro familias de primer nivel de PULSE, Temperatura (`DTSTEMP`), Presión (`DTSPRES`), Caudal (`DTSFLOW`) y Resto de instrumentación (`DTSOTROS`). Las barras comparten escala y los márgenes negativos se dibujan a la izquierda del cero. Si faltan ventas o coste válidos para calcular una familia, se muestra un guion. El desglose de las seis divisiones estratégicas queda pendiente de validar la clasificación. |

La cartera es la posición operativa actual tras anticipos. Las fotografías del cierre diario conservan importes antes de compensar anticipos. Esta entrega utiliza las lecturas del servicio existente y funciona aunque aún no haya fotografías diarias.

## Validación de puesta en marcha

1. Ejecutar la migración de permisos en el entorno de verificación.
2. Entrar con ADMIN o DIRECCION y comprobar que el Financiero sigue como inicio y que la vista Corporativo aparece en el menú.
3. Contrastar las tarjetas con los indicadores del servicio de ventas y abrir sus ayudas. Comparar el margen con Margen de productos para el mismo periodo.
   En Rentabilidad por familia, contrastar el margen en euros y el porcentaje con el primer nivel de familias de Margen de productos para el mismo corte.
   En Cobertura de cartera, comprobar que el importe coincide con Cartera actual y que la media excluye el mes en curso. Sin una base positiva para los tres meses, la tarjeta informa del estado en lugar de mostrar un cociente.
   En Ofertas ponderadas, contrastar el recuento y los importes con el seguimiento del CRM y comprobar que la cifra no se suma a la cartera.
   En Conversión de ofertas, verificar el año de emisión y contrastar el porcentaje con los recuentos de ganadas y perdidas.
   En Concentración de clientes, confirmar que los abonos se deducen antes de ordenar los clientes y que la cuota utiliza la facturación neta total.
4. Desactivar la vista para un rol permitido en Ajustes. Comprobar que desaparece el acceso del menú y que el endpoint devuelve HTTP 403 para ese rol.
5. Confirmar que un rol distinto de ADMIN o DIRECCION recibe HTTP 403. Volver a poner el permiso del rol de prueba en su estado inicial.

El presupuesto del Word se usa solo como ejemplo de diseño. PULSE toma el objetivo del presupuesto comercial cargado.
