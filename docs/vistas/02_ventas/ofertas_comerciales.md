# 📑 Documentación de Vista: Ofertas Comerciales

> **Ubicación en la aplicación:** `/sales/quotes`  
> **Acceso en Menú:** Ventas (`Sidebar` → Ventas → *Ofertas*)  
> **Componente Frontend:** [`QuotesPage.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/sales/QuotesPage.tsx)  
> **Servicio Backend:** [`quotes.service.ts`](file:///c:/proyectos/webapp_dts/backend/src/modules/quotes/quotes.service.ts)  
> **Controlador Backend:** [`quotes.controller.ts`](file:///c:/proyectos/webapp_dts/backend/src/modules/quotes/quotes.controller.ts) (`GET /quotes`, `GET /quotes/:id`)<br>
> **Última actualización:** 1 de diciembre de 2026

---

## 1. Propósito y Utilidad de Negocio 🎯

**Migración del seguimiento de ofertas:** Ventas consulta el documento en `sales_quotes` y los campos comerciales en `crm_offer_followups`, relacionados por número de oferta. El listado, la ficha, los filtros, los KPI y el Excel usan la misma fase, probabilidad y fecha de cierre del CRM. Las ofertas sin ficha de seguimiento, incluidas las históricas que queden fuera de la activación, conservan sus datos de BC y aparecen con los campos de seguimiento vacíos. La ficha de Ventas es de consulta. La edición se realiza en CRM → Oportunidades o desde la pestaña Ofertas de un contacto con los permisos correspondientes.

El workflow publicado de n8n actualiza los datos del documento, incluidos el importe, el indicador **Cerrada** y **Pedido confirmado**. Los campos comerciales ya registrados en el CRM se conservan cuando se sincroniza un cambio del documento en Business Central. Véase la [nota técnica de la migración](../../actualizaciones/2026-12-01-seguimiento-ofertas-crm-y-n8n.md).

La vista de **Ofertas Comerciales** es el módulo central del pipeline de preventa y seguimiento de propuestas técnico-comerciales de dTS Instruments. Permite al equipo comercial, directores de área y administración:

* **Supervisión del Pipeline Vivo:** Analizar el volumen total de ofertas emitidas, importes cotizados y probabilidades de éxito en tiempo real.
* **Control de Cierre Previsto (*Deadlines*):** Detectar inmediatamente ofertas con fecha de cierre prevista vencida (*overdue*) o próximas a vencer mediante semáforos visuales inteligentes.
* **Valoración Ponderada (*Forecast*):** Estimar con precisión matemática los ingresos futuros ponderando el importe de cada oferta por su probabilidad asignada.
* **Tasa de Conversión (*Win Rate*):** Medir la efectividad comercial individual y global calculando el ratio de ofertas ganadas sobre el total de ofertas cerradas (ganadas + perdidas).
* **Consulta de la Fecha de Cierre:** Ver la fecha estimada registrada en el CRM desde el cajón lateral.

---

## 2. Indicadores Clave de Rendimiento (KPIs Superiores) 📊

En la parte superior de la vista se sitúan cinco tarjetas analíticas con fondo semitransparente (*glassmorphism*) y bordes de alta definición:

| Tarjeta KPI | Métrica Principal | Subtítulo / Detalle | Explicación y Fórmula |
| :--- | :--- | :--- | :--- |
| **Cartera de Ofertas** | `formatCurrency(totalAmount)` | `X ofertas emitidas` | Importe total acumulado y recuento de todas las ofertas emitidas según los filtros.<br>**Ventana Informativa (Info Popover):** Desglose completo de importes y recuentos por estado:<br>• *Ofertas Ganadas:* Total y monto ganado.<br>• *Ofertas Perdidas:* Total y monto desestimado.<br>• *Ofertas Abiertas / En Proceso:* Totaliza el monto vivo de ofertas en negociación/pendientes.<br>• *Total Cartera:* Sumatorio consolidado (`Ganadas + Perdidas + Abiertas`). |
| **Distribución de Ofertas (Donut Chart)** | Mini Gráfico Donut (`PieChart`) + Leyenda Holgada | `Ganadas`, `Perdidas`, `Abiertas` con importes y % | Sustituye al antiguo KPI plano de ofertas ganadas ocupando el mismo espacio modular. Integra un gráfico circular tipo anillo con recuento central dinámico e interactivo puramente reactivo al *hover*: por defecto muestra el total general (`N ofertas`); al pasar el cursor por cualquiera de los sectores o filas de la leyenda, el centro cambia de inmediato mostrando el recuento específico de esa categoría (`count`), su etiqueta (`ganadas`, `perdidas`, `abiertas`) y su color corporativo asociado. Al mismo tiempo, el sector mantiene su color 100% vibrante mientras los otros se atenúan a opacidad 0.25 y se proyecta una micro-línea conectora SVG animada hacia la fila de la leyenda. La interacción es limpia y libre de clics o anillos de foco (`outline-none`). |
| **Valor Ponderado (IA)** | `formatCurrency(totalWeightedValue)` | `Prob. media: avgProb% (N abiertas)` | Valor esperado (*Forecast*) exclusivamente de las **ofertas abiertas** (en proceso / vivas): $\sum_{\text{abiertas}} (\text{Importe}_i \times \text{Probabilidad}_i / 100)$. Las ofertas cerradas (ganadas o perdidas) se excluyen para no distorsionar la previsión comercial futura. |
| **Previsión Cierre 60 Días** | `formatCurrency(closingNext60Days.amount)` | `N ofertas vivas (Pond: X €)` | Volumen de ofertas vivas (en proceso) cuya fecha de cierre previsto se encuentra en los próximos 60 días naturales.<br>**Ventana Informativa (Info Popover):** Desglose temporal a corto plazo:<br>• *Próximos 30 días:* Subconjunto de ofertas con vencimiento inminente.<br>• *De 31 a 60 días:* Ofertas previstas para el mes siguiente.<br>• *Valor Ponderado 60D:* Importe ajustado por probabilidad de éxito en dicha ventana. |

---

## 3. Gráficos Analíticos Interactivos (Recharts) 📈

Mediante un botón de alternancia (`Ver Gráficos / Ocultar Gráficos`) con icono dinámico, los usuarios pueden desplegar un panel comparativo de alto impacto visual:

1. **Ofertas por Comercial y Tasa de Éxito:**
   * Gráfico compuesto (`ComposedChart`) con barras verticales por mes desglosadas por vendedor en K€ (`ACI`, `JKU`, `JMO`, `JPG`) y una línea superpuesta con la tasa de éxito media mensual.
2. **Motivos de Cierre: Ganadas vs Perdidas (Panel Lado a Lado):**
   * Panel analítico que sustituye al anterior gráfico de emitidas vs aprobadas, ocupando el mismo espacio modular pero dividido en dos subpaneles paralelos con gráficos de **barras horizontales**:
     * **Éxito (Ganadas):** Ranking clasificado con barras verde esmeralda (`#10B981`) que cuantifica los motivos de resolución favorable (`motivo_ganada`), número de ofertas y volumen total en miles de euros (K€).
     * **Descarte (Perdidas):** Ranking en rojo/rosa (`#F43F5E`) con las razones de desestimación (`motivo_perdida`), identificando con precisión causas de pérdida (precio, competencia, plazos, desestimación técnica, etc.).
   * **Interacción Avanzada en Hover (Sin Sombras Grises):**
     * Se elimina el cursor de fondo gris predeterminado de Recharts (`cursor={false}`).
     * Al pasar el ratón sobre cualquier barra, esta se eleva dinámicamente aumentando su tamaño (`+4px` de altura y `+4px` de anchura), incorporando un contorno luminoso del color de la barra (`strokeWidth={2}`) y una sutil sombra de relieve (`drop-shadow(0 2px 4px ...)`).
   * **Etiquetas del Eje Y en Doble Línea (`renderTwoLineYAxisTick`):**
     * Los motivos de longitud extensa se formatean de forma inteligente en **dos líneas** mediante etiquetas `<tspan>` SVG acotadas a `width={85}`, evitando cortes bruscos o solapamientos con el área gráfica.
   * **Normalización Automática de Motivos:**
     * El backend y la agregación analítica normalizan automáticamente cadenas no homogéneas (por ejemplo, expresiones como *"no se hace por falta de financiacion"* se convierten de forma transparente y unificada en **"Falta de financiación"**).
   * **Tooltips Enriquecidos:** Proporcionan al instante el nombre completo del motivo, el número de ofertas ganadas/perdidas y el volumen total valorado.
   * **Contadores Oficiales en Cabecera:** Tanto en la cabecera de la página como en los subgráficos, los contadores se expresan en nomenclatura de negocio estandarizada (ej. `364 ofertas` o `1 oferta`, sustituyendo a los antiguos `reg.`).

> **Nota Técnica de Segregación:** Los gráficos consultan una query independiente (`sales-quotes-charts`) que preserva la evolución global anual independientemente de que el usuario filtre la tabla inferior por estados específicos (`Ganada`, `Perdida`, etc.), evitando distorsiones en las curvas históricas.

---

## 4. Barra de Filtros Avanzados y Selector de Cierre Previsto 🔍

La botonera de filtros opera en tiempo real con debounce integrado y persistencia de foco (`keepPreviousData`):

* **Buscador Universal:** Filtra por número de oferta (`document_no`), nombre del cliente, código de cliente o notas internas.
* **Comercial:** Desplegable con todos los vendedores activos en el sistema.
* **Estado:** Fases del CRM desde Preliminar hasta Aceptada, más Ganada y Perdida.
* **Probabilidad de Éxito:** Valores de las fases del CRM (0, 5, 20, 35, 55, 75, 90 y 100 %).
* **Año:** Empieza en «Todos». Puedes acotar el listado y su exportación a un ejercicio desde 2025 hasta el año actual.
* **Selector Dinámico de Cierre Previsto:**
  * **Interruptor de Activación:** Permite activar o pausar el filtrado por cierre previsto sin alterar el resto de filtros.
  * **Modo Todos:** Todas las ofertas del año de cierre previsto.
  * **Modo Sin Fecha:** Ofertas abiertas que carecen de fecha de cierre comprometida.
  * **Modo Vencidas:** Ofertas vivas cuya fecha de cierre ya ha pasado respecto al día actual (alerta de seguimiento urgente).
  * **Selector Mensual Interactivo:** Botones de mes (`Ene` a `Dic`) con punto pulsante en el mes corriente y soporte para multiselección continua mediante `Ctrl + Clic` o `Shift + Clic`.

---

## 5. Estructura de la Tabla de Ofertas y Fila de Totales (*Sticky Footer*) 📋

La tabla cuenta con scroll infinito virtualizado (`IntersectionObserver`), ordenación por cabecera y cabeceras adhesivas (`sticky top-0 z-20`):

### 5.1 Columnas de la Tabla

| # | Columna | Clave | Alineación | Formato / Elemento Visual |
| :-: | :--- | :--- | :---: | :--- |
| **1** | **Nº Oferta** | `document_no` | Izquierda | Código tipográfico mono en azul dTS (`#003E51` / cian en dark mode). |
| **2** | **Fecha** | `document_date` | Izquierda | Fecha de emisión de la oferta (`dd/mm/aaaa`). |
| **3** | **Cliente** | `customer_no` | Izquierda | Nombre comercial principal con código de cliente en fuente reducida mono. |
| **4** | **Comercial** | `salesperson_code` | Izquierda | Nombre del comercial responsable o código de vendedor. |
| **5** | **Importe** | `amount` | Derecha | Moneda en fuente mono negrita (`#,##0.00 €`). |
| **6** | **Prob. Éxito** | `probabilidad_exito` | Derecha | Porcentaje mono (`X.X%`) o `---` si no está configurada. |
| **7** | **Cierre Previsto** | `cierreprev_date` | Centro | **Semáforo inteligente:**<br>• 🔴 *Vencida:* Pastilla roja con icono de advertencia y efecto pulsante.<br>• 🟠 *Próxima (< 15 días):* Pastilla ámbar con icono de reloj.<br>• ⚪ *Estándar:* Fecha normal con icono de calendario. |
| **8** | **Estado** | `estado_oferta` | Centro | Insignia redondeada con color de estado (Verde = Ganada, Rojo = Perdida, Azul/Cian = En Curso/Pendiente). |

### 5.2 Fila de Totales Adhesiva al Final de la Tabla (*Sticky Footer*)

En la parte inferior de la tabla se encuentra una fila fija de totales (`<tfoot className="bg-dts-primary text-white sticky bottom-0 z-20 shadow-lg">`) que permanece siempre visible durante el desplazamiento:

```tsx
<tfoot className="bg-dts-primary text-white sticky bottom-0 z-20 shadow-lg font-bold text-xs uppercase border-t-2 border-dts-secondary">
  <tr className="divide-x divide-white/10">
    <td className="px-4 py-3.5 tracking-wider" colSpan={4}>
      TOTALES — [totalCount] ofertas
    </td>
    <td className="px-4 py-3.5 text-right font-mono font-black text-xs text-white">
      [totalAmount €]
    </td>
    <td className="px-4 py-3.5 text-right font-mono text-xs text-dts-secondary">
      [averageProbability %]
    </td>
    <td className="px-4 py-3.5 text-center text-[10px] text-gray-200 font-mono">
      Pond: [totalWeightedValue €]
    </td>
    <td className="px-4 py-3.5 text-center text-[10px]">
      Éxito: [successRate %]
    </td>
  </tr>
</tfoot>
```

* **Distribución Exacta:**
  * **Columnas 1 a 4 (`colSpan={4}`):** Etiqueta `TOTALES` con el recuento oficial de ofertas que cumplen los filtros actuales.
  * **Columna 5 (Importe):** Suma total de importe cotizado de todas las ofertas filtradas.
  * **Columna 6 (Prob. Éxito):** Probabilidad media de éxito en color de acento cian dTS (`#00B0B9`).
  * **Columna 7 (Cierre Previsto):** Total del valor ponderado previsto (*Forecast*).
  * **Columna 8 (Estado):** Tasa de éxito porcentual global del conjunto filtrado.

---

## 6. Cajón Lateral de Detalle (*Drawer*) 🗂️

Al hacer clic en cualquier fila de la tabla se abre un panel lateral interactivo (`Drawer`) con la ficha integral de la oferta:

* **Cabecera y Metadatos:** Nº de documento, cliente, comercial, estado actual e importe total.
* **Fecha de Cierre:** Muestra el valor de seguimiento del CRM. Para actualizarlo, abre la oferta desde Oportunidades o desde su contacto en el CRM.
* **Líneas de la Oferta:** Listado detallado de productos cotizados con código de artículo, descripción, cantidad, precio unitario y total de línea.
* **Motivos de Resolución:** Visualización de motivo de ganada o motivo de pérdida y observaciones internas.

---

## 7. Exportación a Excel (`exportToXlsx`) 📥

El botón superior **Exportar** genera un archivo `.xlsx` estructurado (`ofertas_comerciales.xlsx`) con:
* Todas las ofertas que cumplen los criterios de filtrado actuales (sin restricción de página).
* Columnas completas: Nº Oferta, Fecha, Cód. Cliente, Nombre Cliente, Importe (€), Comercial, Estado, Cerrada, Probabilidad de Éxito, Cierre Previsto, Pedido Confirmado, Motivos de resolución y Observaciones.

---

## 8. Control de Acceso y Permisos de Rol (RBAC) 👥

* **Ruta de Acceso:** `/sales/quotes`
* **Módulo Registrado en Base de Datos:** `Ofertas Comerciales`
* **Roles Autorizados:**
  * `ADMIN`: Acceso total, visualización de todas las ofertas y edición de metadatos.
  * `DIRECCION`: Supervisión completa de cartera corporativa y forecast.
  * `VENTAS`: Gestión y seguimiento de ofertas asignadas al ámbito comercial.
  * `OPERACIONES`: Consulta de ofertas para planificación de demanda y aprovisionamiento.
