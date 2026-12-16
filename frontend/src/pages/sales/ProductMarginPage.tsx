import { Dialog, DialogPanel, DialogTitle, Tab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react';
import { appTabClass, appTabIconClass, appTabListClass } from '../../components/shared/appTabs';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ChartNoAxesCombined, ChevronRight, Coins, Euro, Layers, Loader2, Package, Percent, Receipt, Search, TrendingUp, UserRound, Users, X } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatNumber } from '../../api/formatters';
import {
  getProductMarginDashboard,
  type MarginDimension,
  type MarginGroup,
  type MarginLine,
  type MarginRanking,
  type ProductMarginDashboard,
  type ZeroSalesDocument,
} from '../../api/productMargin';
import { InfoPopover } from '../../components/ui';
import { useUIStore } from '../../store/uiStore';
import { KPICard, MONTHS } from './components/budgetShared';

const panelClass = 'min-w-0 rounded-xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-surface-card-dark';
const labelClass = 'flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400';
const inactiveClass = 'border-gray-300 bg-white text-gray-500 hover:border-dts-secondary hover:text-dts-secondary dark:border-gray-700 dark:bg-dts-primary-dark dark:text-gray-400';
const optionClass = 'rounded-lg border py-1 text-xs font-bold transition-colors';
const cellClass = 'whitespace-nowrap px-3 py-2';
const numericClass = `${cellClass} text-right font-mono`;
const headClass = 'sticky top-0 z-20 bg-dts-primary text-[10px] uppercase tracking-wider text-white shadow-lg [&_th]:py-3 [&_th]:font-bold [&_th]:font-sans';
const rowsClass = 'divide-y divide-gray-100 text-xs text-dts-primary dark:divide-gray-800 dark:text-gray-300';
const rowClass = 'transition-colors hover:bg-gray-50 dark:hover:bg-white/5';
const codeClass = 'block truncate font-mono text-[10px] text-gray-500 dark:text-gray-400';

function resultClass(value: number | null) {
  return `font-bold ${value == null ? '' : value < 0 ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}`;
}

const lineColumns = [
  ['Fecha', 7], ['Doc. / línea', 9], ['Product Man.', 6], ['Cliente', 10], ['Producto', 11],
  ['Cant.', 5], ['Neto / ud.', 7], ['Dto. total', 7], ['Coste / ud.', 7],
  ['Venta neta', 8], ['Coste real', 8], ['Beneficio', 8], ['Margen', 7],
] as const;

function lineAmount(value: number | null) {
  return value == null ? '—' : formatNumber(value);
}

const metrics = [
  {
    key: 'sales', icon: Euro, title: 'Venta neta',
    description: 'Facturación de producto sin IVA y con el descuento de línea y de factura aplicados. Los abonos reducen la venta.',
    source: 'Movimientos de valor de Business Central · Sales_Amount_Actual · sales_product_margin_values',
    formulas: 'Suma de los importes netos de las líneas incluidas',
  },
  {
    key: 'cost', icon: Coins, title: 'Coste real',
    description: 'Coste de inventario de Business Central, incluidos los ajustes y los productos con venta neta cero. Una devolución resta coste.',
    source: 'Movimientos de valor de Business Central · Cost_Amount_Actual · sales_product_margin_values',
    formulas: 'Suma del coste real ajustado de las líneas incluidas',
  },
  {
    key: 'profit', icon: TrendingUp, title: 'Beneficio bruto',
    description: 'Importe que queda de la venta de producto tras restar su coste directo. Las dos magnitudes están en moneda local.',
    source: 'Venta neta y coste de venta de las líneas incluidas',
    formulas: 'Venta neta − coste de venta',
  },
  {
    key: 'marginPct', icon: Percent, title: 'Margen bruto',
    description: 'Porcentaje de la venta neta que queda como beneficio después de incluir los costes de las entregas a precio cero. Si la venta neta total es cero, el porcentaje queda vacío.',
    source: 'Beneficio bruto y venta neta de las líneas incluidas',
    formulas: '100 × suma del beneficio bruto ÷ suma de la venta neta',
  },
] as const;

