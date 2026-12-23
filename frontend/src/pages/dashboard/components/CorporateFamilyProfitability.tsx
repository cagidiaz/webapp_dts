import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { ChartNoAxesCombined, X } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency, formatPercent } from '../corporateFormatters';
import { InfoPopover } from '../../../components/ui/InfoPopover';

type MarginTotals = {
  sales: number;
  cost: number;
  profit: number;
  marginPct: number | null;
};

export type CorporateFamilyMargin = MarginTotals & { code: string; growthPct: number | null };
export type CorporateSubfamilyMargin = MarginTotals & { familyCode: string; code: string; name: string };

export const corporateProductFamilies = [
  { code: 'DTSTEMP', label: 'Temperatura' },
  { code: 'DTSPRES', label: 'Presión' },
  { code: 'DTSFLOW', label: 'Caudal' },
  { code: 'DTSOTROS', label: 'Resto de instrumentación' },
];

function MarginCells({ totals }: { totals: MarginTotals }) {
  const amountClass = 'whitespace-nowrap px-3 py-2 text-right tabular-nums';
  return (
    <>
      <td className={amountClass}>{formatCurrency(totals.sales)}</td>
      <td className={amountClass}>{formatCurrency(totals.cost)}</td>
      <td className={`${amountClass} ${totals.profit < 0 ? 'text-rose-700 dark:text-rose-300' : ''}`}>
        {formatCurrency(totals.profit)}
      </td>
      <td className={amountClass}>{totals.marginPct === null ? '—' : formatPercent(totals.marginPct / 100)}</td>
    </>
  );
}

export function CorporateFamilyProfitability({ total, margins, subfamilies, year }: {
  total: { profit: number | null; marginPct: number | null };
  margins: CorporateFamilyMargin[];
  subfamilies: CorporateSubfamilyMargin[];
  year: number;
}) {
  const [detailOpen, setDetailOpen] = useState(false);
  const values = new Map(margins.map(margin => [margin.code, margin]));
  const profits = corporateProductFamilies.map(family => values.get(family.code)?.profit ?? 0);
  const min = Math.min(0, ...profits);
  const max = Math.max(0, ...profits);
  const range = max - min || 1;
  const zero = -min / range * 100;

  return (
    <section aria-labelledby="corporate-family-title" className="relative min-w-0 rounded-2xl border corporate-glass p-4 shadow-sm dark:backdrop-blur-[6px] sm:col-span-2 dark:border-white/30 dark:bg-[#20384b]/55">
      <button
        type="button"
        aria-label="Ver rentabilidad por subfamilia"
        aria-haspopup="dialog"
        aria-expanded={detailOpen}
        onClick={() => setDetailOpen(true)}
        className="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-dts-secondary focus-visible:outline-offset-2"
      />
      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded-xl bg-dts-secondary/10 p-2 text-dts-secondary">
          <ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="corporate-family-title" className="text-sm font-bold text-dts-primary dark:text-white">Rentabilidad por familia</h2>
          <p className="text-xs text-gray-600 dark:text-gray-300">Margen acumulado · Provisional <span className="text-dts-primary underline dark:text-white">· Ver subfamilias</span></p>
        </div>
        <InfoPopover
          title="Rentabilidad por familia"
          className="relative z-20 ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:text-dts-secondary! focus-visible:text-dts-secondary! focus-visible:ring-2 focus-visible:ring-dts-secondary"
          description="Compara las cuatro familias de producto de primer nivel que usa PULSE. La longitud de la barra representa el margen en euros. A su lado se muestra el porcentaje sobre las ventas netas de cada familia. Las pérdidas aparecen a la izquierda del cero. El total recoge el margen de todos los artículos del ejercicio hasta hoy. Incluye abonos y costes de artículos con venta a cero. Excluye anticipos y cuentas contables. Es provisional hasta validar los ajustes de coste."
          formulas={[
            'Margen en euros = suma de ventas netas − suma del coste real',
            'Margen porcentual = margen en euros ÷ ventas netas de la familia × 100',
            'Porcentaje total = margen total de productos ÷ ventas netas totales de productos × 100',
          ]}
          source="Business Central · Movimientos de valor de productos. PULSE · Clasificación de familias"
        />
      </div>
      <ul className="mt-1 divide-y divide-slate-300/60 dark:divide-white/15">
        {corporateProductFamilies.map(family => {
          const margin = values.get(family.code);
          const profit = margin?.profit ?? 0;
          const negative = profit < 0;
          const barStart = (Math.min(0, profit) - min) / range * 100;
          const barWidth = Math.abs(profit) / range * 100;
          return (
            <li key={family.code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-px sm:grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)_auto]">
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
      <div className="flex items-baseline justify-between gap-3 border-t border-slate-400/70 pt-1 text-[13px]/5 font-bold text-dts-primary dark:border-white/30 dark:text-white">
        <span>Total</span>
        <span className="grid grid-cols-[minmax(5.5rem,auto)_3.75rem] gap-2 text-right whitespace-nowrap tabular-nums">
          <span>{total.profit == null ? '—' : formatCurrency(total.profit)}</span>
          <span>{total.marginPct == null ? '—' : formatPercent(total.marginPct / 100)}</span>
        </span>
      </div>
      <Dialog open={detailOpen} onClose={setDetailOpen} className="relative z-50">
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="flex max-h-[85dvh] w-full max-w-5xl flex-col rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/15 dark:bg-surface-card-dark">
            <header className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4 dark:border-white/15">
              <div>
                <DialogTitle className="font-bold text-dts-primary dark:text-white">Rentabilidad por subfamilia</DialogTitle>
                <p className="text-sm text-gray-600 dark:text-gray-300">Ejercicio {year} · Acumulado a fecha de hoy · Provisional</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle de subfamilias"
                className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-dts-secondary dark:text-gray-200 dark:hover:bg-white/10"
                onClick={() => setDetailOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 space-y-5 overflow-y-auto p-5">
              {corporateProductFamilies.map(family => {
                const total = values.get(family.code);
                const rows = subfamilies.filter(subfamily => subfamily.familyCode === family.code);
                return (
                  <section key={family.code}>
                    <h3 className="mb-2 text-sm font-bold text-dts-primary dark:text-white">{family.label}</h3>
                    {rows.length === 0 ? (
                      <p className="text-sm text-gray-600 dark:text-gray-300">Sin datos de margen para el periodo.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/15">
                        <table aria-label={`Totales por subfamilia de ${family.label}`} className="w-full text-[13px] text-gray-800 dark:text-gray-100">
                          <thead className="bg-gray-50 dark:bg-white/5">
                            <tr>
                              <th scope="col" className="px-3 py-2 text-left">Subfamilia</th>
                              {['Ventas netas', 'Coste real', 'Margen', 'Margen %'].map(label => (
                                <th key={label} scope="col" className="whitespace-nowrap px-3 py-2 text-right">{label}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                            {rows.map(row => (
                              <tr key={row.code}>
                                <th scope="row" className="px-3 py-2 text-left font-medium">
                                  {row.name}
                                  {row.code && row.code !== row.name && <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">({row.code})</span>}
                                </th>
                                <MarginCells totals={row} />
                              </tr>
                            ))}
                          </tbody>
                          {total && (
                            <tfoot className="border-t border-gray-200 bg-gray-50 font-bold dark:border-white/15 dark:bg-white/5">
                              <tr>
                                <th scope="row" className="px-3 py-2 text-left">Total familia</th>
                                <MarginCells totals={total} />
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </section>
  );
}
