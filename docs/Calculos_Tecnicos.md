# 📘 Documentación Técnica de Cálculos y Lógica Negocio
## Proyecto: dTS Instruments WebApp BI

Este documento detalla la procedencia de los datos y las operaciones matemáticas aplicadas en las distintas vistas de la aplicación para obtener los KPIs financieros mostrados.

### Cartera de Clientes: actualización del 23/10/2026

El resumen de `/sales/customers` pasa a un pie fijo de la tabla y se eliminan las cuatro tarjetas superiores. El pie suma la cartera completa filtrada reutilizada del mapa, con selección geográfica por identificador estable, exclusión de comodines y conservación de importes negativos. No se limita a las páginas visibles ni al Top del ranking. Las fuentes, valores alternativos y alcance del acumulado 2023–2026 se detallan en [Definiciones de KPIs](kpi-definitions.md). No se añaden consultas para el pie ni se modifican las tablas de Business Central.

---

## 1. Dashboard de Control (Resumen Ejecutivo)
La vista principal orquesta datos de presupuestos y estados de resultados históricos.

*   **Consecución de Ventas (%)**: 
    - *Operación*: `(Ventas Reales YTD / Ventas Presupuestadas Anuales) * 100`
    - *Objetivo*: Medir el grado de cumplimiento del objetivo comercial anual a fecha de hoy.
*   **Proyección de Ventas (Cierre)**:
    - *Operación*: `(Ventas Reales YTD / Número de meses transcurridos) * 12`
    - *Lógica*: Aplica una progresión lineal simple para estimar el cierre de año si se mantiene el ritmo actual.
*   **EBITDA Acumulado**:
    - *Fórmula*: `Ingresos Netos (A1) - Compras (A4) - Gastos Personal (A6) - Otros Gastos (A7)`
    - *Nota*: No incluye amortizaciones (A8) ni gastos financieros (A13) para reflejar el beneficio operativo real.

---

## 2. Balances Estimados (Cierre Proyectado)
A diferencia de los balances históricos, el año en curso (ej. 2026) muestra un **Balance Estimado (Est.)** que proyecta el cierre del ejercicio.

*   **¿Cómo se calcula el Balance Estimado?**:
    - **Punto de Partida**: Se toma el valor real del último mes cerrado en contabilidad.
    - **Escalado por Run-Rate**: Se proyecta el resto de los meses (hasta llegar a 12) basándose en la tendencia real actual multiplicada por la estacionalidad esperada.
    - **Ajuste por Presupuesto**: Las partidas operativas (Cuentas por Cobrar de Clientes, Cuentas por Pagar a Proveedores e Inventario) se ajustan proporcionalmente según el crecimiento de ventas o compras definido en el presupuesto oficial. Si el presupuesto prevé un incremento del 20% en ventas, el saldo de Clientes en el balance estimado escalará ese mismo 20% respecto a su run-rate.
*   **¿Dónde se utiliza?**:
    - **Vistas de Ratios**: Los ratios de DSO (días de cobro) y DPO (días de pago) para el año actual usan este valor proyectado para ofrecer una visión de futuro coherente con el presupuesto.
    - **Análisis de 4 Puntos Clave**: Permite simular el impacto en la liquidez y solvencia a final de año si se cumplen los objetivos comerciales.
    - **Panel de Simulaciones**: El modo "Escenario Presupuesto" utiliza este balance escalado como base inicial.

---

## 3. Análisis de Balances (Estructural)
Esta vista usa el "Análisis Vertical" y "Horizontal" clásico.

*   **Análisis Vertical (% sobre Activo)**:
    - *Operación*: `(Importe de la Cuenta / Total Activo) * 100`
    - *Uso*: Determinar el peso relativo de cada masa (ej. ¿Qué porcentaje del activo es Inmovilizado frente a Caja?).
*   **Variación Interanual (Horizontal)**:
    - *Operación*: `((Valor Año N / Valor Año N-1) - 1) * 100`
    - *Uso*: Identificar crecimientos o desinversiones respecto al año inmediatamente anterior.

---

## 4. Análisis de 4 Puntos Clave
Lógica de ratios de solvencia y estructura financiera.

*   **Ratio de Liquidez**:
    - *Fórmula*: `Activo Circulante (1.B) / Pasivo a Corto Plazo (2.C)`
    - *Umbral*: Óptimo > 1.5. Indica si hay suficiente dinero a corto plazo para pagar deudas inmediatas.
