# Ventas · Margen de productos

La vista `/sales/product-margin` usa las fechas de contabilización de Business Central desde 2024. Presenta ventas netas, coste, beneficio y margen. Las pestañas permiten analizar las líneas incluidas por responsable de producto, vendedor, familia, cliente o producto. Al pulsar un nombre se añade un filtro que se conserva al cambiar de pestaña. El enlace del documento abre su desglose en el Histórico de Facturación. Los iconos de información explican las fórmulas, los campos de origen y las exclusiones.

La familia principal se obtiene del catálogo actual mediante `products.subfamily_code` y `product_categories.subfamily_code`. Cada `family_code` reúne todas sus subfamilias. Se muestra `family_name` o el código cuando falta el nombre. «Sin familia» agrupa las líneas sin código y se filtra con `family=`. La primera página de la API devuelve todos los grupos ordenados por beneficio o margen ponderado. Las páginas siguientes solo amplían el detalle.

La pestaña «Líneas de venta» conserva los filtros de los cinco desgloses y carga lotes de 50 al desplazarse. La columna «Product Man.» muestra el código y ofrece el nombre al pasar el cursor. La fila inferior permanece fija y muestra los totales de todas las líneas válidas del filtro junto al recuento de líneas cargadas. En espacios de menos de 900 píxeles de ancho, cada línea se organiza en varias filas con etiquetas.

El desglose por vendedor usa el comercial asignado actualmente al cliente en `customers.salesperson_code`, como en Facturación. Las líneas sin asignación se agrupan como «Sin vendedor asignado».

## Cálculo

En Familia de producto, las flechas despliegan familia → subfamilia intermedia → categoría final. Los niveles se identifican con `family_code`, `intermediate_subfamily_code` y `products.subfamily_code`. La categoría final incluye el nombre del subgrupo anidado cuando existe. Pulsar el nombre filtra por la ruta completa. La fila Total de cada pestaña usa el resumen de las líneas válidas, sin duplicar los importes de los niveles desplegados.

- Solo se incluyen líneas `Item` de documentos registrados. Se excluyen los anticipos. Las facturas y abonos se muestran en el ejercicio y mes en que se contabilizaron.
- La venta neta se obtiene de `Sales_Amount_Actual` en los movimientos de valor de la línea. Es el importe en moneda local sin IVA después de los descuentos de línea y de factura.
- El coste proviene de los movimientos de valor reales aplicados por Business Central a cada línea de producto, con los ajustes asociados a la venta y el método de valoración que BC aplicó. El coste por unidad se obtiene dividiendo el coste de línea entre la cantidad facturada con su signo.
- En los abonos, la cantidad de la línea toma el signo del documento y la venta neta conserva el signo de movimientos de valor. El coste real se importa con signo de negocio, positivo en una venta y negativo cuando se revierte inventario. Un abono que solo corrige el precio puede tener coste cero cuando esté comprobado. El beneficio es venta neta menos coste. En los totales y rankings, el margen es el beneficio total dividido entre la venta neta total.
- Las líneas sin neto conocido, sin coste verificable o con cantidad nula o cero quedan visibles para revisión y fuera de los indicadores. Si la venta neta es cero y la cantidad es distinta de cero, el beneficio de la línea es el coste con signo invertido. El margen porcentual queda vacío tanto para líneas como para grupos con venta neta cero.
- **Coste de ventas a precio cero** muestra la parte del coste real que corresponde a líneas incluidas con neto cero, también las descontadas al 100 %. Este importe ya está incluido en el coste total y se resta una sola vez. Las reversiones de coste en abonos reducen el indicador. La primera página devuelve en `zeroDocuments` todas las líneas afectadas por los filtros, agrupadas por documento. El detalle permite buscar, ocultar los costes cero y abrir el documento completo. Los filtros del detalle solo cambian su subtotal.
- El responsable de cada línea se toma de la asignación actual del catálogo. La referencia de producto enlaza con su subfamilia mediante `products.subfamily_code`, y el responsable se obtiene de `product_categories.pm_code`. Esta regla se aplica a facturas y abonos de todos los ejercicios. Una línea sin asignación en el catálogo figura como «Sin responsable asignado».
- El filtro **Motivo** clasifica el documento como muestra o reposición cuando la referencia lo indica. «Posible inclusión en otra línea» requiere otra línea de producto con venta neta positiva en la factura completa, incluso si queda fuera del filtro principal. La inclusión se confirma en el pedido o la oferta. Los documentos sin indicios suficientes quedan como «Sin clasificar».

## Campos que debe cargar la sincronización

La migración `backend/prisma/migrations/add_sales_product_margin.sql` se aplica por consola con el propietario de la base. Añade columnas a `value_entries` y crea la vista `sales_product_margin_values`. Aplicarla antes de desplegar el backend o publicar el nuevo mapeo de n8n. En `API tablas BC`, los campos nuevos se añaden a `Edit Fields` en la rama `BC Movimientos Valor → If2 → Split Out1 → Edit Fields → Create files`. `Create files` guarda en `value_entries` mediante el mapeo automático. Las ramas documentales conservan el mapeo de `Line_Amount` a `line_amount`.

| Columna de destino | Origen y criterio |
| --- | --- |
| `value_entries.document_line_no` | `Document_Line_No`, número de línea del documento registrado. |
| `value_entries.item_ledger_entry_no` | `Item_Ledger_Entry_No`, referencia para trazar el movimiento de producto. |
| `value_entries.is_adjustment` | `Adjustment`, indicador de ajuste en BC. |
| `value_entries.discount_amount` | `Discount_Amount`, descuento total en moneda local con el signo de origen. |
| `value_entries.sales_amount` | `Sales_Amount_Actual`. El mapeo ya existe. |
| `value_entries.cost_amount` | `Cost_Amount_Actual`. El mapeo ya existe. |

Las consultas GET confirmaron que los importes de `Sales_Amount_Actual` coinciden con el neto de las líneas de producto de la factura FV26-1113, que tiene descuento de factura, además de las muestras FV26-1509 y AAV26-0037. La vista suma los importes en moneda local. Invierte el signo contable del coste y del descuento para mostrarlos con la misma convención que la venta.

La vista agrupa por tipo, número, línea y artículo. Los movimientos de albarán quedan fuera del cálculo. Un ajuste futuro con esas referencias se incorpora al consultar la vista. Los ajustes sin referencia de línea quedan pendientes de conciliación antes de asignarlos a una factura, porque una entrada de producto puede estar vinculada a envíos o facturas parciales. Para cargar datos históricos, actualizar las entradas de `value_entries` por `entry_no` con las referencias del servicio `Movimientos_valor_Excel`. Las líneas sin movimientos vinculados se muestran pendientes. El coste unitario `unit_cost_lcy` permanece en sus vistas documentales.

## Acceso

El endpoint `GET /sales-documents/product-margin/dashboard` comprueba un perfil activo y los permisos de `/sales` y `/sales/product-margin`. La migración concede el nuevo permiso inicialmente a Admin y Dirección. Se puede ajustar en Gestión de Usuarios.
