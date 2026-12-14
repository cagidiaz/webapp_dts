import apiClient from './apiClient';

export interface SalesBudgetPerformanceFilters {
  year: number;
  months?: number[];
  salespersonCode?: string;
  familyCode?: string;
  intermediateSubfamilyCode?: string;
  subfamilyCode?: string | string[];
  customerCode?: string;
  search?: string;
  take?: number;
  skip?: number;

  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  limitToToday?: boolean;
}

export interface SalesBudgetPerformanceKPIs {
  ventas: number;
  ventasSinCuentas?: number;
  ventasProducto?: number;
  facturasOrdinarias?: number;
  prepagosFacturados?: number;
  prepagosVivos?: number;
  cuentasFacturadas?: number;
  portesFacturados?: number;
  otrasCuentasFacturadas?: number;
  abonosDevoluciones?: number;
  objetivo: number;
  desviacionEur: number;
  desviacionPct: number;
  carteraVentas: number;
  carteraVentasBruta?: number;
  prepagosDescontadosCartera?: number;
  carteraVentasAccounts: number;
  carteraVentasSeiko?: number;
  carteraVentasSinSeiko?: number;
  carteraVentasAccountsSinSeiko?: number;
  carteraVentasItems?: number;
  enviadosFacturar: number;
  enviadosFacturarBruto?: number;
  prepagosDescontadosFacturar?: number;
  enviadosFacturarAccounts: number;
  facturacionNuevos: number;
  countNuevos: number;
  countNuevosSinVenta: number;
  facturacionAnioAnterior: number;
}

export interface SalesBudgetPerformanceDataRow {
  customerCode: string;
  customerName: string;
  isNew?: boolean;
  facturacion: number;
  facturacionAnioAnterior?: number;
  objetivo: number;
  desviacion: number;
  desviacionPorcentaje: number;
  prepagos?: number;
  cartera?: number;
  enviadosFacturar?: number;
  [key: string]: any; // Permite indexación dinámica para ordenación
}

export interface SalespersonSummaryRow {
  code: string;
  name: string;
  // Producto
  productoFacturas: number;
  productoAbonos: number;
  facturacion: number;
  facturacionAnioAnterior: number;
  objetivo: number;
  desviacion: number;
  desviacionPorcentaje: number;
  porcentajeCumplimiento: number;
  // Contable
  facturasOrdinarias: number;
  prepagosFacturados: number;
  abonos: number;
  facturacionTotal: number;
  portes: number;
  otrasCuentas: number;
  prepagosVivos: number;
  // Cartera y previsión
  cartera: number;
  enviadosFacturar: number;
  prepagosDescontados: number;
  countNuevosClientes: number;
  facturacionNuevos: number;
  previsionCierre: number;
  [key: string]: any;
}

export interface SalesBudgetPerformanceResponse {
  kpis: SalesBudgetPerformanceKPIs;
  rows: SalesBudgetPerformanceDataRow[];
  total: number;
  salespersonSummary?: SalespersonSummaryRow[];
}

export interface SalesBudgetEvolutionRow {
  month: number;
  ventas: number;
  ventasAnterior: number;
  objetivo: number;
}

/**
 * Fetch budget performance data for KPIs and Table
 */
export const getSalesBudgetPerformance = async (
  filters: SalesBudgetPerformanceFilters
): Promise<SalesBudgetPerformanceResponse> => {
  const { 
    year, months, salespersonCode, familyCode, intermediateSubfamilyCode, subfamilyCode,
    customerCode, search, take, skip, sortBy, sortDir 
  } = filters;
  
  const params = new URLSearchParams();
  params.append('year', String(year));
  if (months && months.length > 0) params.append('months', months.join(','));
  if (salespersonCode) params.append('salespersonCode', salespersonCode);
  if (customerCode) params.append('customerCode', customerCode);
  if (search) params.append('search', search);
  if (familyCode) params.append('familyCode', familyCode);
  if (intermediateSubfamilyCode) params.append('intermediateSubfamilyCode', intermediateSubfamilyCode);
  if (subfamilyCode) {
    const subVal = Array.isArray(subfamilyCode) ? subfamilyCode.join(',') : subfamilyCode;
    if (subVal) params.append('subfamilyCode', subVal);
  }
  if (take !== undefined) params.append('take', String(take));
  if (skip !== undefined) params.append('skip', String(skip));
  if (sortBy) params.append('sortBy', sortBy);
  if (sortDir) params.append('sortDir', sortDir);
  if (filters.limitToToday) params.append('limitToToday', 'true');


  const response = await apiClient.get<SalesBudgetPerformanceResponse>(`/sales/budget-performance?${params.toString()}`);
  return response.data;
};