*   **Ratio de Capitalización**:
    - *Fórmula*: `(Patrimonio Neto (2.A) / Total Pasivo y PN (2.TOT)) * 100`
    - *Umbral*: Óptimo > 30%. Es el porcentaje de la empresa financiado por los socios.
*   **Ratio de Endeudamiento**:
    - *Fórmula*: `(Pasivo Largo Plazo (2.B) + Pasivo Corto (2.C)) / Patrimonio Neto (2.A)`
    - *Umbral*: Óptimo < 1.0. Relación entre deuda externa y capital propio.
*   **Ratio de Garantía**:
    - *Fórmula*: `Total Activo (1.TOT) / Total Pasivo (Deuda Externa)`
    - *Umbral*: Óptimo > 1.5. Respaldo patrimonial frente a terceros en caso de liquidación.

---

## 5. Ratios de Ciclo y Rotación (Eficiencia)
Calculados en la vista de Ratios y Gráficos.

*   **DSO (Días de Cobro)**:
    - *Fórmula*: `(Clientes (Balance 1.B.III) / Ventas Anuales (P&L A.1)) * 365`
    - *Lógica*: Tiempo medio que transcurre desde la venta hasta el cobro.
*   **DPO (Días de Pago)**:
    - *Fórmula*: `(Proveedores (Balance 2.C.IV) / Compras Anuales (P&L A.4)) * 365`
    - *Lógica*: Tiempo medio que la empresa tarda en pagar a sus proveedores.
*   **DIO (Días de Inventario)**:
    - *Fórmula*: `(Existencias (Balance 1.B.II) / Compras Anuales (P&L A.4)) * 365`
    - *Lógica*: Cuántos días tarda la mercancía en el almacén antes de ser vendida.
*   **CCC (Ciclo de Conversión de Caja)**:
    - *Fórmula*: `DIO + DSO - DPO`
    - *Interpretación*: Días necesarios para que un euro invertido en compras vuelva a la caja como cobro.

---

## 6. Motor de Simulación (Escenarios)
Lógica predictiva reactiva a inputs del usuario.

*   **Ventas Simuladas**: 
    - `Ventas Base * (1 + Incremento % seleccionado)`
*   **Compras Simuladas**:
    - `Compras Base * (1 + Variación % seleccionada)` 
    - *Vínculo*: En modo "Presupuesto", el motor vincula automáticamente el incremento de ventas al de compras (1:1).
*   **EBITDA Simulado**:
    - `Ventas Sim - Compras Sim - Gastos Operativos Fijos (Personal y Otros)`
    - *Nota*: Los gastos de personal y otros gastos generales se consideran **fijos** en la simulación (no escalan con las ventas).
*   **Estimación de Tesorería (Caja)**:
    - *Fórmula*: `EBITDA Simulado * 0.85`
    - *Lógica*: Aplica un factor de prudencia comercial del 15% para estimar el flujo libre de caja operativa (excluyendo inversiones y amortizaciones).

---

---

## 7. Análisis Comercial y Presupuestos (Motor Unificado)
Lógica aplicada en los paneles de **Ventas vs Presupuestos** (`/sales/budgets`) y **Presupuestos x Product Manager** (`/sales/product-budgets`). Ambas vistas comparten **exactamente las mismas tablas y criterios de agregación documental**:

*   **Facturación Neta de Producto (Items)**:
    - *Operación*: $\sum_{\text{Facturas}} \text{line\_amount} - \sum_{\text{Abonos}} \text{line\_amount}$ exclusivamente para líneas con $\texttt{LOWER(type)} = \text{'item'}$.
    - *Origen*: Tablas documentales `sales_documents` y `sales_document_lines`.
    - *Justificación*: Aísla costes accesorios (portes de cuenta 624, servicios contables) y anticipos para contrastar de forma estrictamente homogénea con el presupuesto comercial de catálogo.
*   **Facturación Documental Total**:
    - *Operación*: $\text{Facturas Ordinarias (FV)} + \text{Prepagos Facturados (PFV)} - \text{Abonos (AAV)}$.
    - *Origen*: Cabeceras de `sales_documents` netas de impuestos.
