import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BudgetGeneratorService } from './budget-generator.service';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';
import { ProductMarginService } from '../sales-documents/product-margin.service';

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
    const getYearToDateSummary = jest.fn().mockResolvedValue({ profit: 250, marginPct: 25 });
    const getPendingPortfolio = jest.fn().mockResolvedValue({
      annualPending: 480, orders: 2, lines: 3, amount: 125, linesWithoutValidDate: 1, linesWithoutAmount: 0,
    });
    const getAverageMonthlyNetRevenue = jest.fn().mockResolvedValue(400);
    const getMonthToDateNetRevenue = jest.fn().mockResolvedValue({ current: 320, previous: 350, budget: 500 });
    const getSalesBudgets = jest.fn().mockResolvedValue({ totalSalesBudget: 1200 });
    const getWeightedOffers90Days = jest.fn().mockResolvedValue({ offers: 2, totalAmount: 600, weightedAmount: 225 });
    const getCustomerConcentration = jest.fn().mockResolvedValue({
      topFiveShare: 0.4, topFiveAmount: 420, customersWithPositiveRevenue: 12,
    });
    const getOfferConversion = jest.fn().mockResolvedValue({ won: 3, lost: 2, rate: 0.6 });
    const controller = new SalesController(
      {
        getSalesBudgetPerformance, getPendingPortfolio, getAverageMonthlyNetRevenue, getMonthToDateNetRevenue,
        getSalesBudgets, getWeightedOffers90Days, getCustomerConcentration, getOfferConversion,
      } as unknown as SalesService,
      {} as BudgetGeneratorService,
      prisma as unknown as PrismaService,
      { getYearToDateSummary } as unknown as ProductMarginService,
    );
    return {
      controller, findPermission, getSalesBudgetPerformance, getYearToDateSummary,
      getPendingPortfolio, getAverageMonthlyNetRevenue, getMonthToDateNetRevenue, getSalesBudgets,
      getWeightedOffers90Days, getCustomerConcentration, getOfferConversion,
    };
  }

  it.each(['ADMIN', 'DIRECCION'])('devuelve los agregados para %s con permiso', async role => {
    const { controller, findPermission, getSalesBudgetPerformance, getSalesBudgets, getPendingPortfolio } = setup(role);
    const result = await controller.getCorporateSummary({ user: { userId: 'user-1' } });

    expect(findPermission).toHaveBeenCalledWith(expect.objectContaining({
      where: { role_id: 'role-1', can_view: true, module: { route_path: '/corporate', is_active: true } },
    }));
    expect(getSalesBudgetPerformance).toHaveBeenCalledWith(expect.objectContaining({ limitToToday: true }));
    expect(getSalesBudgets).toHaveBeenCalledWith(result.year);
    expect(getPendingPortfolio).toHaveBeenCalledWith(result.year);
    expect(result).toEqual({
      year: expect.any(Number), netRevenue: 1050, budgetToDate: 1000, budgetRevenue: 950,
      budgetVariance: -50, portfolioToShip: 325, shippedNotInvoiced: 175,
      annualBudgetProgress: { target: 1200, achievedRatio: 950 / 1200, remaining: 250 },
      overduePortfolio: { orders: 2, lines: 3, amount: 125, linesWithoutValidDate: 1, linesWithoutAmount: 0 },
      budgetCoverage: { amount: 480, ratio: 0.4 },
      portfolioCoverage: { amount: 500, averageMonthlyNetRevenue: 400, months: 1.25 },
      monthlyRevenue: { current: 320, previous: 350, budget: 500 },
      weightedOffers: { offers: 2, totalAmount: 600, weightedAmount: 225 },
      customerConcentration: { topFiveShare: 0.4, topFiveAmount: 420, customersWithPositiveRevenue: 12 },
      offerConversion: { won: 3, lost: 2, rate: 0.6 },
    });
  });

  it.each([
    { target: 0, achievedRatio: null, remaining: null },
    { target: -1, achievedRatio: null, remaining: null },
    { target: 950, achievedRatio: 1, remaining: 0 },
    { target: 500, achievedRatio: 1.9, remaining: 0 },
  ])('calcula el avance con objetivo $target', async expected => {
    const { controller, getSalesBudgets } = setup();
    getSalesBudgets.mockResolvedValue({ totalSalesBudget: expected.target });
    const result = await controller.getCorporateSummary({ user: { userId: 'user-1' } });
    expect(result.annualBudgetProgress).toEqual(expected);
    expect(result.budgetCoverage.ratio).toBe(expected.target > 0 ? 480 / expected.target : null);
  });

  it.each([null, 0, 720, 1500])('calcula la cobertura con pedidos pendientes por %s', async amount => {
    const { controller, getPendingPortfolio } = setup();
    getPendingPortfolio.mockResolvedValue({ annualPending: amount });
    const result = await controller.getCorporateSummary({ user: { userId: 'user-1' } });
    expect(result.budgetCoverage).toEqual({ amount, ratio: amount === null ? null : amount / 1200 });
  });

  it.each([null, 0, -50])('omite la cobertura con una media no utilizable de %s', async average => {
    const { controller, getAverageMonthlyNetRevenue } = setup();
    getAverageMonthlyNetRevenue.mockResolvedValue(average);
    const result = await controller.getCorporateSummary({ user: { userId: 'user-1' } });
    expect(result.portfolioCoverage).toEqual({ amount: 500, averageMonthlyNetRevenue: average, months: null });
  });

  it.each([
    { role: 'VENTAS', active: true, canView: true },
    { role: 'ADMIN', active: true, canView: false },
    { role: 'DIRECCION', active: false, canView: true },
  ])('rechaza el acceso para %j', async ({ role, active, canView }) => {
    const {
      controller, getSalesBudgetPerformance, getYearToDateSummary,
      getPendingPortfolio, getAverageMonthlyNetRevenue, getMonthToDateNetRevenue, getSalesBudgets,
      getWeightedOffers90Days, getCustomerConcentration, getOfferConversion,
    } = setup(role, active, canView);
    await expect(controller.getCorporateSummary({ user: { userId: 'user-1' } })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.getCorporateProductMargin({ user: { userId: 'user-1' } })).rejects.toBeInstanceOf(ForbiddenException);
    expect(getSalesBudgetPerformance).not.toHaveBeenCalled();
    expect(getYearToDateSummary).not.toHaveBeenCalled();
    expect(getPendingPortfolio).not.toHaveBeenCalled();
    expect(getAverageMonthlyNetRevenue).not.toHaveBeenCalled();
    expect(getMonthToDateNetRevenue).not.toHaveBeenCalled();
    expect(getSalesBudgets).not.toHaveBeenCalled();
    expect(getWeightedOffers90Days).not.toHaveBeenCalled();
    expect(getCustomerConcentration).not.toHaveBeenCalled();
    expect(getOfferConversion).not.toHaveBeenCalled();
  });

  it('reutiliza el cálculo de margen para un perfil corporativo autorizado', async () => {
    const { controller, getYearToDateSummary } = setup();
    await expect(controller.getCorporateProductMargin({ user: { userId: 'user-1' } }))
      .resolves.toEqual({ profit: 250, marginPct: 25 });
    expect(getYearToDateSummary).toHaveBeenCalledWith(expect.any(Date));
  });
});