/**
 * Fetch budget evolution for chart
 */
export const getSalesBudgetEvolution = async (
  filters: Omit<SalesBudgetPerformanceFilters, 'months'>
): Promise<SalesBudgetEvolutionRow[]> => {
  const { year, salespersonCode, familyCode, intermediateSubfamilyCode, subfamilyCode, customerCode, search } = filters;
  
  const params = new URLSearchParams();
  params.append('year', String(year));
  if (salespersonCode) params.append('salespersonCode', salespersonCode);
  if (customerCode) params.append('customerCode', customerCode);
  if (search) params.append('search', search);
  if (familyCode) params.append('familyCode', familyCode);
  if (intermediateSubfamilyCode) params.append('intermediateSubfamilyCode', intermediateSubfamilyCode);
  if (subfamilyCode) {
    const subVal = Array.isArray(subfamilyCode) ? subfamilyCode.join(',') : subfamilyCode;
    if (subVal) params.append('subfamilyCode', subVal);
  }


  const response = await apiClient.get<SalesBudgetEvolutionRow[]>(`/sales/budget-evolution?${params.toString()}`);
  return response.data;
};

/**
 * Fetches sales reps
 */

export const getSalesReps = async () => {
  const response = await apiClient.get<{code: string; name: string}[]>('/customers/salespersons');
  return response.data;
};

export const getTopProducts = async (params: {
  year: number;
  take?: number;
  salespersonCode?: string;
}): Promise<any[]> => {
  const { data } = await apiClient.get('/sales/top-products', { params });
  return data;
};

/**
 * Fetches ALL rows (no pagination) for XLSX export.
 * Passes the same filters as the table but with a very high take value.
 */
export const getSalesBudgetPerformanceExport = async (
  filters: Omit<SalesBudgetPerformanceFilters, 'take' | 'skip'>
): Promise<SalesBudgetPerformanceResponse> => {
  return getSalesBudgetPerformance({ ...filters, take: 99999, skip: 0 });
};

export interface ValueEntry {
  id: string;
  reg_date: string;
  movement_type?: string;
  document_type?: string;
  document_no: string;
  sales_amount: number;
  cost_amount: number;
  quantity: number;
  unit_cost: number;
  item_no: string;
  salesperson_code?: string;
  user_id?: string;
  source_code?: string;
  source_type?: string;
  source_no?: string;
  external_doc_no?: string;
  entry_no?: number;
  source_description?: string;
  source_order_no?: string;
}

export interface ValueEntriesResponse {
  rows: ValueEntry[];
  total: number;
}

export const getValueEntries = async (params: {
  search?: string;
  documentType?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  take?: number;
  skip?: number;
}): Promise<ValueEntriesResponse> => {
  const { search, documentType, sortBy, sortDir, take, skip } = params;
  
  const searchParams = new URLSearchParams();
  if (search) searchParams.append('search', search);
  if (documentType) searchParams.append('documentType', documentType);
  if (sortBy) searchParams.append('sortBy', sortBy);
  if (sortDir) searchParams.append('sortDir', sortDir);
  if (take !== undefined) searchParams.append('take', String(take));
  if (skip !== undefined) searchParams.append('skip', String(skip));

  const response = await apiClient.get<ValueEntriesResponse>(`/sales/value-entries?${searchParams.toString()}`);
  return response.data;
};
