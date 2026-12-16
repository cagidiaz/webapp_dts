import apiClient from './apiClient';

export type MarginDimension = 'productManager' | 'seller' | 'family' | 'customer' | 'product';
export type MarginRanking = 'profit' | 'margin';

interface MarginAmounts {
  sales: number | null;
  cost: number | null;
  profit: number | null;
  marginPct: number | null;
}

export interface MarginGroup extends MarginAmounts {
  dimension: MarginDimension;
  parents: string[] | null;
  code: string;
  name: string;
  lineCount: number;
}

export interface MarginLine extends MarginAmounts {
  id: string;
  documentNo: string;
  lineNo: number | null;
  postingDate: string;
  documentType: string | null;
  customerCode: string;
  customerName: string;
  productManagerCode: string;
  productManagerName: string;
  productCode: string;
  productName: string;
  unitOfMeasure: string | null;
  quantity: number | null;
  actualUnitCost: number | null;
  discount: number | null;
  netUnitPrice: number | null;
  included: boolean;
}

export interface ZeroSalesDocument {
  documentNo: string;
  postingDate: string;
  documentType: string | null;
  customerName: string;
  externalReference: string | null;
  hasBilledProductLines: boolean;
  cost: number;
  items: Array<Pick<MarginLine, 'id' | 'lineNo' | 'productCode' | 'productName' | 'quantity' | 'unitOfMeasure'> & { cost: number }>;
}

export interface ProductMarginDashboard {
  summary: MarginAmounts & {
    totalLines: number;
    includedLines: number;
    missingSales: number;
    missingCost: number;
    zeroActivity: number;
    zeroSalesCost: number;
    zeroSalesLines: number;
  } | null;
  zeroDocuments: ZeroSalesDocument[];
  rankings: MarginGroup[];
  lines: MarginLine[];
  years: number[];
  pageSize: number;
}

export interface ProductMarginParams {
  year: number;
  month: number;
  page: number;
  productManager?: string;
  seller?: string;
  family?: string;
  intermediate?: string;
  subfamily?: string;
  customer?: string;
  product?: string;
  search?: string;
  ranking: MarginRanking;
}

export async function getProductMarginDashboard(params: ProductMarginParams, signal?: AbortSignal) {
  const { data } = await apiClient.get<ProductMarginDashboard>('/sales-documents/product-margin/dashboard', {
    params, signal, timeout: params.page > 1 ? 12000 : undefined,
  });
  return data;
}
