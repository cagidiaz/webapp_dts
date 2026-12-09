import { Injectable, InternalServerErrorException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateCrmQuoteDto, CreateActivityDto, UpdateActivityDto } from './dto/crm-quote.dto';
import { OfferFollowupService } from './offer-followup.service';
import { pilotPhase } from './offer-pilot-rules';
import {
  isLostOffer,
  isWonOffer,
  nextOfferEvents,
  offerBuyerDisplay,
  offerBuyerSelect,
  offerDocumentSelect,
  offerFollowupDetail,
  offerFollowupSelect,
  offerFollowupSummary,
  offerFollowupSummarySelect,
  weightedOfferValue,
} from './offer-read-model';

const quoteDisplaySelect = {
  ...offerDocumentSelect,
  customer: { select: { name: true, salesperson_code: true } },
  sales_rep: { select: { name: true } },
  offer_followup: { select: offerFollowupSelect },
} satisfies Prisma.sales_quotesSelect;

function salesQuoteView({ offer_followup, ...quote }: Prisma.sales_quotesGetPayload<{ select: typeof quoteDisplaySelect }>) {
  const followup = offerFollowupDetail(offer_followup);
  const weighted = weightedOfferValue(quote.amount, followup.probabilidad_exito);
  return {
    ...quote,
    ...followup,
    valor_oferta_ponderado: weighted === null ? null : Number(weighted.toFixed(2)),
  };
}

const yearRange = (year: number) => ({
  gte: new Date(Date.UTC(year, 0, 1)),
  lt: new Date(Date.UTC(year + 1, 0, 1)),
});

const madridToday = () => new Date(
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) + 'T00:00:00Z',
);

type FollowupSort = 'estado_oferta' | 'probabilidad_exito' | 'oferta_type' | 'cierreprev_date' | 'confirmacion_date' | 'valor_oferta_ponderado';

const followupSorts = new Set<string>([
  'estado_oferta', 'probabilidad_exito', 'oferta_type', 'cierreprev_date', 'confirmacion_date', 'valor_oferta_ponderado',
]);


@Injectable()
export class QuotesService {
  constructor(private readonly prisma: PrismaService, private readonly followups: OfferFollowupService) {}