*   **Prepagos Vivos Pendientes de Facturar (PFV)**:
    - *Operación*: Saldo vivo de anticipos cobrados cuyas ventas o mercancías asociadas aún no han sido entregadas ni liquidadas mediante factura ordinaria definitiva `FV`.
    - *Lógica de Compensación*: Se calcula cliente por cliente mediante asignación FIFO cruzando con las líneas de cuenta `438%` de las facturas `FV`.
*   **KPIs de Cartera y Pedidos Abiertos (`sales_orders`)**:
    - *Precio Efectivo Neto*: $\text{Precio Efectivo} = \frac{\text{line\_amount}}{\text{quantity}}$ (para absorber descuentos por línea o cabecera). Las líneas a precio cero o cantidad cero se excluyen.
    - *Cartera Bruta (€)*: $\sum (\text{outstanding\_quantity} \times \text{Precio Efectivo})$.
    - *Pendiente de Facturar Bruto (€)*: $\sum (\text{qty\_shipped\_not\_invoiced} \times \text{Precio Efectivo})$.
    - *Deducción de Prepagos Vivos (Cliente a Cliente)*:
      1. El prepago vivo de cada cliente compensa en primer lugar su importe enviado pendiente de facturar: $\text{Pendiente Neto} = \max(0, \text{Pendiente Bruto} - \text{Prepagos})$.
      2. El remanente no consumido compensa su cartera de pedidos abierta: $\text{Cartera Neta} = \max(0, \text{Cartera Bruta} - \text{Remanente})$.
      3. Está estrictamente prohibido compensar prepagos entre clientes distintos.
    - *Consistencia en Cuentas Contables*: La porción de líneas de tipo cuenta contable (`G/L Account`) nunca excede el neto total resultante: $\min(\text{cuentas}, \text{totalNeto})$.
    - *Desglose y Totalización de Cartera (Transparencia Operativa)*:
      Para auditar pedidos especiales y líneas contables, el modal de información desglosa y totaliza la cartera viva neta en tres sumandos aditivos:
      1. $\text{Cartera Items} = \max(0, \text{Cartera Neta Total} - \text{Cartera Cuentas G/L Neta})$ (Material estándar de catálogo).
      2. $\text{Cuentas G/L (Dif. SEIKO)} = \max(0, \text{Cartera Cuentas G/L Neta} - \text{Cartera Neta SEIKO})$ (Líneas contables del resto de clientes).
      3. $\text{Cartera SEIKO (CL100427)} = \text{Cartera Neta del cliente SEIKO FLOWCONTROL GMBH}$ (Pedidos en cuenta contable `7050004`).
      4. $\text{Total Cartera de Pedidos} = \text{Cartera Items} + \text{Cuentas G/L (Dif. SEIKO)} + \text{Cartera SEIKO}$.
*   **Desviaciones y Cumplimiento**:
    - *Desviación (€)*: $\text{Facturación Neta Items} - \text{Objetivo Presupuestado}$.
    - *Cumplimiento (%)*: $\left(\frac{\text{Facturación Neta Items}}{\text{Objetivo}}\right) \times 100$.

---

### 7.1 Motor del Generador de Presupuestos (Excel Engine) (`/settings/budget-generator`)
Servicio backend (`budget-generator.service.ts`) que automatiza la confección de los libros Excel normalizados para la planificación del ejercicio siguiente ($2027$):

*   **Comparativa Histórica Integrada en Misma Fila (Opción B)**:
    - Clave de consolidación: $\text{customer\_code} + \text{'\_'}' + \text{product\_no}$.
    - Para cada cliente y producto se agregan independientemente:
      1. *Año Anterior Cerrado ($2025$)*: $\text{UdFacturadas 2025}$ (columna L) y $\text{Facturación 2025}$ (columna S).
      2. *Año en Curso ($2026$)*: $\text{udFacturadas 2026 hasta hoy}$ (columna M), $\text{UdCartera}$ (columna N) y $\text{total linea fact. 2026 hasta hoy}$ (columna T).
    - *Inclusión de Filas*: Se incluyen todas las combinaciones con ventas en $2025$, ventas en $2026$ o pedidos pendientes en cartera viva.
*   **Precio Unitario Base y Proyectado**:
    - $\text{Precio Base 2026} = \frac{\text{factAmount}}{\text{udFacturadas}}$ (o en su defecto cartera / tarifa).
    - $\text{Precio Proyectado 2027} = \text{Precio Base 2026} \times \left(1 + \frac{\text{\% Incremento}}{100}\right)$.
