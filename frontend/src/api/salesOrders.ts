import apiClient from './apiClient';

export type SalesOrderStatus = 'open' | 'history';

export interface SalesOrderData {
  id: string;
  posting_date: string | null;
  document_type: string | null;
  type: string | null;
  document_number: string;
  archived_at: string | null;
  item_code: string;
  description: string | null;
  unit_of_measure: string | null;
  quantity: number;
  outstanding_quantity: number;
  quantity_invoice: number;
  qty_shipped_not_invoiced: number;
  unit_price: number;
  line_amount: number;
  customer_code: string;
  shipment_date: string | null;
  created_at: string;
  updated_at: string;
  customer?: {
    name: string;
    salesperson_code: string | null;
  };
  prepaymentInfo?: {
    totalAmount: number;
    documents: string[];
    details: Array<{
      document_no: string;
      amount: number;
      posting_date: string | null;
      external_doc_no: string | null;
    }>;
  };
}

export interface AgedPrepayment {
  document_no: string;
  customer_no: string;
  customer_name: string;
  posting_date: string | null;
  amount: number;
  agingDays: number;
  external_doc_no: string | null;
}

export interface SalesOrdersResponse {
  data: SalesOrderData[];
  total: number;
  summary: {
    totalOrders: number;
    totalAmount: number;
    totalAmountBruto?: number;
    prepagosDescontados?: number;
    prepagosDescontadosFacturar?: number;
    prepagosDescontadosCartera?: number;
    totalAmountAccounts: number;
    totalOutstandingUnits: number;
    totalEnviadoNoFacturado: number;
    totalEnviadoNoFacturadoBruto?: number;
    totalEnviadoNoFacturadoAccounts: number;
    customerPrepayments?: Record<string, {
      totalAmount: number;
      documents: string[];
      details: any[];
    }>;
    agedPrepayments?: AgedPrepayment[];
  };
}

export const getAllSalesOrders = async (params: {
  take?: number;
  skip?: number;
  search?: string;
  customerCode?: string;
  type?: string;
  status?: SalesOrderStatus;
  sortBy?: string;
  sortDir?: string;
}): Promise<SalesOrdersResponse> => {
  const { data } = await apiClient.get('/sales-orders', { params });
  return data;
};

export const getSalesOrderById = async (id: string): Promise<SalesOrderData> => {
  const { data } = await apiClient.get(`/sales-orders/${id}`);
  return data;
};

export const getSalesOrdersByCustomer = async (customerCode: string): Promise<SalesOrdersResponse> => {
  const { data } = await apiClient.get(`/sales-orders/customer/${customerCode}`);
  return data;
};
