import { ChartScatter } from 'lucide-react';
import {
  CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts';
import { formatCurrency, formatPercent } from '../corporateFormatters';
import { InfoPopover } from '../../../components/ui/InfoPopover';
import { corporateProductFamilies, type CorporateFamilyMargin } from './CorporateFamilyProfitability';

const familyColors: Record<string, string> = {
  DTSTEMP: '#0E7490',
  DTSPRES: '#4F46E5',
  DTSFLOW: '#047857',
  DTSOTROS: '#B45309',
};

type FamilyPoint = {
  code: string;
  name: string;
  label: string;
  sales: number;
  growthPct: number;
  marginPct: number;
};

const percent = (value: number) => formatPercent(value / 100);

function axisDomain(values: number[], minimumPadding: number): [number, number] {
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const padding = Math.max(minimumPadding, (maximum - minimum) * 0.18);
  return [Math.floor(minimum - padding), Math.ceil(maximum + padding)];
}

function FamilyTooltip({ active, payload }: { active?: boolean; payload?: { payload?: FamilyPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-lg dark:border-white/15 dark:bg-slate-900 dark:text-slate-200">
      <p className="mb-1.5 font-bold text-dts-primary dark:text-white">{point.name}</p>
      <p>Crecimiento interanual {percent(point.growthPct)}</p>
      <p>Margen bruto {percent(point.marginPct)}</p>
      <p>Ventas netas {formatCurrency(point.sales)}</p>
    </div>
  );
}

export function CorporateGrowthMarginMatrix({ margins, averageMarginPct }: {
  margins: CorporateFamilyMargin[];
  averageMarginPct: number | null;
}) {
  const points: FamilyPoint[] = [];
  const withoutComparison: string[] = [];

  for (const family of corporateProductFamilies) {
    const margin = margins.find(candidate => candidate.code === family.code);
    if (!margin || margin.sales <= 0 || margin.growthPct == null || margin.marginPct == null) {
      withoutComparison.push(family.label);
      continue;
    }
    points.push({
      code: family.code,
      name: family.label,
      label: family.code === 'DTSOTROS' ? 'Resto' : family.label,
      sales: margin.sales,
      growthPct: margin.growthPct,
      marginPct: margin.marginPct,
    });
  }

  return (
    <section aria-labelledby="corporate-growth-margin-title" className="row-span-2 flex min-w-0 flex-col rounded-2xl border border-slate-400/65 bg-[#f5f9fe]/50 p-4 shadow-sm backdrop-blur-[6px] sm:col-span-2 xl:col-span-3 dark:border-white/30 dark:bg-[#20384b]/55">
      <header className="flex items-center gap-2">
        <span className="rounded-xl bg-dts-secondary/10 p-2 text-dts-secondary"><ChartScatter size={20} aria-hidden="true" /></span>
        <div>
          <h2 id="corporate-growth-margin-title" className="text-sm font-bold text-dts-primary dark:text-white">Matriz de crecimiento y rentabilidad</h2>
          <p className="text-xs text-gray-600 dark:text-gray-300">Ventas y margen de producto · Mismo periodo del año anterior</p>
        </div>
        <InfoPopover
          title="Matriz de crecimiento y rentabilidad"
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:text-dts-secondary! focus-visible:text-dts-secondary! focus-visible:ring-2 focus-visible:ring-dts-secondary"
          description="Cada burbuja representa una familia. A la derecha del 0 % las ventas han crecido y a la izquierda han caído. Cuanto más alta está, mayor es su margen bruto. El área de la burbuja representa sus ventas netas. El margen medio es la referencia ponderada de todo el margen de productos del periodo. Las familias sin ventas positivas o sin base comparable se indican debajo del gráfico."
          formulas={[
            'Crecimiento = (ventas actuales − ventas del mismo periodo anterior) ÷ ventas del periodo anterior × 100',
            'Margen de la familia = margen en euros de la familia ÷ ventas netas de la familia × 100',
            'Margen medio ponderado = margen total de productos ÷ ventas netas totales de productos × 100',
          ]}
          source="Business Central · Mismo cálculo que Margen de productos, a igual fecha de corte"
        />
      </header>
      {points.length > 0 ? (
        <>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-600 dark:text-gray-300">
            <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-slate-500 dark:border-slate-400" aria-hidden="true" /> Crecimiento {percent(0)}</span>
            {averageMarginPct !== null && (
              <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-amber-600 dark:border-amber-400" aria-hidden="true" /> Margen medio ponderado {percent(averageMarginPct)}</span>
            )}
          </div>
          <div className="mt-2 h-72 min-w-0 flex-1 text-slate-600 dark:text-slate-300">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 24, right: 26, bottom: 20, left: 2 }} accessibilityLayer>
                <CartesianGrid stroke="currentColor" strokeOpacity={0.2} strokeDasharray="3 4" />
                <XAxis type="number" dataKey="growthPct" domain={axisDomain([0, ...points.map(point => point.growthPct)], 4)}
                  tickFormatter={percent} tick={{ fill: 'currentColor', fontSize: 11 }}
                  label={{ value: 'Crecimiento interanual', position: 'insideBottom', offset: -10, fill: 'currentColor', fontSize: 12 }} />
                <YAxis type="number" dataKey="marginPct" domain={axisDomain([
                  ...points.map(point => point.marginPct), ...(averageMarginPct === null ? [] : [averageMarginPct]),
                ], 3)}
                  tickFormatter={percent} tick={{ fill: 'currentColor', fontSize: 11 }} width={65}
                  label={{ value: 'Margen bruto', angle: -90, position: 'insideLeft', fill: 'currentColor', fontSize: 12 }} />
                <ZAxis type="number" dataKey="sales" domain={[0, Math.max(...points.map(point => point.sales))]} range={[0, 900]} />
                <ReferenceLine x={0} stroke="#64748b" strokeWidth={2} strokeDasharray="5 4" />
                {averageMarginPct !== null && <ReferenceLine y={averageMarginPct} stroke="#b45309" strokeWidth={2} strokeDasharray="5 4" />}
                <Tooltip content={<FamilyTooltip />} cursor={false} />
                <Scatter name="Familias de productos" data={points} isAnimationActive={false}>
                  {points.map(point => <Cell key={point.code} fill={familyColors[point.code]} fillOpacity={0.8} />)}
                  <LabelList dataKey="label" position="top" offset={8} fill="currentColor" fontSize={11} />
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>Datos de crecimiento y rentabilidad por familia</caption>
            <thead><tr><th>Familia</th><th>Crecimiento</th><th>Margen bruto</th><th>Ventas netas</th></tr></thead>
            <tbody>{points.map(point => (
              <tr key={point.code}><th scope="row">{point.name}</th><td>{percent(point.growthPct)}</td><td>{percent(point.marginPct)}</td><td>{formatCurrency(point.sales)}</td></tr>
            ))}</tbody>
          </table>
        </>
      ) : <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">Sin familias con ventas comparables en este periodo.</p>}
      {points.length > 0 && withoutComparison.length > 0 && (
        <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">Sin base comparable: {withoutComparison.join(', ')}.</p>
      )}
    </section>
  );
}
