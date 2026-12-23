import { BadRequestException, Controller, ForbiddenException, Get, UseGuards, Query, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { getBudgetSegments } from './budget-segments';
import { SalesService } from './sales.service';
import { BudgetGeneratorService } from './budget-generator.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductMarginService } from '../sales-documents/product-margin.service';

@ApiTags('sales')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sales')
export class SalesController {
  constructor(
    private readonly salesService: SalesService,
    private readonly budgetGeneratorService: BudgetGeneratorService,
    private readonly prisma: PrismaService,
    private readonly productMarginService: ProductMarginService,
  ) {}

  private async getSalespersonCode(req: any, queryCode?: string, force: boolean = true) {
    const userId = req.user?.userId;
    if (!userId) throw new UnauthorizedException('User not authenticated');
    
    // Check local profile first
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId }
    });

    if (force && profile?.code) {
      // Si forzamos y el perfil tiene código, forzar ese código de vendedor
      return profile.code;
    }
    // Si no forzamos, usamos la query, o el perfil como backup, o nada
    return queryCode || undefined;
  }

  @Get('budgets')
  @ApiOperation({ summary: 'Get aggregated sales budgets by year' })
  async getSalesBudgets(@Query('year') year?: number) {
    return this.salesService.getSalesBudgets(year ? Number(year) : undefined);
  }

  @Get('corporate-summary')
  async getCorporateSummary(@Req() req: { user?: { userId?: string } }) {
    await this.requireCorporateAccess(req.user?.userId);
    const now = new Date();
    const year = now.getFullYear();
    const [
      { kpis }, { annualPending, ...overduePortfolio }, averageMonthlyNetRevenue, monthlyRevenue, { totalSalesBudget },
      weightedOffers, customerConcentration, offerConversion,
    ] = await Promise.all([
      this.salesService.getSalesBudgetPerformance({
        year,
        months: Array.from({ length: now.getMonth() + 1 }, (_, index) => index + 1),
        limitToToday: true,
        take: 1,
      }),
      this.salesService.getPendingPortfolio(year),
      this.salesService.getAverageMonthlyNetRevenue(),
      this.salesService.getMonthToDateNetRevenue(),
      this.salesService.getSalesBudgets(year),
      this.salesService.getWeightedOffers90Days(),
      this.salesService.getCustomerConcentration(),
      this.salesService.getOfferConversion(),
    ]);
    const portfolioAmount = kpis.carteraVentas + kpis.enviadosFacturar;
    return {
      year,
      netRevenue: kpis.ventas,
      budgetToDate: kpis.objetivo,
      budgetRevenue: kpis.ventasSinCuentas,
      budgetVariance: kpis.desviacionEur,
      annualBudgetProgress: {
        target: totalSalesBudget,
        achievedRatio: totalSalesBudget > 0 ? kpis.ventasSinCuentas / totalSalesBudget : null,
        remaining: totalSalesBudget > 0 ? Math.max(0, totalSalesBudget - kpis.ventasSinCuentas) : null,
      },
      budgetCoverage: {
        amount: annualPending,
        ratio: totalSalesBudget > 0 && annualPending != null ? annualPending / totalSalesBudget : null,
      },
      portfolioToShip: kpis.carteraVentas,
      shippedNotInvoiced: kpis.enviadosFacturar,
      overduePortfolio,
      monthlyRevenue,
      weightedOffers,
      customerConcentration,
      offerConversion,
      portfolioCoverage: {
        amount: portfolioAmount,
        averageMonthlyNetRevenue,
        months: averageMonthlyNetRevenue !== null && averageMonthlyNetRevenue > 0
          ? portfolioAmount / averageMonthlyNetRevenue
          : null,
      },
    };
  }

  @Get('corporate-product-margin')
  async getCorporateProductMargin(@Req() req: { user?: { userId?: string } }) {
    await this.requireCorporateAccess(req.user?.userId);
    return this.productMarginService.getYearToDateSummary(new Date());
  }

  private async requireCorporateAccess(userId?: string) {
    if (!userId) throw new UnauthorizedException('Sesión no válida');

    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { is_active: true, role_id: true, roles: { select: { name: true } } },
    });
    if (!profile?.is_active || !profile.role_id ||
        !['ADMIN', 'DIRECCION'].includes(profile.roles?.name?.toUpperCase() ?? '')) {
      throw new ForbiddenException('Sin acceso al Panel Corporativo');
    }

    const permission = await this.prisma.role_modules.findFirst({
      where: {
        role_id: profile.role_id,
        can_view: true,
        module: { route_path: '/corporate', is_active: true },
      },
      select: { module_id: true },
    });
    if (!permission) throw new ForbiddenException('Sin acceso al Panel Corporativo');

  }

  @Get('budget-segments')
  async budgetSegments(@Req() req: any, @Query() query: Record<string, unknown>) {
    const param = (key: string) => typeof query[key] === 'string' ? String(query[key]).trim() : '';
    const list = (key: string) => param(key).split(',').filter(Boolean);
    const year = Number(param('year'));
    const months = list('months').map(Number);
    if (!Number.isInteger(year) || year < 2000 || year > 2100 || months.some(m => !Number.isInteger(m) || m < 1 || m > 12)) {
      throw new BadRequestException('Ejercicio o meses no válidos');
    }
    const isProductView = param('view') === 'product';
    const profileCode = await this.getSalespersonCode(req);
    const pmCodes = isProductView && profileCode ? await this.salesService.getPmCodes() : [];
    const lockedPm = pmCodes.some(pm => pm.code === profileCode) ? profileCode : undefined;
    return getBudgetSegments(this.prisma, {
      year,
      months,
      salespersonCode: (!isProductView ? profileCode : undefined) || param('salespersonCode') || undefined,
      pmCode: isProductView ? (lockedPm || param('pmCode') || undefined) : undefined,
      familyCode: param('familyCode') || undefined,
      intermediateSubfamilyCode: param('intermediateSubfamilyCode') || undefined,
      subfamilyCodes: list('subfamilyCode'),
      segmentCodes: list('segmentCode'),
      productCode: isProductView ? param('productCode') || undefined : undefined,
      search: param('search') || undefined,
    });
  }

  @Get('budget-performance')
  @ApiOperation({ summary: 'Get sales budget performance data and KPIs' })
  async getBudgetPerformance(
    @Req() req: any,
    @Query('year') year: string,
    @Query('months') months?: string,
    @Query('salespersonCode') salespersonCode?: string,
    @Query('familyCode') familyCode?: string,
    @Query('intermediateSubfamilyCode') intermediateSubfamilyCode?: string,
    @Query('subfamilyCode') subfamilyCode?: string,
    @Query('customerCode') customerCode?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'asc' | 'desc',
    @Query('take') take?: string,
    @Query('skip') skip?: string,
    @Query('limitToToday') limitToToday?: string,
  ) {
    const targetYear = year ? Number(year) : new Date().getFullYear();
    const isLimitToToday = limitToToday === 'true';

    const targetMonths = months ? months.split(',').map(m => Number(m.trim())).filter(m => !isNaN(m)) : undefined;
    const code = await this.getSalespersonCode(req, salespersonCode, false);

    return this.salesService.getSalesBudgetPerformance({
      year: targetYear,
      months: targetMonths,
      salespersonCode: code,
      customerCode,
      familyCode,
      intermediateSubfamilyCode,
      subfamilyCode,
      search,
      sortBy,
      sortDir,
      take: take ? Number(take) : undefined,
      skip: skip ? Number(skip) : undefined,
      limitToToday: isLimitToToday
    });
  }


  @Get('budget-evolution')
  @ApiOperation({ summary: 'Get monthly evolution data of sales vs budget' })
  async getBudgetEvolution(
    @Req() req: any,
    @Query('year') year: string,
    @Query('salespersonCode') salespersonCode?: string,
    @Query('familyCode') familyCode?: string,
    @Query('intermediateSubfamilyCode') intermediateSubfamilyCode?: string,
    @Query('subfamilyCode') subfamilyCode?: string,
    @Query('customerCode') customerCode?: string,
    @Query('search') search?: string,
  ) {
    const targetYear = year ? Number(year) : new Date().getFullYear();
    const code = await this.getSalespersonCode(req, salespersonCode, false);


    return this.salesService.getSalesBudgetEvolution({
      year: targetYear,
      salespersonCode: code,
      customerCode,
      search,
      familyCode,
      intermediateSubfamilyCode,
      subfamilyCode
    });
  }


  @Get('top-products')
  @ApiOperation({ summary: 'Get best selling products ranking' })
  async getTopProducts(
    @Req() req: any,
    @Query('year') year: string,
    @Query('take') take?: string,
    @Query('salespersonCode') salespersonCode?: string,
  ) {
    const targetYear = year ? Number(year) : new Date().getFullYear();
    const code = await this.getSalespersonCode(req, salespersonCode, false);
    return this.salesService.getTopProducts({
      year: targetYear,
      salespersonCode: code,
      take: take ? Number(take) : undefined
    });
  }

  @Get('pm-codes')
  @ApiOperation({ summary: 'Get unique Product Manager codes' })
  async getPmCodes() {
    return this.salesService.getPmCodes();
  }

  @Get('product-budget-performance')
  @ApiOperation({ summary: 'Get product-level budget performance data (hierarchical)' })
  async getProductBudgetPerformance(
    @Req() req: any,
    @Query('year') year: string,
    @Query('months') months?: string,
    @Query('salespersonCode') salespersonCode?: string,
    @Query('pmCode') pmCode?: string,
    @Query('familyCode') familyCode?: string,
    @Query('intermediateSubfamilyCode') intermediateSubfamilyCode?: string,
    @Query('subfamilyCode') subfamilyCode?: string,
    @Query('productCode') productCode?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'asc' | 'desc',
    @Query('take') take?: string,
    @Query('skip') skip?: string,
    @Query('limitToToday') limitToToday?: string,
  ) {
    const targetYear = year ? Number(year) : new Date().getFullYear();
    const isLimitToToday = limitToToday === 'true';
    let targetMonths;
    if (months) {
      targetMonths = months.split(',').map(m => Number(m.trim())).filter(m => !isNaN(m));
    }

    const code = await this.getSalespersonCode(req, salespersonCode, false);
    return this.salesService.getProductBudgetPerformance({
      year: targetYear,
      months: targetMonths,
      salespersonCode: code,
      pmCode,
      familyCode,
      intermediateSubfamilyCode,
      subfamilyCode,
      productCode,
      search,
      sortBy,
      sortDir,
      take: take ? Number(take) : undefined,
      skip: skip ? Number(skip) : undefined,
      limitToToday: isLimitToToday,
    });
  }

  @Get('product-budget-evolution')
  @ApiOperation({ summary: 'Get monthly evolution for product budget view' })
  async getProductBudgetEvolution(
    @Req() req: any,
    @Query('year') year: string,
    @Query('salespersonCode') salespersonCode?: string,
    @Query('pmCode') pmCode?: string,
    @Query('familyCode') familyCode?: string,
    @Query('intermediateSubfamilyCode') intermediateSubfamilyCode?: string,
    @Query('subfamilyCode') subfamilyCode?: string,
    @Query('productCode') productCode?: string,
    @Query('search') search?: string,
  ) {
    const targetYear = year ? Number(year) : new Date().getFullYear();
    const code = await this.getSalespersonCode(req, salespersonCode, false);

    return this.salesService.getProductBudgetEvolution({
      year: targetYear,
      salespersonCode: code,
      pmCode,
      familyCode,
      intermediateSubfamilyCode,
      subfamilyCode,
      productCode,
      search,
    });
  }

  @Get('value-entries')
  @ApiOperation({ summary: 'Get value entries for admin and management' })
  async getValueEntries(
    @Req() req: any,
    @Query('search') search?: string,
    @Query('documentType') documentType?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'asc' | 'desc',
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const userId = req.user?.userId;
    if (!userId) throw new UnauthorizedException('User not authenticated');
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      include: { roles: true }
    });
    const userRole = profile?.roles?.name?.toUpperCase();
    if (userRole !== 'ADMIN' && userRole !== 'DIRECCION') {
      throw new UnauthorizedException('Access denied: Admins and Management only');
    }

    return this.salesService.getValueEntries({
      search,
      documentType,
      sortBy,
      sortDir,
      take: take ? Number(take) : undefined,
      skip: skip ? Number(skip) : undefined,
    });
  }

  private async checkBudgetGeneratorAccess(userId: string) {
    if (!userId) throw new UnauthorizedException('User not authenticated');
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      include: { roles: true }
    });
    const userRole = profile?.roles?.name?.toUpperCase();
    if (userRole === 'ADMIN') return;

    if (profile?.role_id) {
      const allowed: any[] = await this.prisma.$queryRaw`
        SELECT rm.can_view 
        FROM role_modules rm
        JOIN modules m ON m.id = rm.module_id
        WHERE rm.role_id = ${profile.role_id}::uuid
          AND m.route_path = '/settings/budget-generator'
        LIMIT 1
      `;
      if (allowed.length > 0 && allowed[0].can_view === true) {
        return;
      }
    }

    throw new UnauthorizedException('Access denied: Unauthorized role for budget generator');
  }

  @Get('budget-generator/meta')
  @ApiOperation({ summary: 'Get metadata for budget templates generation' })
  async getBudgetGeneratorMeta(@Req() req: any) {
    const userId = req.user?.userId;
    await this.checkBudgetGeneratorAccess(userId);

    return this.budgetGeneratorService.getMetadata();
  }

  @Get('budget-generator/export')
  @ApiOperation({ summary: 'Export budget Excel templates or ZIP package' })
  async exportBudgetTemplates(
    @Req() req: any,
    @Res() res: Response,
    @Query('priceIncreasePct') priceIncreasePct?: string,
    @Query('salespersonCode') salespersonCode?: string,
    @Query('asZip') asZip?: string,
    @Query('protectSheet') protectSheet?: string,
  ) {
    const userId = req.user?.userId;
    await this.checkBudgetGeneratorAccess(userId);

    await this.budgetGeneratorService.exportBudgetTemplates(
      {
        priceIncreasePct: priceIncreasePct ? Number(priceIncreasePct) : 0,
        salespersonCode,
        asZip: asZip === 'true',
        protectSheet: protectSheet === 'true',
      },
      res,
    );
  }
}