*   **Fórmulas Excel Bloqueadas**:
    - $€\ \text{Previsión 2026} = \text{UdPrevisión (O)} \times \text{PrecioVentaActual (Q)}$.
    - $€\ \text{Objetivo 2027} = \text{UdObjetivo (P)} \times \text{PrecioVentaSiguiente (R)}$.
*   **Excepción de Negocio Permanente (Seiko Flowcontrol GMBH - `CL100427`)**:
    - Las líneas facturadas con la cuenta contable `7050004` (*Comisiones Seiko*) son autorizadas de forma permanente y se unifican bajo el código de producto histórico `SEICOMIS`.
    - Esta regla garantiza que el comercial dispone en una sola fila de las comisiones históricas ($8.827,40\ \text{€}$ en $2025$) y del acumulado corriente ($38.765,43\ \text{€}$ en $2026$) para fijar su previsión y objetivo.

---

### 7.2 Ventas y presupuesto por segmento

Ambas vistas usan `GET /sales/budget-segments`. La consulta clasifica las líneas antes de agregarlas por segmento y mes. La tabla y su Excel parten del mismo resultado. Los KPI y el gráfico general conservan sus consultas y su posición al alternar las pestañas.

| Concepto | Origen y criterio |
|---|---|
| Presupuesto | Suma de `sales_budgets.monthly_budget`. Se utiliza la subfamilia de la línea presupuestaria, incluidos los códigos de producto genéricos `99999999`, `GEN18000` y `XXXXXXXX`. |
| Ventas actuales y anteriores | Facturas menos abonos en líneas `Item`, mediante la subfamilia de la ficha actual del producto. El histórico usa los mismos meses del ejercicio anterior. |
| Segmento explícito | Se toma la regla de `crm_segment_subcategories` para la combinación de familia y subfamilia. |
| Temperatura sin segmento explícito | Los mapeos dinámicos de `ETM` y `DTSTEMP` usan el modelo de negocio para clasificar en OEM o Process. Para el cliente comodín `99999999` o sin modelo informado, el presupuesto de esos mapeos pasa a Process. `TS1O` se clasifica en OEM y `TS1P` en Process, en ventas y presupuesto, independientemente del modelo de negocio. |
| Resto de líneas sin regla | Se agrupan en Sin segmento y forman parte del total. |

El objetivo de captación del **cliente** `99999999` se reparte según sus propias líneas de presupuesto. Las ventas de clientes nuevos reales se clasifican por los productos vendidos y se suman una sola vez. La desviación es ventas menos presupuesto. El cumplimiento solo se calcula si el presupuesto es positivo y el total calcula su propio porcentaje sobre las sumas.

El parámetro `intermediateSubfamilyCode` acepta el código de una rama, como `PRES-GAU`, o el código de rama y grupo, como `PRES-GAU:SSG`. El valor compuesto exige la coincidencia de ambos niveles en `product_categories`. La selección de rama incluye sus grupos descendientes y se puede combinar con categorías finales. Este criterio se comparte entre el catálogo, las vistas de presupuestos y la facturación de Segmentos y potencial del CRM.

El filtro de segmento actúa dentro de la pestaña **Por segmentos**. Las métricas de esa pestaña comparan exclusivamente facturación de producto y presupuesto. Para el seguimiento de cartera, prepagos y cuentas, se usa el detalle habitual.

## 8. Origen de Datos (PostgreSQL / Supabase)
*   **Tablas de Balance**: `financial_balances` (Códigos 1... para Activo, 2... para Pasivo).
*   **Tablas de PyG**: `income_statements` (Códigos A1, A4, A6, etc.).
*   **Tablas de Presupuestos**: `sales_budgets` (Datos mensuales por cliente, vendedor y artículo).
*   **Tablas de Facturación**: `sales_documents` (cabeceras) y `sales_document_lines` (líneas con `type`, `line_amount`, `product_no`).
*   **Tabla de Pedidos**: `sales_orders` (Líneas de pedido con `outstanding_quantity`, `qty_shipped_not_invoiced`, `line_amount`, `quantity`).
*   **Directorio Comercial y Catálogo**: `customers`, `products`, `sales_reps`, `product_categories`.