  /**
   * Obtiene todas las ofertas con soporte para filtros, búsqueda global y paginación.
   */
  async getAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    customerCode?: string;
    salespersonCode?: string;
    estadoOferta?: string;
    cerrado?: boolean | string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    year?: number;
    probabilidadExito?: string;
    cierrePrevYear?: number;
    cierrePrevMonths?: string;
  } = {}, userId?: string) {
    const { 
      skip, 
      take, 
      search, 
      customerCode, 
      salespersonCode, 
      estadoOferta, 
      cerrado, 
      sortBy = 'document_date', 
      sortDir = 'desc',
      year,
      probabilidadExito,
      cierrePrevYear,
      cierrePrevMonths
    } = params;

    const scope = userId ? await this.followups.scope(userId) : {};
    const and: Prisma.sales_quotesWhereInput[] = [];

    if (year) and.push({ document_date: yearRange(year) });
    if (search) {
      const contains = { contains: search, mode: 'insensitive' } as const;
      and.push({ OR: [
        { document_no: contains },
        { customer_no: contains },
        { external_doc_no: contains },
        { your_reference: contains },
        { customer: { name: contains } },
      ] });
    }
    if (customerCode) and.push({ customer_no: customerCode });
    if (salespersonCode) and.push({ salesperson_code: salespersonCode });
    if (cerrado !== undefined && cerrado !== '') and.push({ cerrado: cerrado === true || cerrado === 'true' });

    const where: Prisma.sales_quotesWhereInput = { ...scope, AND: and };
    const followupSort = followupSorts.has(sortBy) ? sortBy as FollowupSort : null;
    const documentSort = !followupSort && Object.hasOwn(offerDocumentSelect, sortBy) ? sortBy : 'document_date';
    const direction = sortDir === 'asc' ? 'asc' : 'desc';
    const requestedPhase = pilotPhase(estadoOferta);
    const requestedProbability = probabilidadExito ? Number(probabilidadExito) : NaN;
    const closingMonths = (cierrePrevMonths || '').split(',').map(Number).filter(month => Number.isInteger(month) && month >= 1 && month <= 12);
    const today = madridToday();

    try {
      // Los KPI ya necesitan la selección completa. La primera consulta es ligera y
      // permite aplicar los filtros y la ordenación efectivos antes de pedir la página.
      const candidates = await this.prisma.sales_quotes.findMany({
        where,
        orderBy: [{ [documentSort]: direction }, { id: 'asc' }],
        select: {
          id: true,
          document_no: true,
          amount: true,
          document_date: true,
          salesperson_code: true,
          sales_rep: { select: { name: true } },
          offer_followup: { select: offerFollowupSummarySelect },
        },
      });
      const allRelevantQuotes = candidates.map(({ offer_followup, ...quote }) => {
        const followup = offerFollowupSummary(offer_followup);
        return {
          ...quote,
          ...followup,
          valor_oferta_ponderado: weightedOfferValue(quote.amount, followup.probabilidad_exito),
        };
      }).filter(quote => {
        if (requestedPhase && quote.estado_oferta !== requestedPhase) return false;
        if (Number.isFinite(requestedProbability) && quote.probabilidad_exito !== requestedProbability) return false;
        const closing = quote.cierreprev_date;
        if (cierrePrevMonths === 'none') return closing === null;
        if (cierrePrevMonths === 'overdue') {
          return !!closing && closing < today && !isWonOffer(quote.estado_oferta) && !isLostOffer(quote.estado_oferta);
        }
        if (!cierrePrevYear) return true;
        if (!closing || closing.getUTCFullYear() !== cierrePrevYear) return false;
        return !closingMonths.length || closingMonths.includes(closing.getUTCMonth() + 1);
      });

      if (followupSort) {
        const sign = direction === 'asc' ? 1 : -1;
        allRelevantQuotes.sort((a, b) => {
          const av = a[followupSort], bv = b[followupSort];
          if (av === null) return bv === null ? a.id.localeCompare(b.id) : sign;
          if (bv === null) return -sign;
          const cmp = av < bv ? -1 : av > bv ? 1 : 0;
          return cmp * sign || a.id.localeCompare(b.id);
        });
      }
      const offset = Number(skip || 0);
      const page = allRelevantQuotes.slice(offset, take ? offset + Number(take) : undefined);
      const rows = page.length ? await this.prisma.sales_quotes.findMany({
        where: { AND: [where, { id: { in: page.map(quote => quote.id) } }] },
        select: quoteDisplaySelect,
      }) : [];
      const index = new Map(rows.map(quote => [quote.id, quote]));
      const total = allRelevantQuotes.length;

      // Calcular KPIs para la selección actual y datos de gráficos
      let totalAmount = 0;
      let wonAmount = 0;
      let wonCount = 0;
      let lostAmount = 0;
      let lostCount = 0;
      let pendingAmount = 0;
      let pendingCount = 0;
      let totalWeightedValue = 0;
      let totalProbabilitySum = 0;
      let probabilityCount = 0;

      // Previsión de cierre próximos 30 y 60 días (ofertas abiertas)
      const now = today;
      const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      in30Days.setUTCHours(23, 59, 59, 999);
      const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
      in60Days.setUTCHours(23, 59, 59, 999);

      let closingNext60Amount = 0;
      let closingNext60Count = 0;
      let closingNext60Weighted = 0;
      let closingNext30Amount = 0;
      let closingNext30Count = 0;
      let closing31To60Amount = 0;
      let closing31To60Count = 0;

      const wonReasonsMap = new Map<string, { reason: string; count: number; amount: number }>();
      const lostReasonsMap = new Map<string, { reason: string; count: number; amount: number }>();

      const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const monthlyStatusList = monthNames.map((name, idx) => ({
        month: name,
        monthIndex: idx,
        createdCount: 0,
        createdAmount: 0,
        approvedCount: 0,
        approvedAmount: 0,
      }));

      const salespersonMonthlyMap = new Map<string, {
        month: string;
        salespersonCode: string;
        salespersonName: string;
        count: number;
        amount: number;
        wonCount: number;
        wonAmount: number;
      }>();

      allRelevantQuotes.forEach(quote => {
        const amt = Number(quote.amount || 0);
        const prob = quote.probabilidad_exito ?? 0;
        const weighted = quote.valor_oferta_ponderado ?? 0;
        const isWon = isWonOffer(quote.estado_oferta);
        const isLost = isLostOffer(quote.estado_oferta);
        totalAmount += amt;

        if (isWon) {
          wonAmount += amt;
          wonCount++;

          const reasonRaw = quote.motivo_ganada?.trim() || 'Sin especificar';
          const entry = wonReasonsMap.get(reasonRaw) || { reason: reasonRaw, count: 0, amount: 0 };
          entry.count++;
          entry.amount += amt;
          wonReasonsMap.set(reasonRaw, entry);
        } else if (isLost) {
          lostAmount += amt;
          lostCount++;

          const reasonRaw = quote.motivo_perdida?.trim() || 'Sin especificar';
          const entry = lostReasonsMap.get(reasonRaw) || { reason: reasonRaw, count: 0, amount: 0 };
          entry.count++;
          entry.amount += amt;
          lostReasonsMap.set(reasonRaw, entry);
        } else {
          // Ofertas abiertas / vivas / en proceso
          pendingAmount += amt;
          pendingCount++;
          totalWeightedValue += weighted;
          if (prob > 0) {
            totalProbabilitySum += prob;
            probabilityCount++;
          }

          // Previsión de cierre previsto dentro de los próximos 30 y 60 días
          const rawCierre = quote.cierreprev_date;
          if (rawCierre) {
            const cierreDate = new Date(rawCierre);
            if (cierreDate >= now && cierreDate <= in60Days) {
              closingNext60Amount += amt;
              closingNext60Count++;
              closingNext60Weighted += weighted;

              if (cierreDate <= in30Days) {
                closingNext30Amount += amt;
                closingNext30Count++;
              } else {
                closing31To60Amount += amt;
                closing31To60Count++;
              }
            }
          }
        }

        // --- Agrupación para gráficos ---
        if (quote.document_date) {
          const dateObj = new Date(quote.document_date);
          const monthIdx = dateObj.getUTCMonth();

          if (monthIdx >= 0 && monthIdx < 12) {
            monthlyStatusList[monthIdx].createdCount++;
            monthlyStatusList[monthIdx].createdAmount += amt;

            if (isWon) {
              monthlyStatusList[monthIdx].approvedCount++;
              monthlyStatusList[monthIdx].approvedAmount += amt;
            }

            const spCode = quote.salesperson_code || 'SIN_VENDEDOR';
            const spName = quote.sales_rep?.name || spCode;
            const key = `${monthIdx}_${spCode}`;

            if (!salespersonMonthlyMap.has(key)) {
              salespersonMonthlyMap.set(key, {
                month: monthNames[monthIdx],
                salespersonCode: spCode,
                salespersonName: spName,
                count: 0,
                amount: 0,
                wonCount: 0,
                wonAmount: 0,
              });
            }

            const spItem = salespersonMonthlyMap.get(key)!;
            spItem.count++;
            spItem.amount += amt;
            if (isWon) {
              spItem.wonCount++;
              spItem.wonAmount += amt;
            }
          }
        }
      });

      const monthlySalespersonList = Array.from(salespersonMonthlyMap.values()).map(item => {
        const successRate = item.count > 0 ? (item.wonCount / item.count) * 100 : 0;
        return {
          ...item,
          amount: Number(item.amount.toFixed(2)),
          wonAmount: Number(item.wonAmount.toFixed(2)),
          successRate: Number(successRate.toFixed(2)),
        };
      });

      monthlyStatusList.forEach(item => {
        item.createdAmount = Number(item.createdAmount.toFixed(2));
        item.approvedAmount = Number(item.approvedAmount.toFixed(2));
      });

      const wonReasonsList = Array.from(wonReasonsMap.values())
        .sort((a, b) => b.count - a.count || b.amount - a.amount)
        .slice(0, 6)
        .map(item => ({
          ...item,
          amount: Number(item.amount.toFixed(2))
        }));

      const lostReasonsList = Array.from(lostReasonsMap.values())
        .sort((a, b) => b.count - a.count || b.amount - a.amount)
        .slice(0, 6)
        .map(item => ({
          ...item,
          amount: Number(item.amount.toFixed(2))
        }));

      const closedCount = wonCount + lostCount;
      const successRate = closedCount > 0 ? (wonCount / closedCount) * 100 : 0;
      const avgProbability = probabilityCount > 0 ? (totalProbabilitySum / probabilityCount) : 0;

      const formattedData = page.flatMap(item => {
        const row = index.get(item.id);
        return row ? [salesQuoteView(row)] : [];
      });

      return {
        data: formattedData,
        total,
        summary: {
          totalCount: allRelevantQuotes.length,
          totalAmount: Number(totalAmount.toFixed(2)),
          wonAmount: Number(wonAmount.toFixed(2)),
          wonCount,
          lostAmount: Number(lostAmount.toFixed(2)),
          lostCount,
          pendingAmount: Number(pendingAmount.toFixed(2)),
          pendingCount,
          successRate: Number(successRate.toFixed(2)),
          totalWeightedValue: Number(totalWeightedValue.toFixed(2)),
          averageProbability: Number(avgProbability.toFixed(2)),
          closingNext60Days: {
            amount: Number(closingNext60Amount.toFixed(2)),
            count: closingNext60Count,
            weightedAmount: Number(closingNext60Weighted.toFixed(2)),
            in30DaysAmount: Number(closingNext30Amount.toFixed(2)),
            in30DaysCount: closingNext30Count,
            in31To60DaysAmount: Number(closing31To60Amount.toFixed(2)),
            in31To60DaysCount: closing31To60Count,
          },
          chartData: {
            monthlyStatusData: monthlyStatusList,
            monthlySalespersonData: monthlySalespersonList,
            wonReasonsData: wonReasonsList,
            lostReasonsData: lostReasonsList,
          },
        }
      };

    } catch (error) {
      throw new InternalServerErrorException(error.message);
    }
  }

  /** Lee los datos del documento y su seguimiento para la ficha de Ventas. */
  async getById(id: string, userId?: string) {
    const scope = userId ? await this.followups.scope(userId) : {};
    const row = await this.prisma.sales_quotes.findFirst({
      where: { id, ...scope },
      select: quoteDisplaySelect,
    });
    if (!row) throw new NotFoundException('Oferta no encontrada');
    return salesQuoteView(row);
  }

  /** Lista el seguimiento del CRM dentro de la cartera permitida. */
  async getAllCrm(params: {
    salespersonCode?: string;
    estadoOferta?: string;
    probabilidadExito?: string;
    ofertaType?: string;
    search?: string;
    year?: number;
    contactId?: string;
  }, userId: string) {
    const scope = await this.followups.scope(userId, params.contactId ? '/crm/contacts' : '/crm/pipeline');
    const where: Prisma.sales_quotesWhereInput = { ...scope };
    if (!scope.salesperson_code && params.salespersonCode) where.salesperson_code = params.salespersonCode;
    if (params.year) where.document_date = yearRange(params.year);
    else if (!params.contactId) where.document_date = { gte: yearRange(2025).gte };
    if (params.contactId) {
      where.offer_followup = { is: { contact: { id: params.contactId } } };
    }
    if (params.search) {
      const contains = { contains: params.search, mode: 'insensitive' } as const;
      where.OR = [{ document_no: contains }, { customer_no: contains }, { customer: { name: contains } }];
    }

    const rows = await this.prisma.sales_quotes.findMany({
      where,
      orderBy: [{ document_date: 'desc' }, { id: 'asc' }],
      select: {
        ...quoteDisplaySelect,
        offer_followup: {
          select: {
            ...offerFollowupSelect,
            contact: { select: offerBuyerSelect },
          },
        },
      },
    });
    const phase = pilotPhase(params.estadoOferta);
    const probability = params.probabilidadExito ? Number(params.probabilidadExito) : NaN;
    const type = params.ofertaType?.trim().toLowerCase();
    const quotes = rows.map(({ offer_followup, ...quote }) => {
      const followup = offerFollowupDetail(offer_followup);
      const amount = Number(quote.amount || 0);
      return {
        id: quote.id,
        document_no: quote.document_no,
        document_date: quote.document_date,
        amount,
        salesperson_code: quote.salesperson_code,
        customer_no: quote.customer_no,
        customer_name: quote.customer?.name || '---',
        salesperson_name: quote.sales_rep?.name || '---',
        ...followup,
        ...offerBuyerDisplay(offer_followup?.contact),
        valor_oferta_ponderado: Number((weightedOfferValue(amount, followup.probabilidad_exito) ?? 0).toFixed(2)),
      };
    }).filter(quote => (!phase || quote.estado_oferta === phase)
      && (!Number.isFinite(probability) || quote.probabilidad_exito === probability)
      && (!type || quote.oferta_type === type));

    const nextEvents = await nextOfferEvents(this.prisma, quotes.map(quote => quote.document_no));
    return quotes.map(quote => {
      const nextEvent = nextEvents.get(quote.document_no);
      return {
        ...quote,
        proxima_accion: nextEvent?.title ?? null,
        fecha_proxima_accion: nextEvent?.due_date ?? null,
      };
    });
  }

  async updateCrm(quoteId: string, payload: UpdateCrmQuoteDto, userId?: string) {
    if (!userId) throw new ForbiddenException('Identidad requerida para editar el seguimiento.');
    return this.followups.save(userId, quoteId, payload);
  }

  /** Obtiene el historial CRM sin consultar la tabla antigua. */
  async getActivities(quoteId: string, userId?: string) {
    if (!userId) throw new ForbiddenException('Identidad requerida.');
    return this.followups.activities(userId, quoteId);
  }

  async addActivity(quoteId: string, payload: CreateActivityDto, userId?: string) {
    if (!userId) throw new ForbiddenException('Identidad requerida.');
    return this.followups.activities(userId, quoteId, payload);
  }

  async updateActivity(activityId: string, payload: UpdateActivityDto, userId?: string) {
    if (!userId) throw new ForbiddenException('Identidad requerida.');
    return this.followups.editActivity(userId, activityId, payload);
  }

  async deleteActivity(activityId: string, userId?: string) {
    if (!userId) throw new ForbiddenException('Identidad requerida.');
    return this.followups.editActivity(userId, activityId, null);
  }
}
