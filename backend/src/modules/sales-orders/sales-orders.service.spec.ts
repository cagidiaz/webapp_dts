import type { PrismaService } from '../../prisma/prisma.service';
import { SalesOrdersService } from './sales-orders.service';

describe('SalesOrdersService status', () => {
  const prisma = {
    sales_orders: {
      count: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    sales_documents: { findMany: jest.fn() },
  };
  const service = new SalesOrdersService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.sales_orders.count.mockResolvedValue(1);
    prisma.sales_documents.findMany.mockResolvedValue([]);
  });

  it('uses active lines for the default listing and its portfolio totals', async () => {
    const activeLine = {
      document_number: 'PV26-1262',
      customer_code: 'CL100',
      quantity: 5,
      line_amount: 250,
      outstanding_quantity: 2,
      qty_shipped_not_invoiced: 1,
      type: 'Item',
    };
    prisma.sales_orders.findMany.mockResolvedValue([activeLine]);

    const result = await service.getAll();

    expect(prisma.sales_orders.findMany).toHaveBeenCalledTimes(2);
    for (const [query] of prisma.sales_orders.findMany.mock.calls) {
      expect(query.where).toEqual({ is_active: true });
    }
    expect(prisma.sales_orders.count).toHaveBeenCalledWith({ where: { is_active: true } });
    expect(result.summary).toMatchObject({ totalOrders: 1, totalAmount: 100, totalEnviadoNoFacturado: 50 });
  });

  it('excludes partially open orders from history even if their active lines do not match the filter', async () => {
    prisma.sales_orders.groupBy.mockResolvedValue([{ document_number: 'PV26-1262' }]);
    const archivedLine = {
      document_number: 'PV26-1156',
      is_active: false,
      outstanding_quantity: 20,
    };
    prisma.sales_orders.findMany.mockResolvedValue([archivedLine]);

    const result = await service.getAll({ status: 'history', type: 'Item' });

    expect(prisma.sales_orders.groupBy).toHaveBeenCalledWith({
      by: ['document_number'],
      where: { is_active: true },
    });
    const where = {
      is_active: false,
      document_number: { notIn: ['PV26-1262'] },
      AND: [{ type: 'Item' }],
    };
    expect(prisma.sales_orders.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.sales_orders.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(prisma.sales_orders.count).toHaveBeenCalledWith({ where });
    expect(prisma.sales_documents.findMany).not.toHaveBeenCalled();
    expect(result.data).toEqual([archivedLine]);
    expect(result.summary).toMatchObject({ totalOrders: 0, totalAmount: 0, totalEnviadoNoFacturado: 0 });
  });
});
