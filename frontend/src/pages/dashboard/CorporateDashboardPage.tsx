import { ExecutiveDailyAgenda } from './components/ExecutiveDailyAgenda';
import { useEffect, useId, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ChartNoAxesCombined, ClipboardCheck, Euro, FileText, Flag, Gauge, Package, Percent, Target, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import apiClient from '../../api/apiClient';
import { formatCurrency, formatPercent, signedCurrency } from './corporateFormatters';
import { InfoPopover } from '../../components/ui/InfoPopover';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';
import {
  CorporateFamilyProfitability, type CorporateFamilyMargin, type CorporateSubfamilyMargin,
} from './components/CorporateFamilyProfitability';
import { CorporateGrowthMarginMatrix } from './components/CorporateGrowthMarginMatrix';

import './corporate-glass.css';

type CorporateSummary = {
  year: number;
  netRevenue: number;
  budgetToDate: number;
  budgetRevenue: number;
  budgetVariance: number;
  budgetCoverage: { amount: number | null; ratio: number | null };
  annualBudgetProgress: { target: number; achievedRatio: number | null; remaining: number | null };
  portfolioToShip: number;
  shippedNotInvoiced: number;
  monthlyRevenue: { current: number | null; previous: number | null; budget: number | null };
  weightedOffers: { offers: number; totalAmount: number; weightedAmount: number };
  offerConversion: { won: number; lost: number; rate: number | null };
  customerConcentration: { topFiveShare: number | null; topFiveAmount: number; customersWithPositiveRevenue: number };
  overduePortfolio: {
    orders: number;
    lines: number;
    amount: number;
    linesWithoutValidDate: number;
    linesWithoutAmount: number;
  };
  portfolioCoverage: {
    amount: number;
    averageMonthlyNetRevenue: number | null;
    months: number | null;
  };
};

type CorporateProductMargin = {
  profit: number | null;
  marginPct: number | null;
  sales: number | null;
  cost: number | null;
  families: CorporateFamilyMargin[];
  subfamilies: CorporateSubfamilyMargin[];
};

const count = new Intl.NumberFormat('es-ES');
const months = new Intl.NumberFormat('es-ES', { style: 'unit', unit: 'month', unitDisplay: 'long', maximumFractionDigits: 2 });

type CardProps = {
  title: string;
  icon: LucideIcon;
  value: ReactNode;
  help: { description: string; formulas: string[]; source: string };
  details: { label: string; value: ReactNode }[];
};

function CoverageMonths({ value }: { value: number | null }) {
  if (value === null) return <>Sin base de cálculo</>;
  const color = value < 2
    ? 'text-red-700 dark:text-red-400'
    : value <= 3
      ? 'text-yellow-700 dark:text-yellow-300'
      : 'text-green-700 dark:text-green-400';
  return <span className={color}>{months.format(value)}</span>;
}

function BudgetCoverageValue({ ratio }: { ratio: number }) {
  const color = ratio < 0.4
    ? 'text-red-700 dark:text-red-400'
    : ratio <= 0.6
      ? 'text-green-700 dark:text-green-400'
      : 'text-blue-700 dark:text-blue-300';
  return <span className={color}>{formatPercent(ratio)}</span>;
}

function InvalidShipmentDateCount({ lines }: { lines: number }) {
  const tooltipId = useId();
  return (
    <span
      tabIndex={0}
      aria-describedby={tooltipId}
      className="group relative ml-1 inline-block cursor-help rounded-sm text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-rose-300"
    >
      ({count.format(lines)})
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute right-0 bottom-full z-10 mb-1 w-max max-w-48 rounded-lg bg-slate-900 px-2.5 py-1.5 text-left text-xs/4 font-medium whitespace-normal text-white opacity-0 shadow-md group-hover:opacity-100 group-focus:opacity-100"
      >
        Fecha inválida. Estas líneas se cuentan aparte de las vencidas.
      </span>
    </span>
  );
}

function SummaryCard({ title, icon: Icon, value, details, help }: CardProps) {
  return (
    <section className="min-w-0 rounded-2xl border corporate-glass p-4 shadow-sm dark:backdrop-blur-[6px] dark:border-white/30 dark:bg-[#20384b]/55">
      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded-xl bg-dts-secondary/10 p-2 text-dts-secondary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[13px]/5 font-semibold text-dts-primary dark:text-gray-100" title={title}>
          {title}
        </h2>
        <InfoPopover
          title={title}
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:text-dts-secondary! focus-visible:text-dts-secondary! focus-visible:ring-2 focus-visible:ring-dts-secondary"
          {...help}
        />
      </div>
      <p className="mt-2.5 break-words text-[23px]/7 font-bold tabular-nums text-dts-primary dark:text-white">{value}</p>
      <dl className="mt-3 space-y-2 border-t border-gray-100 pt-2.5 text-[13px]/5 dark:border-white/10">
        {details.map(detail => (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1" key={detail.label}>
            <dt className="text-gray-600 dark:text-gray-300">{detail.label}</dt>
            <dd className="font-semibold tabular-nums text-dts-primary dark:text-white">{detail.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CorporateDashboardPage() {
  const profile = useAuthStore(state => state.profile);
  const setPageInfo = useUIStore(state => state.setPageInfo);
  const summary = useQuery({
    queryKey: ['corporate-summary', profile?.id, profile?.roleId],
    queryFn: async () => (await apiClient.get<CorporateSummary>('/sales/corporate-summary')).data,
    retry: false,
    refetchInterval: 60_000,
  });
  const productMargin = useQuery({
    queryKey: ['corporate-product-margin', profile?.id, profile?.roleId],
    queryFn: async () => (await apiClient.get<CorporateProductMargin | null>('/sales/corporate-product-margin')).data,
    enabled: summary.isSuccess,
    retry: false,
    staleTime: 5 * 60_000,
  });

  const year = summary.data?.year ?? new Date().getFullYear();

  useEffect(() => {
    setPageInfo({
      title: 'Panel Corporativo',
      subtitle: `Ejercicio ${year}`,
      icon: <ChartNoAxesCombined size={20} />,
    });
    return () => setPageInfo({ title: '', subtitle: '', icon: null });
  }, [setPageInfo, year]);

  const status = (summary.error as { response?: { status?: number } } | null)?.response?.status;
  const data = summary.isError ? undefined : summary.data;
  const hasBudget = !!data && data.budgetToDate > 0;
  const annualProgress = data?.annualBudgetProgress;
  const margin = productMargin.isError ? null : productMargin.data;
  const overdue = data?.overduePortfolio;
  const coverage = data?.portfolioCoverage;
  const budgetCoverage = data?.budgetCoverage;
  const weightedOffers = data?.weightedOffers;
  const conversion = data?.offerConversion;
  const concentration = data?.customerConcentration;
  const monthlyRevenue = data?.monthlyRevenue;
  return (
    <div className="corporate-dashboard mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      {summary.isPending && <p role="status" className="text-sm text-gray-600 dark:text-gray-300">Cargando indicadores…</p>}
      {summary.isError && (
        <div role="alert" className="rounded-2xl border border-gray-200 p-4 text-sm dark:border-white/10">
          {status === 403 ? 'Tu perfil no tiene acceso al Panel Corporativo.' : 'No se pudieron cargar los indicadores.'}
          {status !== 403 && (
            <button type="button" className="ml-3 font-semibold text-dts-secondary underline" onClick={() => void summary.refetch()}>
              Reintentar
            </button>
          )}
        </div>
      )}
      {data && (
          <div className="grid auto-rows-fr items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard title="Facturación ítems YTD" icon={Euro} value={formatCurrency(data.budgetRevenue)} help={{
              description: 'Acumulado del 1 de enero a hoy (YTD), sin IVA. La cifra principal se usa para comparar las ventas de artículos con el presupuesto comercial.',
              formulas: [
                'Ítems = artículos facturados − artículos abonados',
                'Si el saldo de artículos no es positivo, se usa la facturación neta menos las cuentas contables, sin descontar las cuentas 438.',
                'Facturación + cuentas = facturas ordinarias + facturas de anticipo − abonos y devoluciones',
              ],
              source: 'Business Central · Facturas y abonos registrados',
            }} details={[
              { label: 'Facturación + cuentas', value: formatCurrency(data.netRevenue) },
            ]} />
            {monthlyRevenue && (
              <SummaryCard title="Facturación mes MTD" icon={TrendingUp}
                value={monthlyRevenue.current === null ? 'Sin datos' : formatCurrency(monthlyRevenue.current)}
                help={{
                  description: 'MTD indica la facturación desde el primer día del mes hasta hoy, en hora peninsular, según la fecha de registro. Compara con el mismo periodo del año anterior y usa el último día de ese mes si el día de corte no existe.',
                  formulas: [
                    'Facturación neta del mes = facturas sin IVA − abonos sin IVA',
                    'Presupuesto del mes = suma de los objetivos comerciales del mes completo, sin prorratear.',
                  ],
                  source: 'Business Central · Facturas y abonos registrados. PULSE · Presupuesto comercial',
                }}
                details={[
                  { label: 'Presupuesto mes', value: monthlyRevenue.budget == null ? '—' : formatCurrency(monthlyRevenue.budget) },
                  { label: 'Año anterior', value: monthlyRevenue.previous === null ? '—' : formatCurrency(monthlyRevenue.previous) },
                ]} />
            )}
            <SummaryCard title="Presupuesto acumulado" icon={Target}
              value={hasBudget ? formatCurrency(data.budgetToDate) : 'Sin objetivo cargado'}
              help={{
                description: 'Compara las ventas sin cuentas contables con el presupuesto comercial cargado para el periodo.',
                formulas: [
                  'Presupuesto acumulado = suma de los objetivos mensuales del periodo',
                  'Cumplimiento = ventas sin cuentas contables ÷ presupuesto acumulado × 100',
                  'Desviación = ventas sin cuentas contables − presupuesto acumulado',
                ],
                source: 'PULSE · Presupuestos comerciales y documentos de venta de Business Central',
              }}
              details={hasBudget ? [
                { label: 'Cumplimiento', value: formatPercent(data.budgetRevenue / data.budgetToDate) },
                { label: 'Desviación', value: signedCurrency.format(data.budgetVariance) },
              ] : []} />
            {annualProgress && (
              <SummaryCard title="Avance anual" icon={Flag}
                value={annualProgress.achievedRatio === null ? 'Sin objetivo cargado' : formatPercent(annualProgress.achievedRatio)}
                help={{
                  description: 'Mide qué parte del objetivo comercial de todo el ejercicio ya se ha alcanzado. Usa las mismas ventas acumuladas sin cuentas contables que Presupuesto acumulado. El porcentaje puede superar el 100 % cuando se rebasa el objetivo.',
                  formulas: [
                    'Objetivo anual = suma de los presupuestos comerciales de todo el ejercicio',
                    'Avance anual = ventas acumuladas sin cuentas contables ÷ objetivo anual × 100',
                    'Importe pendiente = objetivo anual − ventas acumuladas, con un mínimo de 0 €',
                  ],
                  source: 'PULSE · Presupuesto comercial del ejercicio y documentos de venta de Business Central',
                }}
                details={[
                  { label: 'Objetivo del ejercicio', value: annualProgress.target > 0 ? formatCurrency(annualProgress.target) : '—' },
                  { label: 'Importe pendiente', value: annualProgress.remaining === null ? '—' : formatCurrency(annualProgress.remaining) },
                ]} />
            )}
            <SummaryCard title="Cartera actual" icon={Package}
              value={formatCurrency(data.portfolioToShip + data.shippedNotInvoiced)}
              help={{
                description: 'Mide el valor pendiente de facturar de las líneas activas de pedidos, después de compensar los anticipos pendientes.',
                formulas: [
                  'Precio efectivo de línea = importe neto de línea ÷ cantidad',
                  'Pendiente de envío = suma de cantidades pendientes × precio efectivo − anticipos asignados',
                  'Enviado sin facturar = suma de cantidades enviadas sin facturar × precio efectivo − anticipos asignados',
                  'Cartera actual = pendiente de envío + enviado sin facturar',
                ],
                source: 'Business Central · Pedidos de venta y anticipos registrados',
              }}
              details={[
                { label: 'Pendiente de envío', value: formatCurrency(data.portfolioToShip) },
                { label: 'Enviado sin facturar', value: formatCurrency(data.shippedNotInvoiced) },
              ]} />
            <SummaryCard title="Margen de productos" icon={Percent}
              value={productMargin.isPending ? 'Calculando…' : productMargin.isError ? 'No disponible'
                : margin?.marginPct == null ? 'Sin datos' : formatPercent(margin.marginPct / 100)}
              help={{
                description: 'Mide la rentabilidad acumulada de las líneas de producto con venta y coste disponibles. Incluye los abonos y el coste de las líneas con cantidad distinta de cero y venta a cero. Excluye anticipos y líneas de cuentas contables. Es provisional hasta validar los ajustes de coste de Business Central.',
                formulas: [
                  'Margen en euros = ventas netas de producto − coste real de producto',
                  'Margen porcentual = margen en euros ÷ ventas netas de producto × 100',
                ],
                source: 'Business Central · Movimientos de valor enlazados con facturas y abonos de productos',
              }}
              details={[
                { label: 'Margen en euros', value: margin?.profit == null ? '—' : formatCurrency(margin.profit) },
                { label: 'Estado', value: margin?.profit == null ? '—' : 'Provisional' },
              ]} />
            {margin?.families && (
              <CorporateFamilyProfitability margins={margin.families} subfamilies={margin.subfamilies ?? []} year={data.year} />
            )}
            {margin?.families && (
              <CorporateGrowthMarginMatrix margins={margin.families} averageMarginPct={margin.marginPct} />
            )}
            {overdue && (
              <SummaryCard title="Cartera vencida" icon={CalendarClock}
                value={`${count.format(overdue.orders)} ${overdue.orders === 1 ? 'pedido' : 'pedidos'}`}
                help={{
                  description: 'Cuenta los pedidos activos con líneas de producto pendientes de enviar cuya fecha de envío en Business Central es anterior a hoy, en hora peninsular. El número rojo entre paréntesis indica líneas sin fecha o con fecha anterior al año 2000. Esas líneas quedan fuera del recuento de vencidas. Las entregas en plazo se medirán con la fecha comprometida y la expedición real.',
                  formulas: [
                    'Pedidos vencidos = pedidos distintos con al menos una línea pendiente y vencida',
                    'Importe vencido = suma de importe neto de línea × cantidad pendiente de enviar ÷ cantidad total',
                    'El importe se calcula antes de compensar anticipos y solo suma líneas valorables.',
                  ],
                  source: 'Business Central · Líneas activas de pedidos de venta',
                }}
                details={[
                  { label: 'Importe vencido', value: formatCurrency(overdue.amount) },
                  {
                    label: 'Líneas vencidas',
                    value: <>{count.format(overdue.lines)}<InvalidShipmentDateCount lines={overdue.linesWithoutValidDate} /></>,
                  },
                  ...(overdue.linesWithoutAmount > 0
                    ? [{ label: 'Líneas vencidas sin importe calculable', value: count.format(overdue.linesWithoutAmount) }]
                    : []),
                ]} />
            )}
            {coverage && (
              <SummaryCard title="Cobertura de backlog" icon={Gauge}
                value={<CoverageMonths value={coverage.months} />}
                help={{
                  description: 'El backlog es la cartera pendiente de facturar tras compensar anticipos. La cobertura indica a cuántos meses de facturación equivale. Usa los últimos tres meses naturales completos en hora peninsular y sus documentos registrados por fecha contable. Es una referencia de volumen. Las fechas reales de facturación dependen de cada pedido.',
                  formulas: [
                    'Media mensual = (facturas sin IVA − abonos sin IVA de los tres meses completos) ÷ 3',
                    'Cobertura en meses = cartera actual ÷ facturación neta mensual media',
                    'La cobertura requiere registros de los tres meses y una media positiva.',
                    'Rojo por debajo de 2 meses, amarillo de 2 a 3 meses inclusive y verde por encima de 3 meses.',
                  ],
                  source: 'Business Central · Pedidos activos, facturas, anticipos y abonos registrados',
                }}
                details={[
                  { label: 'Cartera actual', value: formatCurrency(coverage.amount) },
                  { label: 'Facturación media mensual', value: coverage.averageMonthlyNetRevenue === null
                    ? 'Sin datos de los tres meses' : formatCurrency(coverage.averageMonthlyNetRevenue) },
                ]} />
            )}
            {budgetCoverage && annualProgress && (
              <SummaryCard title="Cobertura presupuesto" icon={ClipboardCheck}
                value={budgetCoverage.ratio === null
                  ? annualProgress.target > 0 ? 'Sin valoración' : 'Sin objetivo cargado'
                  : <BudgetCoverageValue ratio={budgetCoverage.ratio} />}
                help={{
                  description: 'Estima qué parte del presupuesto anual cubren los artículos aún pendientes de envío. Se usan los pedidos activos y la fecha prevista de envío como aproximación a los pedidos firmes y su entrega. Se incluyen los vencidos del ejercicio.',
                  formulas: [
                    'Importe pendiente = importe neto de línea × cantidad pendiente de envío ÷ cantidad total',
                    'Cobertura = suma de importes pendientes con envío este ejercicio ÷ presupuesto comercial anual × 100',
                    'Se excluyen ofertas, cuentas contables, artículos enviados y líneas sin fecha o de otros ejercicios. No se descuentan anticipos ni se suma lo ya facturado.',
                    'Rojo por debajo del 40 %, verde del 40 al 60 % inclusive y azul por encima del 60 %.',
                    'Sin valoración indica que falta el importe o una cantidad válida en alguna línea incluida.',
                  ],
                  source: 'Business Central · Pedidos de venta activos. PULSE · Presupuesto comercial anual',
                }}
                details={[
                  { label: 'Cartera estimada', value: budgetCoverage.amount === null ? '—' : formatCurrency(budgetCoverage.amount) },
                  { label: 'Presupuesto anual', value: annualProgress.target > 0 ? formatCurrency(annualProgress.target) : '—' },
                ]} />
            )}
            {weightedOffers && (
              <SummaryCard title="Ofertas ponderadas" icon={FileText}
                value={formatCurrency(weightedOffers.weightedAmount)}
                help={{
                  description: 'Estima el valor comercial de las ofertas abiertas con fecha de cierre desde hoy hasta dentro de 90 días, en hora peninsular. Incluye ofertas preliminares, presentadas, enviadas, en evaluación, en negociación o en aprobación, con importe positivo y probabilidad entre el 0 % y el 100 %, excluidos ambos extremos. Quedan fuera las ofertas cerradas, confirmadas o con una factura que indica la oferta de origen. Se muestra por separado de la cartera de pedidos confirmados.',
                  formulas: [
                    'Importe ponderado = suma de (importe de oferta × probabilidad de éxito ÷ 100)',
                    'Importe total = suma de los importes de las ofertas incluidas, sin ponderar',
                  ],
                  source: 'PULSE CRM · Seguimiento de ofertas y documentos de Business Central',
                }}
                details={[
                  { label: 'Ofertas abiertas a 90 días', value: count.format(weightedOffers.offers) },
                  { label: 'Importe total', value: formatCurrency(weightedOffers.totalAmount) },
                ]} />
            )}
            {conversion && (
              <SummaryCard title="Conversión de ofertas" icon={Target}
                value={conversion.rate === null ? 'Sin ofertas resueltas' : formatPercent(conversion.rate)}
                help={{
                  description: 'Mide qué proporción de las ofertas resueltas se ha ganado. Toma las ofertas emitidas desde el inicio del ejercicio hasta hoy, en hora peninsular, y usa su estado actual en el CRM. Quedan fuera las ofertas abiertas, las aceptadas sin marcar como ganadas y las que no tienen estado.',
                  formulas: [
                    'Ofertas resueltas = ofertas ganadas + ofertas perdidas',
                    'Conversión = ofertas ganadas ÷ ofertas resueltas × 100',
                  ],
                  source: 'Business Central · Fecha de oferta. PULSE CRM · Estado actual del seguimiento',
                }}
                details={[
                  { label: 'Ofertas ganadas', value: count.format(conversion.won) },
                  { label: 'Ofertas perdidas', value: count.format(conversion.lost) },
                ]} />
            )}
            {concentration && (
              <SummaryCard title="Concentración de clientes" icon={Users}
                value={concentration.topFiveShare === null ? 'Sin base de cálculo' : formatPercent(concentration.topFiveShare)}
                help={{
                  description: 'Mide qué parte de la facturación neta del ejercicio corresponde a los cinco clientes que más facturan. Primero se descuentan los abonos de cada cliente. Solo entran en la clasificación y en el recuento los clientes identificados con saldo neto positivo.',
                  formulas: [
                    'Facturación neta por cliente = facturas sin IVA − abonos sin IVA',
                    'Importe de los cinco principales = suma de los cinco mayores importes netos positivos',
                    'Concentración = importe de los cinco principales ÷ facturación neta total de la empresa × 100',
                    'El porcentaje requiere una facturación neta total positiva.',
                  ],
                  source: 'Business Central · Facturas y abonos registrados del ejercicio hasta hoy',
                }}
                details={[
                  { label: 'Importe de los 5 principales', value: formatCurrency(concentration.topFiveAmount) },
                  { label: 'Clientes con facturación positiva', value: count.format(concentration.customersWithPositiveRevenue) },
                ]} />
            )}
          </div>
      )}
      {data && <ExecutiveDailyAgenda />}
    </div>
  );
}
