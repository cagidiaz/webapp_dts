import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BudgetGeneratorService } from './budget-generator.service';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

jest.mock('./budget-generator.service', () => ({ BudgetGeneratorService: class BudgetGeneratorService {} }));

describe('Panel Corporativo', () => {
  function setup(role = 'DIRECCION', active = true, canView = true) {
    const findPermission = jest.fn().mockResolvedValue(canView ? { module_id: 'corporate' } : null);
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ is_active: active, role_id: 'role-1', roles: { name: role } }) },
      role_modules: { findFirst: findPermission },
    };
    const getSalesBudgetPerformance = jest.fn().mockResolvedValue({
      kpis: {
        ventas: 1050, objetivo: 1000, ventasSinCuentas: 950,
        desviacionEur: -50, carteraVentas: 325, enviadosFacturar: 175,
      },
      rows: [{ customerName: 'Cliente ficticio' }],
    });
    const controller = new SalesController(
      { getSalesBudgetPerformance } as unknown as SalesService,
      {} as BudgetGeneratorService,
      prisma as unknown as PrismaService,
    );
    return { controller, findPermission, getSalesBudgetPerformance };
  }

  it.each(['ADMIN', 'DIRECCION'])('devuelve los agregados para %s con permiso', async role => {
    const { controller, findPermission, getSalesBudgetPerformance } = setup(role);
    const result = await controller.getCorporateSummary({ user: { userId: 'user-1' } });

    expect(findPermission).toHaveBeenCalledWith(expect.objectContaining({
      where: { role_id: 'role-1', can_view: true, module: { route_path: '/corporate', is_active: true } },
    }));
    expect(getSalesBudgetPerformance).toHaveBeenCalledWith(expect.objectContaining({ limitToToday: true }));
    expect(result).toEqual({
      year: expect.any(Number), netRevenue: 1050, budgetToDate: 1000, budgetRevenue: 950,
      budgetVariance: -50, portfolioToShip: 325, shippedNotInvoiced: 175,
    });
  });

  it.each([
    { role: 'VENTAS', active: true, canView: true },
    { role: 'ADMIN', active: true, canView: false },
    { role: 'DIRECCION', active: false, canView: true },
  ])('rechaza el acceso para %j', async ({ role, active, canView }) => {
    const { controller, getSalesBudgetPerformance } = setup(role, active, canView);
    await expect(controller.getCorporateSummary({ user: { userId: 'user-1' } })).rejects.toBeInstanceOf(ForbiddenException);
    expect(getSalesBudgetPerformance).not.toHaveBeenCalled();
  });
});
