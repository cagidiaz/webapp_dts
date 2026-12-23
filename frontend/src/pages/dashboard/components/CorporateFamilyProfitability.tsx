import { ChartNoAxesCombined } from 'lucide-react';
import { formatCurrency, formatPercent } from '../../../api/formatters';
import { InfoPopover } from '../../../components/ui/InfoPopover';

export type CorporateFamilyMargin = {
  code: string;
  profit: number;
  marginPct: number | null;
};

const families = [
  { code: 'DTSTEMP', label: 'Temperatura' },
  { code: 'DTSPRES', label: 'Presión' },
  { code: 'DTSFLOW', label: 'Caudal' },
  { code: 'DTSOTROS', label: 'Resto de instrumentación' },
];

export function CorporateFamilyProfitability({ margins }: { margins: CorporateFamilyMargin[] }) {
  const values = new Map(margins.map(margin => [margin.code, margin]));
  const profits = families.map(family => values.get(family.code)?.profit ?? 0);
  const min = Math.min(0, ...profits);
  const max = Math.max(0, ...profits);
  const range = max - min || 1;
  const zero = -min / range * 100;

  return (
    <section aria-labelledby="corporate-family-title" className="rounded-2xl border border-slate-400/65 bg-[#f5f9fe]/50 p-4 shadow-sm backdrop-blur-[6px] dark:border-white/30 dark:bg-[#20384b]/55">
      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded-xl bg-dts-secondary/10 p-2 text-dts-secondary">
          <ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="corporate-family-title" className="text-sm font-bold text-dts-primary dark:text-white">Rentabilidad por familia</h2>
          <p className="text-xs text-gray-600 dark:text-gray-300">Margen bruto de productos · Acumulado del ejercicio · Provisional</p>
        </div>
        <InfoPopover
          title="Rentabilidad por familia"
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:text-dts-secondary! focus-visible:text-dts-secondary! focus-visible:ring-2 focus-visible:ring-dts-secondary"
          description="Compara las cuatro familias de producto de primer nivel que usa PULSE. La longitud de la barra representa el margen en euros. A su lado se muestra el porcentaje sobre las ventas netas de cada familia. Las pérdidas aparecen a la izquierda del cero. Los datos se calculan con el mismo alcance y periodo que la tarjeta Margen de productos."
          formulas={[
            'Margen en euros = suma de ventas netas − suma del coste real',
            'Margen porcentual = margen en euros ÷ ventas netas de la familia × 100',
          ]}
          source="Business Central · Movimientos de valor de productos. PULSE · Clasificación de familias"
        />
      </div>
      <ul className="mt-4 divide-y divide-slate-300/60 dark:divide-white/15">
        {families.map(family => {
          const margin = values.get(family.code);
          const profit = margin?.profit ?? 0;
          const negative = profit < 0;
          const barStart = (Math.min(0, profit) - min) / range * 100;
          const barWidth = Math.abs(profit) / range * 100;
          return (
            <li key={family.code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[minmax(9rem,12rem)_minmax(0,1fr)_auto]">
              <span className="text-[13px]/5 font-medium text-dts-primary dark:text-white">{family.label}</span>
              <span aria-hidden="true" className="relative order-last col-span-2 h-2 rounded-full bg-slate-300/50 sm:order-none sm:col-span-1 dark:bg-white/10">
                {min < 0 && max > 0 && (
                  <span className="absolute inset-y-0 z-10 w-px bg-slate-500 dark:bg-white/60" style={{ left: `${zero}%` }} />
                )}
                <span
                  className={`absolute inset-y-0 rounded-full ${negative ? 'bg-rose-600 dark:bg-rose-400' : 'bg-dts-secondary'}`}
                  style={{ left: `${barStart}%`, width: `${barWidth}%` }}
                />
              </span>
              <span className="grid grid-cols-[minmax(5.5rem,auto)_3.75rem] items-baseline gap-2 text-right text-[13px]/5 font-semibold whitespace-nowrap tabular-nums text-dts-primary dark:text-white">
                <span aria-label={margin ? `Margen ${formatCurrency(margin.profit)}` : 'Sin datos de margen'}>{margin ? formatCurrency(margin.profit) : '—'}</span>
                <span className={negative ? 'text-rose-700 dark:text-rose-300' : 'text-gray-600 dark:text-gray-300'}
                  aria-label={margin?.marginPct == null ? 'Porcentaje no disponible' : `Margen porcentual ${formatPercent(margin.marginPct / 100)}`}>
                  {margin?.marginPct == null ? '—' : formatPercent(margin.marginPct / 100)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
