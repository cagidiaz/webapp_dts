import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useInfiniteQuery, keepPreviousData } from '@tanstack/react-query';
import { getAllSalesOrders, type AgedPrepayment, type SalesOrderData, type SalesOrderStatus } from '../../api/salesOrders';
import { formatCurrency, formatNumber } from '../../api/formatters';
import { 
  Search, Package, Euro, TrendingUp, Calendar, DollarSign,
  ArrowUpDown, ChevronUp, ChevronDown, ChevronRight, AlertTriangle, Clock, X, Loader2, type LucideIcon
} from 'lucide-react';
import { TableSkeleton, InfoPopover, type InfoBreakdownItem, ExportButton } from '../../components/ui';
import { useUIStore } from '../../store/uiStore';
import { exportToXlsx } from '../../utils/exportToXlsx';


export const SalesOrdersPage: React.FC = () => {
  const { setPageInfo } = useUIStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [customerFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [status, setStatus] = useState<SalesOrderStatus>('open');
  const isHistory = status === 'history';
  const [sortBy, setSortBy] = useState('document_number');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  const [showAgedPrepaymentsModal, setShowAgedPrepaymentsModal] = useState(false);

  const observerTarget = useRef<HTMLTableRowElement>(null);
  const pageSize = 50;

  useEffect(() => {
    setPageInfo({
      title: 'Pedidos de Venta',
      subtitle: 'Cartera abierta e histórico de pedidos',
      icon: <Package size={20} />,
      infoProps: {
        title: 'Pedidos de Venta',
        description: 'Consulta los pedidos abiertos y el histórico de los que ya han salido de cartera.',
        objective: 'Monitorizar el cumplimiento de pedidos y las necesidades de stock.',
        source: 'Sincronizado con Navision / Business Central.'
      }
    });
    return () => setPageInfo({ title: '', subtitle: '', icon: null });
  }, [setPageInfo]);

  useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(searchTerm); }, 400);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isFetching, isError } = useInfiniteQuery({
    queryKey: ['sales-orders', status, debouncedSearch, customerFilter, typeFilter, sortBy, sortDir],
    queryFn: ({ pageParam = 0 }) => getAllSalesOrders({ 
      take: pageSize, 
      skip: pageParam as number, 
      search: debouncedSearch,
      customerCode: customerFilter,
      type: typeFilter || undefined,
      status,
      sortBy,
      sortDir
    }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const nextSkip = allPages.length * pageSize;
      return nextSkip < lastPage.total ? nextSkip : undefined;
    },
    placeholderData: (previousData, previousQuery) => (
      previousQuery?.queryKey[1] === status ? keepPreviousData(previousData) : undefined
    ),
  });

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const getSortIcon = (key: string) => {
    if (sortBy !== key) return <ArrowUpDown size={12} className="ml-1 opacity-20 group-hover:opacity-100" />;
    return sortDir === 'asc' ? <ChevronUp size={12} className="ml-1 text-dts-secondary" /> : <ChevronDown size={12} className="ml-1 text-dts-secondary" />;
  };

  useEffect(() => {
    const target = observerTarget.current;
    if (!target || !hasNextPage || isFetching) return;
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) fetchNextPage(); },
      { threshold: 0.1 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching]);

  const handleExport = async () => {
    const result = await getAllSalesOrders({
      take: 99999,
      skip: 0,
      search: debouncedSearch,
      customerCode: customerFilter,
      type: typeFilter || undefined,
      status,
      sortBy,
      sortDir,
    });

    const columns = [
      { key: 'document_number', label: 'Documento' },
      { key: 'posting_date', label: 'Fecha', format: (v: any) => v ? new Date(v).toLocaleDateString('es-ES') : '' },
      { key: 'type', label: 'Tipo' },
      { key: 'customer_code', label: 'Cód. Cliente' },
      { key: 'customerName', label: 'Cliente', format: (_v: any, row: any) => row.customer?.name || '' },
      { key: 'item_code', label: 'Producto/Cuenta' },
      { key: 'description', label: 'Descripción' },
      { key: 'unit_of_measure', label: 'UM' },
      { key: 'quantity', label: 'Cantidad', format: (v: any) => Number(Number(v).toFixed(0)) },
      ...(isHistory ? [
        { key: 'archived_at', label: 'Fecha de archivo', format: (v: string | null) => v ? new Date(v).toLocaleDateString('es-ES') : '' },
      ] : [
        { key: 'outstanding_quantity', label: 'Pendiente', format: (v: any) => Number(Number(v).toFixed(0)) },
        { key: 'qty_shipped_not_invoiced', label: 'Env. Fact.', format: (v: any) => Number(Number(v).toFixed(0)) },
      ]),
      { key: 'line_amount', label: 'Importe (€)', format: (v: any) => Number(Number(v).toFixed(2)) },
      { key: 'shipment_date', label: 'F. Envío', format: (v: any) => v ? new Date(v).toLocaleDateString('es-ES') : '' },
    ];

    exportToXlsx(result.data, columns, isHistory ? 'pedidos_venta_historico' : 'pedidos_venta');
  };

  const { groupedOrders, totalOrders, totalAmount, totalAmountBruto, prepagosDescontadosFacturar, prepagosDescontadosCartera, totalAmountAccounts, totalOutstanding, totalEnviadoNoFacturado, totalEnviadoNoFacturadoBruto, totalEnviadoNoFacturadoAccounts, agedPrepayments } = useMemo(() => {
    const allItems = data?.pages.flatMap(page => page.data) || [];
    const summary = data?.pages[0]?.summary || { 
      totalOrders: 0,
      totalAmount: 0, 
      totalAmountBruto: 0,
      prepagosDescontados: 0,
      prepagosDescontadosFacturar: 0,
      prepagosDescontadosCartera: 0,
      totalAmountAccounts: 0,
      totalOutstandingUnits: 0, 
      totalEnviadoNoFacturado: 0,
      totalEnviadoNoFacturadoBruto: 0,
      totalEnviadoNoFacturadoAccounts: 0,
      customerPrepayments: {},
      agedPrepayments: []
    };
    
    // Grouping by document_number
    const groups = new Map();
    allItems.forEach(line => {
      if (!groups.has(line.document_number)) {
        groups.set(line.document_number, {
          id: `order-${line.document_number}`,
          document_number: line.document_number,
          posting_date: line.posting_date,
          customer: line.customer,
          customer_code: line.customer_code,
          customer_name: line.customer?.name || line.customer_code,
          item_code: line.item_code,
          description: line.description,
          quantity: Number(line.quantity),
          outstanding_quantity: Number(line.outstanding_quantity),
          qty_shipped_not_invoiced: Number(line.qty_shipped_not_invoiced),
          line_amount: Number(line.line_amount),
          prepaymentInfo: line.prepaymentInfo,
          lines: [line]
        });
      } else {
        const group = groups.get(line.document_number);
        group.quantity += Number(line.quantity);
        group.outstanding_quantity += Number(line.outstanding_quantity);
        group.qty_shipped_not_invoiced += Number(line.qty_shipped_not_invoiced);
        group.line_amount += Number(line.line_amount);
        if (line.customer && !group.customer) {
          group.customer = line.customer;
          group.customer_name = line.customer.name || group.customer_name;
        }
        if (line.prepaymentInfo && !group.prepaymentInfo) {
          group.prepaymentInfo = line.prepaymentInfo;
        }
        group.lines.push(line);
      }
    });
    
    return { 
      groupedOrders: Array.from(groups.values()), 
      totalOrders: summary.totalOrders,
      totalAmount: summary.totalAmount, 
      totalAmountBruto: summary.totalAmountBruto || summary.totalAmount,
      prepagosDescontados: summary.prepagosDescontados || 0,
      prepagosDescontadosFacturar: summary.prepagosDescontadosFacturar ?? summary.prepagosDescontados ?? 0,
      prepagosDescontadosCartera: summary.prepagosDescontadosCartera ?? 0,
      totalAmountAccounts: summary.totalAmountAccounts,
      totalOutstanding: summary.totalOutstandingUnits, 
      totalEnviadoNoFacturado: summary.totalEnviadoNoFacturado,
      totalEnviadoNoFacturadoBruto: summary.totalEnviadoNoFacturadoBruto || summary.totalEnviadoNoFacturado,
      totalEnviadoNoFacturadoAccounts: summary.totalEnviadoNoFacturadoAccounts,
      agedPrepayments: summary.agedPrepayments || []
    };

  }, [data]);

  const toggleExpand = (docNum: string) => {
    setExpandedOrders(prev => {
      const next = new Set(prev);
      if (next.has(docNum)) next.delete(docNum);
      else next.add(docNum);
      return next;
    });
  };


  return (
    <div className="space-y-6">
      <div role="group" aria-label="Estado de los pedidos" className="inline-flex rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
        {(['open', 'history'] as const).map(value => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => {
              if (value === status) return;
              setStatus(value);
              setExpandedOrders(new Set());
            }}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-dts-secondary ${status === value ? 'bg-white text-dts-primary shadow-sm dark:bg-dts-primary-dark dark:text-white' : 'text-gray-600 hover:text-dts-primary dark:text-gray-300 dark:hover:text-white'}`}
          >
            {value === 'open' ? 'Abiertos' : 'Histórico'}
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      {!isHistory && <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KPICard 
          title="Total Pedidos" 
          value={totalOrders} 
          type="number" 
          icon={Package} 
          isLoading={isLoading} 
          infoProps={{
            description: "Número total de pedidos de venta que tienen líneas vivas abiertas.",
            formulas: "Contar(Distintos Document Number)",
            source: "Sincronizado desde Navision / Business Central."
          }}
        />
        <KPICard 
          title="Cant. Pendiente" 
          value={totalOutstanding} 
          type="number" 
          icon={TrendingUp} 
          isLoading={isLoading} 
          infoProps={{
            description: "Total de unidades físicas que aún no han sido ni enviadas ni facturadas.",
            formulas: "Sumatorio(Outstanding Quantity)"
          }}
        />
        <KPICard 
          title="Cartera Total" 
          value={totalAmount} 
          accountValue={totalAmountAccounts}
          type="currency" 
          icon={Euro} 
          isLoading={isLoading} 
          infoProps={{
            title: "Cartera Total de Pedidos",
            description: "Valor económico total de la mercancía viva en cartera de pedidos abierta. El valor entre paréntesis indica la porción de líneas de tipo cuenta.",
            formulas: "Sumatorio(Outstanding Quantity * Unit Price) - Prepagos aplicables",
            source: "sales_orders",
            ...(prepagosDescontadosCartera > 0 ? {
              breakdown: [
                { label: "Cartera abierta bruta", value: formatCurrency(totalAmountBruto, 0), sign: 'i', color: 'text-gray-600 dark:text-gray-300' },
                { label: "Prepagos vivos descontados", value: formatCurrency(prepagosDescontadosCartera, 0), sign: '-', color: 'text-cyan-600 dark:text-cyan-400' },
                { label: "Cartera Total Neta", value: formatCurrency(totalAmount, 0), sign: '=', color: 'text-emerald-600 dark:text-emerald-400 font-bold' },
              ]
            } : undefined)
          }}
        />
        <KPICard 
          title="Pend. Facturar" 
          value={totalEnviadoNoFacturado} 
          accountValue={totalEnviadoNoFacturadoAccounts}
          type="currency" 
          icon={DollarSign} 
          status="warning"
          isLoading={isLoading} 
          infoProps={{
            title: "Pendiente de Facturar (Neto)",
            description: "Importe de los pedidos enviados o pendientes de facturar, deduciendo el valor de los prepagos ya facturados vivos del cliente para evitar duplicidades.",
            formulas: "Enviado no facturado bruto - Prepagos facturados vivos",
            source: "sales_orders & sales_documents (PFV)",
            breakdown: [
              { label: "Enviado no facturado bruto", value: formatCurrency(totalEnviadoNoFacturadoBruto, 0), sign: 'i', color: 'text-gray-600 dark:text-gray-300' },
              { label: "Prepagos ya facturados", value: formatCurrency(prepagosDescontadosFacturar, 0), sign: '-', color: 'text-cyan-600 dark:text-cyan-400' },
              { label: "Total Pend. por Facturar", value: formatCurrency(totalEnviadoNoFacturado, 0), sign: '=', color: 'text-emerald-600 dark:text-emerald-400 font-bold' },
            ]
          }}
        />

      </div>}

      {/* Alerta de Prepagos Antiguos (> 60 días sin cerrar) */}
      {!isHistory && agedPrepayments.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-lg px-3.5 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-amber-900 dark:text-amber-200 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-xs font-bold whitespace-nowrap">Alerta Prepagos &gt; 60 días:</span>
            <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-800 dark:text-amber-200 rounded text-[10px] font-mono font-bold shrink-0">
              {agedPrepayments.length} {agedPrepayments.length === 1 ? 'prepago' : 'prepagos'}
            </span>
            <span className="text-[11px] text-amber-700/80 dark:text-amber-300/70 hidden md:inline truncate">
              — Total sin compensar:{' '}
              <strong className="font-semibold text-amber-900 dark:text-amber-100 font-mono">
                {formatCurrency(agedPrepayments.reduce((acc, p) => acc + p.amount, 0), 0)}
              </strong>
            </span>
          </div>
          <button
            onClick={() => setShowAgedPrepaymentsModal(true)}
            className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 rounded-md text-[11px] font-semibold transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <Clock size={12} />
            Ver Detalle
          </button>
        </div>
      )}


      <div className={`bg-white dark:bg-surface-card-dark rounded-xl shadow-card overflow-hidden border border-gray-100 dark:border-gray-800 flex flex-col ${isHistory ? 'h-[calc(100vh-200px)]' : agedPrepayments.length > 0 ? 'h-[calc(100vh-370px)]' : 'h-[calc(100vh-330px)]'} min-h-87.5`}>
        <div className="p-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/30 dark:bg-transparent">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="w-full max-w-md relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                {isFetching && debouncedSearch ? (
                  <Loader2 className="h-4 w-4 animate-spin text-dts-secondary" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </div>
              <input 
                type="text" 
                className="block w-full pl-10 pr-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-dts-primary-dark text-gray-900 dark:text-text-primary-dark placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-dts-secondary/50 sm:text-sm" 
                placeholder="Buscar por pedido, empresa o producto..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select 
                className="block w-full sm:w-auto pl-3 pr-10 py-2 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-dts-primary-dark text-gray-900 dark:text-text-primary-dark focus:outline-none focus:ring-2 focus:ring-dts-secondary/50"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">Todos los tipos</option>
                <option value="Item">Productos (Item)</option>
                <option value="G/L Account">Cuentas (G/L Account)</option>
              </select>
              <ExportButton onExport={handleExport} />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto custom-scrollbar" style={{ scrollbarGutter: 'stable' }}>
          <table className="w-full text-left text-sm border-separate border-spacing-0">
            <thead className="bg-dts-primary text-white sticky top-0 z-20 shadow-lg">
              <tr>
                {[
                  { label: 'Documento', key: 'document_number', className: 'hidden sm:table-cell text-[10px] w-32 sm:w-44' },
                  { label: 'Fecha', key: 'posting_date', className: 'hidden md:table-cell text-[10px] w-24' },
                  { label: 'Cliente', key: 'customer_code', className: 'w-auto min-w-[240px] sm:min-w-[320px] lg:min-w-[380px]' },
                  { label: 'Producto / Cuenta', key: 'item_code', className: 'hidden xl:table-cell w-28' },
                  { label: 'Cant.', key: 'quantity', align: 'right', className: 'hidden lg:table-cell text-[10px] w-20' },
                  ...(isHistory ? [] : [
                    { label: 'Pend.', key: 'outstanding_quantity', align: 'right', className: 'text-[10px] w-20' },
                    { label: 'Env x Fact.', key: 'qty_shipped_not_invoiced', align: 'right', className: 'text-[10px] w-24' },
                  ]),
                  { label: 'Importe', key: 'line_amount', align: 'right', className: 'hidden xs:table-cell text-[10px] w-24' }
                ].map(col => (
                  <th 
                    key={col.key} 
                    className={`px-2 sm:px-4 lg:px-6 py-4 font-bold uppercase tracking-wider text-[10px] cursor-pointer group hover:bg-white/10 ${col.align === 'right' ? 'text-right' : ''} ${col.className || ''}`}
                    onClick={() => handleSort(col.key)}
                  >
                    <div className={`flex items-center ${col.align === 'right' ? 'justify-end' : 'justify-start'}`}>
                      {col.label}
                      {getSortIcon(col.key)}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {groupedOrders.map(order => {
                const isExpanded = expandedOrders.has(order.document_number);
                return (
                  <React.Fragment key={order.document_number}>
                    {/* Header Row (Order) */}
                    <tr 
                      onClick={() => toggleExpand(order.document_number)}
                      className={`cursor-pointer transition-colors ${isExpanded ? 'bg-blue-50/30 dark:bg-blue-500/5' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`}
                    >
                      <td className="px-2 sm:px-4 py-3 font-bold font-mono text-[10px] text-dts-primary dark:text-dts-secondary hidden sm:table-cell whitespace-nowrap w-32 sm:w-44">
                        <div className="flex items-center gap-1.5">
                          <ChevronRight size={14} className={`shrink-0 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                          <span className="shrink-0">{order.document_number}</span>
                          {order.prepaymentInfo && order.prepaymentInfo.totalAmount > 0 && (
                            <span 
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 shrink-0 shadow-xs cursor-help" 
                              title={`Prepago facturado asociado: ${formatCurrency(order.prepaymentInfo.totalAmount, 0)} (${order.prepaymentInfo.documents.join(', ')})`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse"></span>
                              PFV {formatCurrency(order.prepaymentInfo.totalAmount, 0)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 py-3 items-center gap-1.5 whitespace-nowrap hidden md:table-cell w-24">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={12} className="text-gray-400 hidden lg:inline" />
                          <span className="text-gray-700 dark:text-gray-300 text-[10px]">
                            {order.posting_date ? new Date(order.posting_date).toLocaleDateString() : '---'}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-3 min-w-[240px] sm:min-w-[320px] lg:min-w-[380px]">
                        <div className="flex flex-col">
                          <div className="sm:hidden flex items-center gap-1.5 mb-1 flex-wrap">
                             <ChevronRight size={12} className={`shrink-0 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                             <span className="font-mono text-[10px] font-bold text-dts-primary dark:text-dts-secondary">{order.document_number}</span>
                             {order.prepaymentInfo && order.prepaymentInfo.totalAmount > 0 && (
                               <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[8px] font-bold bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                                 <span className="w-1 h-1 rounded-full bg-cyan-500"></span>
                                 PFV {formatCurrency(order.prepaymentInfo.totalAmount, 0)}
                               </span>
                             )}
                          </div>
                          <span 
                            className="font-semibold text-gray-900 dark:text-white uppercase text-[11px] sm:text-xs leading-snug break-words"
                            title={order.customer?.name || order.customer_name || order.customer_code}
                          >
                            {order.customer?.name || order.customer_name || '---'}
                          </span>
                          <span className="text-[9px] text-gray-400 dark:text-gray-500 font-mono tracking-wider">
                            {order.customer_code}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-3 hidden xl:table-cell">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {order.lines.length} {order.lines.length === 1 ? 'Línea' : 'Líneas'}
                        </span>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-3 text-right font-mono font-bold text-[10px] hidden lg:table-cell whitespace-nowrap">{formatNumber(Number(order.quantity), 0)}</td>
                      {!isHistory && <>
                      <td className={`px-2 sm:px-4 lg:px-6 py-3 text-right font-mono font-bold text-[10px] whitespace-nowrap ${Number(order.outstanding_quantity) > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                        {formatNumber(Number(order.outstanding_quantity), 0)}
                      </td>
                      <td className={`px-2 sm:px-4 lg:px-6 py-3 text-right font-mono font-bold text-[10px] whitespace-nowrap ${Number(order.qty_shipped_not_invoiced) > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                        {formatNumber(Number(order.qty_shipped_not_invoiced), 0)}
                      </td>
                      </>}
                      <td className="px-2 sm:px-4 lg:px-6 py-3 text-right font-mono font-bold text-[10px] text-dts-primary dark:text-white hidden xs:table-cell whitespace-nowrap">{formatCurrency(Number(order.line_amount), 0)}</td>
                    </tr>

                    {/* Detailed Lines (Expanded) */}
                    {isExpanded && order.lines.map((line: SalesOrderData) => (
                      <tr key={line.id} className="bg-gray-50/50 dark:bg-white/2 border-l-2 border-dts-secondary/30">
                        <td className="hidden sm:table-cell"></td>
                        <td className="hidden md:table-cell"></td>
                        <td className="px-2 sm:px-4 lg:px-6 py-2 text-xs text-gray-500 dark:text-gray-400">
                          {isHistory && line.archived_at && `Archivada el ${new Date(line.archived_at).toLocaleDateString('es-ES')}`}
                        </td>
                        <td className="px-2 sm:px-4 lg:px-6 py-2 hidden xl:table-cell">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-600 dark:text-gray-400 text-[11px]">{line.item_code}</span>
                              {line.type === 'G/L Account' ? (
                                <span className="px-1 py-0 rounded-[3px] text-[7px] font-bold uppercase bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-500 border border-amber-100 dark:border-amber-800/30">Cta</span>
                              ) : (
                                <span className="px-1 py-0 rounded-[3px] text-[7px] font-bold uppercase bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-500 border border-blue-100 dark:border-blue-800/30">Item</span>
                              )}
                            </div>
                            <span className="text-[10px] text-gray-400 truncate max-w-50 leading-tight italic">{line.description || '---'}</span>
                          </div>
                        </td>
                        <td className="px-2 sm:px-4 lg:px-6 py-2 text-right font-mono text-[10px] hidden lg:table-cell text-gray-500">{formatNumber(Number(line.quantity), 0)}</td>
                        {!isHistory && <>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 text-right font-mono text-[10px] text-gray-500">{formatNumber(Number(line.outstanding_quantity), 0)}</td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 text-right font-mono text-[10px] text-gray-500">{formatNumber(Number(line.qty_shipped_not_invoiced), 0)}</td>
                        </>}
                        <td className="px-2 sm:px-4 lg:px-6 py-2 text-right font-mono text-[10px] text-gray-500 hidden xs:table-cell">{formatCurrency(Number(line.line_amount), 0)}</td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
              <tr ref={observerTarget}>
                <td colSpan={100} className="py-8 text-center text-gray-400 text-xs w-full">
                  {isLoading ? <TableSkeleton rows={6} columns={isHistory ? 6 : 8} /> : isError && !data ? (
                    'No se pudieron cargar los pedidos.'
                  ) : isFetchingNextPage ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-dts-secondary border-t-transparent rounded-full animate-spin"></div>
                      <span>Cargando más pedidos...</span>
                    </div>
                  ) : groupedOrders.length === 0 ? (
                    isHistory ? 'No hay pedidos históricos para esta selección.' : 'No hay pedidos abiertos para esta selección.'
                  ) : hasNextPage ? 'Baja para cargar más' : 'No hay más registros'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Detalle de Prepagos Antiguos (> 60 días) */}
      {!isHistory && showAgedPrepaymentsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className="bg-white dark:bg-surface-card-dark rounded-2xl max-w-2xl w-full border border-gray-100 dark:border-gray-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-amber-500/5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Prepagos con Antigüedad &gt; 60 Días
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Facturas de prepago emitidas sin compensar con entrega de pedido
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowAgedPrepaymentsModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content Table */}
            <div className="p-5 overflow-y-auto custom-scrollbar flex-1">
              <div className="rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-white/5 text-gray-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-3">Doc. Prepago</th>
                      <th className="px-4 py-3">Cliente</th>
                      <th className="px-4 py-3">Fecha Reg.</th>
                      <th className="px-4 py-3 text-center">Antigüedad</th>
                      <th className="px-4 py-3">Ref. Pedido</th>
                      <th className="px-4 py-3 text-right">Importe Neto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {agedPrepayments.map((p: AgedPrepayment) => (
                      <tr key={p.document_no} className="hover:bg-gray-50/50 dark:hover:bg-white/5 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-dts-primary dark:text-dts-secondary whitespace-nowrap">
                          {p.document_no}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="font-semibold text-gray-900 dark:text-gray-100 truncate max-w-37.5">
                              {p.customer_name}
                            </span>
                            <span className="text-[10px] font-mono text-gray-400">{p.customer_no}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">
                          {p.posting_date ? new Date(p.posting_date).toLocaleDateString('es-ES') : '---'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                            {p.agingDays} días
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-gray-500 italic max-w-30 truncate">
                          {p.external_doc_no || '---'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatCurrency(p.amount, 2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-transparent flex items-center justify-between">
              <div className="text-xs text-gray-500">
                Total acumulado:{' '}
                <strong className="font-mono font-bold text-gray-900 dark:text-white">
                  {formatCurrency(agedPrepayments.reduce((acc: number, p: AgedPrepayment) => acc + p.amount, 0), 2)}
                </strong>
              </div>
              <button
                onClick={() => setShowAgedPrepaymentsModal(false)}
                className="px-4 py-2 bg-dts-primary text-white rounded-lg text-xs font-semibold hover:bg-dts-primary/90 transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
interface KPICardProps {
  title: string;
  value: number;
  type?: 'number' | 'currency' | 'percentage';
  icon: LucideIcon;
  isLoading?: boolean;
  status?: 'success' | 'danger' | 'warning' | 'normal' | null;
  decimalPlaces?: number;
  infoProps?: {
    title?: string;
    description: string;
    formulas?: string;
    objective?: string;
    source?: string;
    breakdown?: InfoBreakdownItem[];
  };
  accountValue?: number;
  infoText?: string;
}

const KPICard: React.FC<KPICardProps> = ({ title, value, type = 'number', icon: Icon, isLoading, status, decimalPlaces = 0, infoProps, accountValue, infoText }) => {
  if (isLoading) return <div className="bg-white dark:bg-surface-card-dark p-6 rounded-xl border border-gray-100 dark:border-gray-800 h-28 animate-pulse" />;
  
  const colorClass = status === 'success' ? 'text-emerald-500' : status === 'danger' ? 'text-red-500' : 'text-dts-primary dark:text-white';
  const formattedValue = type === 'currency' ? formatCurrency(value, decimalPlaces) : formatNumber(value, decimalPlaces);

  return (
    <div className="bg-white dark:bg-surface-card-dark p-3.5 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm transition-all hover:shadow-card-hover group flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-start mb-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">{title}</span>
            {infoProps && <InfoPopover title={infoProps.title || title} {...infoProps} iconSize={12} />}
          </div>
          <Icon size={18} className="text-gray-400 group-hover:text-dts-secondary transition-colors" />
        </div>
        <div className="flex items-baseline justify-between gap-1.5 flex-wrap sm:flex-nowrap">
          <div className={`text-2xl font-black font-mono ${colorClass}`}>{formattedValue}</div>
          {accountValue !== undefined && accountValue > 0 && (
            <div className="text-[11px] font-medium text-dts-secondary dark:text-cyan-400 whitespace-nowrap text-right ml-auto">
              ({formatCurrency(accountValue, decimalPlaces)}) cuentas
            </div>
          )}
        </div>
      </div>
      {infoText && (
        <div className="mt-2 pt-1.5 border-t border-gray-100 dark:border-white/5 flex items-center gap-1 text-[9px] text-gray-400 font-medium">
          <span className="w-1 h-1 rounded-full bg-dts-secondary animate-pulse" />
          <span className="truncate" title={infoText}>{infoText}</span>
        </div>
      )}
    </div>
  );
};