const dimensions: { key: MarginDimension; icon: typeof Users; label: string; source: string }[] = [
  { key: 'productManager', icon: UserRound, label: 'Responsable de producto', source: 'Asignación actual del catálogo · products.subfamily_code → product_categories.pm_code' },
  { key: 'seller', icon: Users, label: 'Vendedor', source: 'Vendedor asignado actualmente al cliente · customers.salesperson_code' },
  { key: 'family', icon: Layers, label: 'Familia de producto', source: 'Catálogo actual · products.subfamily_code → product_categories.family_code → intermediate_subfamily_code → subfamily_code' },
  { key: 'customer', icon: Users, label: 'Cliente', source: 'Cliente del documento registrado · sales_documents.customer_no' },
  { key: 'product', icon: Package, label: 'Producto', source: 'Código de artículo de la línea · sales_document_lines.product_no' },
];

function money(value: number | null | undefined) {
  return value == null ? '—' : formatCurrency(value);
}

function percentage(value: number | null | undefined) {
  return value == null ? '—' : `${formatNumber(value)} %`;
}

function lineStatus(line: MarginLine) {
  const issues = [];
  if (line.sales === null) issues.push('Falta importe neto');
  if (line.cost === null) issues.push('Coste real pendiente');
  if (!line.quantity) issues.push('Sin cantidad');
  return issues.join(' · ') || 'Incluida';
}

const zeroSalesInfo = {
  title: 'Coste de ventas a precio cero',
  description: 'Parte del coste real que corresponde a líneas con neto cero tras descuentos, cantidad distinta de cero y coste conocido. Ya está incluida en el beneficio bruto. Los abonos que revierten coste reducen este importe. Pulsa la tarjeta para ver los documentos.',
  source: 'Movimientos de valor de Business Central · Sales_Amount_Actual y Cost_Amount_Actual',
  formulas: 'Suma del coste real con signo de las líneas con venta neta cero',
};

const zeroSalesReasons = {
  sample: 'Muestra',
  replacement: 'Reposición',
  possibleBundle: 'Posible inclusión en otra línea',
  unknown: 'Sin clasificar',
} as const;

