import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChartNoAxesCombined, Euro, Package, Target, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import apiClient from '../../api/apiClient';
import { formatCurrency } from '../../api/formatters';
import { InfoPopover } from '../../components/ui/InfoPopover';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';

type CorporateSummary = {
  year: number;
  netRevenue: number;
  budgetToDate: number;
  budgetRevenue: number;
  budgetVariance: number;
  portfolioToShip: number;
  shippedNotInvoiced: number;
};

const percent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1 });
const signedCurrency = new Intl.NumberFormat('es-ES', {
  style: 'currency', currency: 'EUR', signDisplay: 'exceptZero',
});

type CardProps = {
  title: string;
  icon: LucideIcon;
  value: string;
  help: { description: string; formulas: string[]; source: string };
  details: { label: string; value: string }[];
};

function SummaryCard({ title, icon: Icon, value, details, help }: CardProps) {
  return (
    <section className="min-w-0 rounded-2xl border border-gray-100 bg-[#f5f9fe]/75 p-5 shadow-sm backdrop-blur-[6px] dark:border-white/10 dark:bg-[#20384b]/80">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-dts-secondary/10 p-2.5 text-dts-secondary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="text-sm font-semibold text-dts-primary dark:text-gray-100">{title}</h2>
        <InfoPopover
          title={title}
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-dts-secondary/15 hover:text-dts-secondary! focus-visible:bg-dts-secondary/15 focus-visible:text-dts-secondary! focus-visible:ring-2 focus-visible:ring-dts-secondary"
          {...help}
        />
      </div>
      <p className="mt-4 break-words text-2xl font-bold tabular-nums text-dts-primary dark:text-white">{value}</p>
      <dl className="mt-4 space-y-3 border-t border-gray-100 pt-4 text-sm dark:border-white/10">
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

  useEffect(() => {
    setPageInfo({
      title: 'Panel Corporativo',
      subtitle: 'Dirección General',
      icon: <ChartNoAxesCombined size={20} />,
    });
    return () => setPageInfo({ title: '', subtitle: '', icon: null });
  }, [setPageInfo]);

  const status = (summary.error as { response?: { status?: number } } | null)?.response?.status;
  const data = summary.isError ? undefined : summary.data;
  const hasBudget = !!data && data.budgetToDate > 0;
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        {data && (
          <div>
            <h1 className="text-xl font-bold text-dts-primary dark:text-white">Resumen ejecutivo</h1>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Ejercicio {data.year} · Acumulado a fecha de hoy</p>
          </div>
        )}
        <Link to="/dashboard" className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-dts-primary hover:bg-gray-50 dark:border-white/15 dark:text-white dark:hover:bg-white/10">
          Panel Financiero
        </Link>
      </header>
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
          <div className="grid gap-4 md:grid-cols-3">
            <SummaryCard title="Facturación neta" icon={Euro} value={formatCurrency(data.netRevenue)} help={{
              description: 'Mide la facturación registrada desde el inicio del ejercicio. Incluye cuentas contables y facturas de anticipo, sin IVA.',
              formulas: ['Facturación neta = facturas ordinarias + facturas de anticipo − abonos y devoluciones'],
              source: 'Business Central · Facturas y abonos registrados',
            }} details={[
              { label: 'Ventas para comparar con presupuesto', value: formatCurrency(data.budgetRevenue) },
            ]} />
            <SummaryCard title="Presupuesto comercial acumulado" icon={Target}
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
                { label: 'Cumplimiento', value: percent.format(data.budgetRevenue / data.budgetToDate) },
                { label: 'Desviación', value: signedCurrency.format(data.budgetVariance) },
              ] : []} />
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
          </div>
      )}
    </div>
  );
}