function getZeroSalesReason(doc: ZeroSalesDocument): keyof typeof zeroSalesReasons {
  const reference = (doc.externalReference ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const sample = /\bmuestras?\b/.test(reference);
  const replacement = /\b(?:reposicion(?:es)?|reposicio|garantias?)\b/.test(reference);
  if (sample && replacement) return 'unknown';
  if (sample) return 'sample';
  if (replacement) return 'replacement';
  return doc.hasBilledProductLines ? 'possibleBundle' : 'unknown';
}

function ZeroSalesDialog({ documents, onClose }: { documents: ZeroSalesDocument[]; onClose: () => void }) {
  const [search, setSearch] = useState('');
  const [onlyCost, setOnlyCost] = useState(false);
  const [reasonFilter, setReasonFilter] = useState('');
  const term = search.trim().toLowerCase();
  const visible = documents.flatMap(doc => {
    const reason = getZeroSalesReason(doc);
    if (reasonFilter && reason !== reasonFilter) return [];
    const matches = [doc.documentNo, doc.customerName, doc.externalReference].some(value => value?.toLowerCase().includes(term));
    const items = doc.items.filter(item => (!onlyCost || item.cost !== 0) &&
      (matches || [item.productCode, item.productName].some(value => value.toLowerCase().includes(term))));
    return items.length ? [{ ...doc, items, reason }] : [];
  });
  const items = visible.flatMap(doc => doc.items);
  const cost = items.reduce((sum, item) => sum + Math.round(item.cost * 100), 0) / 100;

  return (
    <Dialog open onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-6">
        <DialogPanel className={`${panelClass} flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden shadow-xl`}>
          <div className="flex items-start justify-between gap-3 p-4">
            <div>
              <DialogTitle className="font-bold text-dts-primary dark:text-white">{zeroSalesInfo.title}</DialogTitle>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Solo se muestran las líneas con neto cero. Pulsa el número para abrir la factura o el abono completo.
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                La referencia identifica muestras y reposiciones. Si se cobran otros productos en la misma factura,
                la posible inclusión requiere confirmación en el pedido o la oferta.
              </p>
            </div>
            <button type="button" aria-label="Cerrar detalle" className="rounded p-1 text-gray-500 hover:text-dts-secondary" onClick={onClose}><X size={18} /></button>
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 pb-4 text-xs text-dts-primary dark:text-gray-300">
            <input type="search" aria-label="Buscar en ventas a precio cero" placeholder="Documento, cliente, referencia o producto…"
              className="w-full max-w-sm rounded-md border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-dts-primary-dark"
              value={search} onChange={event => setSearch(event.target.value)} />
            <label className="flex items-center gap-2">
              Motivo
              <select className="rounded-md border border-gray-200 px-2 py-2 dark:border-gray-700 dark:bg-dts-primary-dark"
                value={reasonFilter} onChange={event => setReasonFilter(event.target.value)}>
                <option value="">Todos</option>
                {Object.entries(zeroSalesReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={onlyCost}
              onChange={event => setOnlyCost(event.target.checked)} />Solo líneas con coste distinto de cero</label>
          </div>
          <div className="custom-scrollbar min-h-0 overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-left" aria-label="Facturas y abonos con venta neta cero">
              <thead className={headClass}>
                <tr>
                  {['Documento', 'Cliente / referencia / motivo', 'Producto / línea'].map(label => <th scope="col" className={cellClass} key={label}>{label}</th>)}
                  {['Cantidad', 'Coste real', 'Efecto en beneficio'].map(label => <th scope="col" className={numericClass} key={label}>{label}</th>)}
                </tr>
              </thead>
              <tbody className={rowsClass}>
                {visible.map(doc => doc.items.map((item, index) => (
                  <tr key={item.id} className={rowClass}>
                    {index === 0 && <>
                      <td rowSpan={doc.items.length} className={`${cellClass} align-top`}>
                        <Link className="font-bold hover:text-dts-secondary hover:underline dark:text-dts-secondary"
                          to={`/sales/invoices?${new URLSearchParams({ document: doc.documentNo, date: doc.postingDate })}`}>
                          {doc.documentNo}
                        </Link>
                        <span className={codeClass}>{doc.postingDate.split('-').reverse().join('/')}</span>
                      </td>
                      <td rowSpan={doc.items.length} className="min-w-40 px-3 py-2 align-top font-semibold">
                        {doc.customerName}
                        <span className="block text-[10px] font-normal text-gray-500 dark:text-gray-400">{doc.externalReference}</span>
                        <span className="mt-1 inline-block rounded bg-dts-secondary/10 px-2 py-0.5 text-[10px] text-dts-primary dark:text-dts-secondary">
                          {zeroSalesReasons[doc.reason]}
                        </span>
                      </td>
                    </>}
                    <td className="min-w-48 px-3 py-2">{item.productName}<span className={codeClass}>{item.productCode} · {item.lineNo}</span></td>
                    <td className={numericClass}>{item.quantity} {item.unitOfMeasure}</td>
                    <td className={numericClass}>{money(item.cost)}</td>
                    <td className={`${numericClass} ${resultClass(-item.cost)}`}>{money(-item.cost || 0)}</td>
                  </tr>
                )))}
                {!items.length && <tr><td colSpan={6} className="p-6 text-center">Sin líneas para estos filtros.</td></tr>}
              </tbody>
              <tfoot className="sticky bottom-0 bg-dts-primary text-xs font-bold text-white">
                <tr>
                  <th scope="row" colSpan={4} className="px-3 py-3">Total · {visible.length} documentos · {items.length} líneas</th>
                  <td className={numericClass}>{money(cost)}</td>
                  <td className={numericClass}>{money(-cost || 0)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}

function groupPath(row?: MarginGroup) {
  return row ? [...(row.parents ?? []), row.code] : [];
}

function RankingTable({ dimension, rows, summary, onSelect }: {
  summary: NonNullable<ProductMarginDashboard['summary']>;
  dimension: typeof dimensions[number];
  rows: MarginGroup[];
  onSelect: (group: MarginGroup) => void;
}) {
  const [limit, setLimit] = useState(50);
  const family = dimension.key === 'family';
  const [expanded, setExpanded] = useState(() => new Set(
    rows.filter(row => family && !row.parents?.length).map(row => JSON.stringify(groupPath(row))),
  ));
  const children = new Map<string, MarginGroup[]>();
  if (family) {
    for (const row of rows) {
      const parent = JSON.stringify(row.parents ?? []);
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent)!.push(row);
    }
  }

  function visibleRows(parent: string): MarginGroup[] {
    return (children.get(parent) ?? []).flatMap(row => {
      const key = JSON.stringify(groupPath(row));
      return expanded.has(key) ? [row, ...visibleRows(key)] : [row];
    });
  }

  function toggle(key: string) {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const visible = family ? visibleRows('[]') : rows.slice(0, limit);
  return (
    <div className="@container custom-scrollbar max-h-[65vh] overflow-auto"
      onScroll={({ currentTarget: el }) => {
        if (!family && el.scrollHeight - el.scrollTop - el.clientHeight < 160 && limit < rows.length) {
          setLimit(count => count + 50);
        }
      }}>
      <table className="w-full border-separate border-spacing-0 text-left" aria-label={`Margen por ${dimension.label.toLowerCase()}`}>
        <thead className={headClass}>
          <tr>
            <th className="px-3 text-left" scope="col">{dimension.label}</th>
            <th className={`${numericClass} @max-[720px]:hidden`} scope="col">Líneas</th>
            <th className={`${numericClass} @max-[600px]:hidden`} scope="col">Venta neta</th>
            <th className={`${numericClass} @max-[600px]:hidden`} scope="col">Coste real</th>
            <th className={numericClass} scope="col">Beneficio</th>
            <th className={numericClass} scope="col">Margen</th>
          </tr>
        </thead>
        <tbody className={rowsClass}>
          {visible.map(row => {
            const key = JSON.stringify(groupPath(row));
            const depth = row.parents?.length ?? 0;
            const open = expanded.has(key);
            return (
              <tr key={key} className={`${rowClass} ${family && !depth ? 'bg-dts-secondary/5' : ''}`}>
                <td className="w-full min-w-32 max-w-0 px-3 py-2">
                  <div className="flex items-center gap-1" style={{ paddingLeft: depth * 14 }}>
                    {children.has(key) && (
                      <button type="button" className="shrink-0 rounded p-1 text-dts-secondary hover:bg-dts-secondary/10"
                        aria-expanded={open} aria-label={`${open ? 'Contraer' : 'Desplegar'} ${row.name}`}
                        onClick={() => toggle(key)}>
                        <ChevronRight size={15} className={open ? 'rotate-90' : ''} />
                      </button>
                    )}
                    <button type="button" title={row.name} onClick={() => onSelect(row)}
                      className={`min-w-0 flex-1 text-left hover:text-dts-secondary hover:underline ${depth === 2 ? 'pl-7 font-medium' : 'font-bold'}`}>
                      <span className={family ? 'break-words' : 'block truncate'}>{row.name}</span>
                      {row.code && row.code !== row.name && <span className={codeClass}>{row.code}</span>}
                    </button>
                  </div>
                </td>
                <td className={`${numericClass} @max-[720px]:hidden`}>{formatNumber(row.lineCount, 0)}</td>
                <td className={`${numericClass} @max-[600px]:hidden`}>{money(row.sales)}</td>
                <td className={`${numericClass} @max-[600px]:hidden`}>{money(row.cost)}</td>
                <td className={`${numericClass} font-bold`}>{money(row.profit)}</td>
                <td className={`${numericClass} ${resultClass(row.marginPct)}`}>{percentage(row.marginPct)}</td>
              </tr>
            );
          })}
          {!rows.length && <tr><td className="px-4 py-5 text-gray-500" colSpan={6}>Sin líneas calculables.</td></tr>}
        </tbody>
        <tfoot className="sticky bottom-0 z-10 bg-dts-primary text-xs font-bold text-white">
          <tr>
            <th scope="row" className="px-3 py-3 uppercase tracking-wide">Total</th>
            <td className={`${numericClass} @max-[720px]:hidden`}>{formatNumber(summary.includedLines, 0)}</td>
            <td className={`${numericClass} @max-[600px]:hidden`}>{money(summary.sales)}</td>
            <td className={`${numericClass} @max-[600px]:hidden`}>{money(summary.cost)}</td>
            <td className={numericClass}>{money(summary.profit)}</td>
            <td className={numericClass}>{percentage(summary.marginPct)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

const DetailRow = memo(function DetailRow({ line }: { line: MarginLine }) {
  const status = lineStatus(line);
  const cells = [
    line.postingDate.split('-').reverse().join('/'),
    <div title={status}>
      <Link className="font-bold text-dts-primary hover:text-dts-secondary hover:underline dark:text-dts-secondary"
        to={`/sales/invoices?${new URLSearchParams({ document: line.documentNo, date: line.postingDate })}`}>
        {line.documentNo}
      </Link>
      <span className={codeClass}>{line.lineNo ?? '—'}</span>
      {!line.included && <span className="text-[10px] text-amber-700 dark:text-amber-300">{status}</span>}
    </div>,
    <span className="font-semibold" title={line.productManagerName}>{line.productManagerCode || '—'}</span>,
    <div className="@min-[900px]:line-clamp-2" title={line.customerName}>{line.customerName}</div>,
    <div title={`${line.productName} · ${line.productCode}`}>
      <div className="@min-[900px]:truncate">{line.productName}</div>
      <span className={codeClass}>{line.productCode}</span>
    </div>,
    <div>{line.quantity ?? '—'}<span className={codeClass}>{line.unitOfMeasure}</span></div>,
    lineAmount(line.netUnitPrice),
    lineAmount(line.discount),
    lineAmount(line.actualUnitCost),
    lineAmount(line.sales),
    lineAmount(line.cost),
    <strong>{lineAmount(line.profit)}</strong>,
    <span className={resultClass(line.marginPct)}>{percentage(line.marginPct)}</span>,
  ];
  return (
    <tr className={`${rowClass} @max-[900px]:grid @max-[900px]:grid-cols-2 @min-[540px]:grid-cols-4 @max-[900px]:p-2`}>
      {lineColumns.map(([label], index) => (
        <td key={label} className={`min-w-0 px-1 py-2 [overflow-wrap:anywhere] ${index >= 5 ? 'font-mono tabular-nums @min-[900px]:text-right' : ''}`}>
          <span className="block font-sans text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 @min-[900px]:hidden">{label}</span>
          {cells[index]}
        </td>
      ))}
    </tr>
  );
});

export function ProductMarginPage() {
  const setPageInfo = useUIStore(state => state.setPageInfo);
  const [activeTab, setActiveTab] = useState(0);
  const [showZeroSales, setShowZeroSales] = useState(false);
  const dimension = dimensions[activeTab];
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(0);
  const [ranking, setRanking] = useState<MarginRanking>('profit');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState<Partial<Record<MarginDimension, MarginGroup>>>({});
  const detailRef = useRef<HTMLDivElement>(null);
  const [family, intermediate, subfamily] = groupPath(selection.family);
  const params = {
    year, month, ranking, search,
    productManager: selection.productManager?.code,
    seller: selection.seller?.code,
    family, intermediate, subfamily,
    customer: selection.customer?.code,
    product: selection.product?.code,
  };
  const query = useInfiniteQuery({
    queryKey: ['productMargin', 'zeroSales', dimensions.map(item => item.key), params],
    initialPageParam: 1,
    queryFn: ({ signal, pageParam }) => getProductMarginDashboard({ ...params, page: pageParam }, signal),
    getNextPageParam: (last, pages, page) =>
      last.lines.length && page * last.pageSize < (pages[0]?.summary?.totalLines ?? 0) ? page + 1 : undefined,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
    retry: (count, error) => count < 2 &&
      !(isAxiosError(error) && (error.response?.status === 403 || error.code === 'ECONNABORTED')),
  });
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError, isPlaceholderData } = query;
  const data = query.data?.pages[0];
  const summary = data?.summary;
  const lines = query.data?.pages.flatMap(batch => batch.lines) ?? [];

  const missingBreakdown = !!summary?.includedLines && !!dimension &&
    !data?.rankings.some(row => row.dimension === dimension.key);
  const { refetch } = query;
  useEffect(() => {
    if (missingBreakdown && !isPlaceholderData) void refetch({ cancelRefetch: false });
  }, [missingBreakdown, isPlaceholderData, refetch, dimension]);

  const availableYears = [...new Set([new Date().getFullYear(), year, ...(data?.years ?? []).filter(option => option >= 2024)])].sort((a, b) => b - a);

  useEffect(() => {
    setPageInfo({
      title: 'Margen de productos',
      subtitle: 'Rentabilidad de la venta facturada',
      icon: <ChartNoAxesCombined size={20} className="text-dts-secondary" />,
    });
    return () => setPageInfo({ title: '', subtitle: '', icon: null });
  }, [setPageInfo]);

  useEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [year, month, selection, search, ranking]);

  function filterGroup(row: MarginGroup) {
    setSelection(previous => ({ ...previous, [row.dimension]: row }));
  }

  if (query.isError && !isFetchNextPageError) {
    const forbidden = isAxiosError(query.error) && query.error.response?.status === 403;
    return (
      <div className="p-6" role="alert">
        {forbidden ? 'Tu rol no tiene acceso al margen de productos.' : 'No se pudo cargar el margen de productos.'}
        {!forbidden && <button type="button" className="ml-3 underline" onClick={() => void query.refetch()}>Reintentar</button>}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10" aria-busy={query.isFetching}>
      <section className={`${panelClass} flex flex-wrap items-end gap-4 p-4`} aria-label="Filtros de margen">
        <div className={labelClass} role="group" aria-label="Filtro de meses">
          Filtro de meses
          <div className="flex flex-wrap gap-1">
            {[{ val: 0, label: 'Todos' }, ...MONTHS].map(({ val, label }) => (
              <button key={val} type="button" aria-pressed={month === val}
                className={`${optionClass} px-2 ${month === val ? 'border-dts-secondary bg-dts-secondary text-white' : inactiveClass}`}
                onClick={() => { setMonth(val); }}>{label}</button>
            ))}
          </div>
        </div>
        <div className={labelClass} role="group" aria-label="Filtro de años">
          Filtro de años
          <div className="flex flex-wrap gap-1.5">
            {availableYears.map(option => (
              <button key={option} type="button" aria-pressed={year === option}
                className={`${optionClass} px-3 ${year === option ? 'border-dts-primary bg-dts-primary text-white dark:border-dts-secondary' : inactiveClass}`}
                onClick={() => { setYear(option); }}>{option}</button>
            ))}
          </div>
        </div>
        <label className={labelClass}>Orden de rankings
          <select className="h-[26px] rounded-md border border-gray-200 bg-white px-2 text-xs font-semibold text-dts-primary dark:border-gray-700 dark:bg-dts-primary-dark dark:text-white"
            value={ranking} onChange={event => setRanking(event.target.value === 'margin' ? 'margin' : 'profit')}>
            <option value="profit">Beneficio (€)</option>
            <option value="margin">Margen (%)</option>
          </select>
        </label>
        <form className="flex flex-1 items-end gap-2 basis-64" onSubmit={event => {
          event.preventDefault();
          setSearch(searchText.trim());

        }}>
          <label className={`${labelClass} min-w-0 flex-1`}>Buscar
            <input className="h-[26px] w-full rounded-md border border-gray-200 bg-white px-3 text-xs font-normal text-dts-primary dark:border-gray-700 dark:bg-dts-primary-dark dark:text-white" type="search" value={searchText} maxLength={100}
              placeholder="Factura, cliente, familia, producto…"
              onChange={event => {
                setSearchText(event.target.value);
                if (!event.target.value) { setSearch(''); }
              }} />
          </label>
          <button type="submit" aria-label="Buscar" className="rounded-md bg-dts-secondary px-3 py-1.5 text-white hover:bg-dts-secondary/90">
            {isFetching && !query.isFetchingNextPage ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
          </button>
        </form>
        {dimensions.map(({ key, label }) => {
          const filter = selection[key];
          return filter && (
            <button type="button" key={key} className="flex max-w-full items-center gap-2 rounded-lg border border-dts-secondary/30 bg-dts-secondary/10 px-3 py-1 text-xs font-bold text-dts-primary dark:text-dts-secondary"
              aria-label={`Quitar filtro de ${label.toLowerCase()}: ${filter.name}`}
              onClick={() => { setSelection(previous => ({ ...previous, [key]: undefined })); }}>
              <span className="truncate">{filter.name}</span><X size={14} className="shrink-0" />
            </button>
          );
        })}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" aria-label="Indicadores de margen">
        {metrics.map(({ key, icon, ...info }) => (
          <KPICard key={key} title={info.title} icon={icon} infoProps={info}
            value={summary?.[key] ?? null} decimalPlaces={2}
            type={key === 'marginPct' ? 'percentage' : 'currency'}
            isLoading={query.isPending} isFetching={isFetching && !query.isFetchingNextPage} />
        ))}
        <KPICard title={zeroSalesInfo.title} icon={Receipt} infoProps={zeroSalesInfo}
          type="currency" decimalPlaces={2} value={summary?.zeroSalesCost ?? null}
          subtext={data?.zeroDocuments && summary ? `${data.zeroDocuments.length} documentos · ${summary.zeroSalesLines} líneas · Ver detalle` : undefined}
          isLoading={query.isPending} isFetching={isFetching && !query.isFetchingNextPage}
          onOpenDetail={data?.zeroDocuments && !isPlaceholderData ? () => setShowZeroSales(true) : undefined} />
      </section>
      {showZeroSales && data && <ZeroSalesDialog documents={data.zeroDocuments} onClose={() => setShowZeroSales(false)} />}

      {summary && summary.includedLines < summary.totalLines && (
        <p className="rounded-lg bg-amber-50 px-4 py-2 text-xs text-amber-950 dark:bg-amber-900/20 dark:text-amber-100" role="status">
          Los indicadores incluyen {summary.includedLines} de {summary.totalLines} líneas.
          En el detalle puedes consultar las líneas sin importe neto ({summary.missingSales}), con coste real pendiente ({summary.missingCost})
          o sin cantidad ({summary.zeroActivity}). Una línea puede tener varios avisos.
        </p>
      )}

      <TabGroup as="section" selectedIndex={activeTab} onChange={setActiveTab} className={`${panelClass} overflow-hidden`}>
        <div className="flex items-center gap-2 p-4 pb-2">
          <TabList className={`${appTabListClass} flex-1`} aria-label="Desglose del margen">
            {dimensions.map(({ key, label, icon: Icon }) => (
              <Tab key={key} className={({ selected }) => appTabClass(selected)}>
                {({ selected }) => <><Icon size={16} className={appTabIconClass(selected)} />{label}</>}
              </Tab>
            ))}
            <Tab className={({ selected }) => appTabClass(selected)}>
              {({ selected }) => <><ChartNoAxesCombined size={16} className={appTabIconClass(selected)} />Líneas de venta</>}
            </Tab>
          </TabList>
          {dimension ? (
            <InfoPopover title={`Margen por ${dimension.label.toLowerCase()}`} iconSize={16}
              description="Cada grupo suma las líneas incluidas en los indicadores. La familia y el responsable corresponden al catálogo actual, también en ejercicios anteriores. Pulsa un nombre para filtrar los indicadores y el detalle. Las flechas de Familias despliegan la subfamilia intermedia y la categoría final. El total cuenta cada línea válida una sola vez."
              source={dimension.source} formulas={[metrics[2].formulas, metrics[3].formulas]} />
          ) : (
            <>
              <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400">Importes en €</span>
              <InfoPopover title="Líneas de venta" iconSize={16}
                description="Cada fila es un artículo de una factura o un abono registrado. La fecha es la de contabilización del documento. Los totales incluyen todas las líneas válidas de los filtros activos, aunque aún no estén visibles. El descuento total y los demás importes se expresan en moneda local. Las filas con datos pendientes o sin base se conservan para revisión y quedan fuera de los indicadores."
                source="Documentos registrados y Movimientos de valor · Business Central"
                formulas={['Precio neto por unidad = venta neta ÷ cantidad', 'Coste real por unidad = coste real de línea ÷ cantidad', 'Beneficio de línea = venta neta − coste real', 'Margen de línea = 100 × beneficio ÷ venta neta']} />
            </>
          )}
        </div>
        <TabPanels>
          {dimensions.map(item => (
            <TabPanel key={item.key}>
              {!summary || missingBreakdown ? (
                <div role="status" className="p-6 text-center text-xs text-gray-500">
                  {isFetching ? 'Cargando desglose…' : (
                    <button type="button" className="text-dts-secondary underline" onClick={() => void refetch()}>
                      No se recibió el desglose. Reintentar
                    </button>
                  )}
                </div>
              ) : (
                <RankingTable key={JSON.stringify(params)} dimension={item} summary={summary}
                  rows={data?.rankings.filter(row => row.dimension === item.key) ?? []} onSelect={filterGroup} />
              )}
            </TabPanel>
          ))}
          <TabPanel>
            <div ref={detailRef} className="@container custom-scrollbar max-h-[65vh] overflow-auto"
              onScroll={({ currentTarget: el }) => {
                const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
                if (hasNextPage && !isFetching && !isPlaceholderData && !isFetchNextPageError &&
                    remaining <= el.clientHeight * 2) {
                  void fetchNextPage({ cancelRefetch: false });
                }
              }}>
              <table aria-label="Líneas de venta" className="w-full table-fixed border-separate border-spacing-0 text-left @max-[900px]:block">
                <thead className={`${headClass} @max-[900px]:sr-only`}>
                  <tr>
                    {lineColumns.map(([label, width], index) => (
                      <th key={label} scope="col" style={{ width: `${width}%` }}
                        className={`px-1 leading-tight tracking-normal ${index >= 5 ? 'text-right' : 'text-left'}`}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`${rowsClass} @max-[900px]:block @min-[900px]:text-[clamp(10px,1cqw,12px)]`}>
                  {lines.map(line => <DetailRow key={line.id} line={line} />)}
                  {!lines.length && (
                    <tr><td colSpan={lineColumns.length} className="px-4 py-8 text-center text-gray-500">
                      {query.isPending ? 'Cargando líneas…' : 'No hay líneas de producto para estos filtros.'}
                    </td></tr>
                  )}
                  {hasNextPage && (
                    <tr className="@max-[900px]:block">
                      <td colSpan={lineColumns.length} className="text-center text-xs text-gray-500 @max-[900px]:block">
                        <div className="h-px" />
                        {isFetchNextPageError ? (
                          <button type="button" className="my-2 font-semibold text-dts-secondary underline"
                            onClick={() => void fetchNextPage()}>Reintentar la carga de líneas</button>
                        ) : query.isFetchingNextPage && <span role="status">Cargando más líneas…</span>}
                      </td>
                    </tr>
                  )}
                </tbody>
                {summary && (
                  <tfoot className="sticky bottom-0 z-10 bg-dts-primary text-white @max-[900px]:block">
                    <tr className="text-right font-mono text-[clamp(10px,1cqw,12px)] font-bold @max-[900px]:grid @max-[900px]:grid-cols-2 @min-[540px]:grid-cols-4">
                      <th scope="row" colSpan={9} className="col-span-full px-2 py-2 text-left font-sans uppercase tracking-wide">
                        Total · {formatNumber(summary.includedLines, 0)} líneas incluidas
                        <span className="ml-2 font-normal normal-case text-white/80">
                          {formatNumber(lines.length, 0)} de {formatNumber(summary.totalLines, 0)} cargadas
                        </span>
                      </th>
                      {metrics.map(({ key, title }) => (
                        <td key={key} className="px-1 py-2 [overflow-wrap:anywhere]">
                          <span className="block font-sans font-medium @min-[900px]:hidden">{title}</span>
                          {key === 'marginPct' ? percentage(summary[key]) : lineAmount(summary[key])}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </TabPanel>
        </TabPanels>
      </TabGroup>
    </div>
  );
}
