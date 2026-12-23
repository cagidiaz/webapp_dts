import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsIn, IsNumberString, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';

const accessPaths = ['/sales', '/sales/product-margin'];
const pageSize = 50;

export class ProductMarginFilters {
  @IsOptional()
  @IsNumberString({ no_symbols: true })
  year?: string;

  @IsOptional()
  @IsNumberString({ no_symbols: true })
  month?: string;

  @IsOptional()
  @IsNumberString({ no_symbols: true })
  page?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  productManager?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  seller?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  family?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  intermediate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  subfamily?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  customer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  product?: string;

  @IsOptional()
  @IsIn(['profit', 'margin'])
  ranking?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

@Injectable()
export class ProductMarginService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(userId: string, filters: ProductMarginFilters) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { is_active: true, role_id: true },
    });
    if (!profile?.is_active || !profile.role_id) {
      throw new ForbiddenException('Sin permiso para consultar márgenes de venta.');
    }

    const grants = await this.prisma.role_modules.findMany({
      where: {
        role_id: profile.role_id,
        can_view: true,
        module: { is_active: true, route_path: { in: accessPaths } },
      },
      select: { module: { select: { route_path: true } } },
    });
    if (!accessPaths.every(path => grants.some(grant => grant.module.route_path === path))) {
      throw new ForbiddenException('Sin permiso para consultar márgenes de venta.');
    }

    const currentYear = new Date().getFullYear();
    const year = Number(filters.year ?? currentYear);
    const month = filters.month === undefined ? 0 : Number(filters.month);
    const page = Number(filters.page ?? 1);
    if (!Number.isInteger(year) || year < 1900 || year > 9998 ||
        !Number.isInteger(month) || month < 0 || month > 12 ||
        !Number.isSafeInteger(page) || page < 1 || page > 100000) {
      throw new BadRequestException('Ejercicio, mes o página no válidos.');
    }
    return this.queryDashboard(filters, year, month, page);
  }

  async getYearToDateSummary(now: Date) {
    const [year, month, day] = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(now).split('-').map(Number);
    const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));
    const previousLastDay = new Date(Date.UTC(year - 1, month, 0)).getUTCDate();
    const previousPeriod = {
      start: new Date(Date.UTC(year - 1, 0, 1)),
      end: new Date(Date.UTC(year - 1, month - 1, Math.min(day, previousLastDay) + 1)),
    };
    const { summary } = await this.queryDashboard({}, year, 0, 1, tomorrow, previousPeriod);
    return summary;
  }

  private async queryDashboard(
    filters: ProductMarginFilters,
    year: number,
    month: number,
    page: number,
    summaryEnd?: Date,
    previousPeriod?: { start: Date; end: Date },
  ) {
    const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1));
    const end = summaryEnd ?? (month ? new Date(Date.UTC(year, month, 1)) : new Date(Date.UTC(year + 1, 0, 1)));
    const period = Prisma.sql`d.posting_date >= ${start.toISOString().slice(0, 10)}::date
      AND d.posting_date < ${end.toISOString().slice(0, 10)}::date`;
    const conditions = [
      previousPeriod ? Prisma.sql`((${period}) OR (
        d.posting_date >= ${previousPeriod.start.toISOString().slice(0, 10)}::date
        AND d.posting_date < ${previousPeriod.end.toISOString().slice(0, 10)}::date
      ))` : period,
      Prisma.sql`lower(l.type) = 'item'`,
      Prisma.sql`l.product_no IS NOT NULL AND l.product_no <> ''`,
      Prisma.sql`upper(d.document_no) NOT LIKE 'PFV%' AND upper(d.document_no) NOT LIKE 'PFC%'
        AND lower(coalesce(d.document_type, '')) NOT LIKE '%prepay%'
        AND lower(coalesce(d.document_type, '')) NOT LIKE '%anticipo%'`,
    ];
    if (filters.productManager !== undefined) {
      conditions.push(Prisma.sql`coalesce(nullif(btrim(pc.pm_code), ''), '') = ${filters.productManager}`);
    }
    const sellerCode = Prisma.sql`coalesce(btrim(c.salesperson_code), '')`;
    if (filters.seller !== undefined) conditions.push(Prisma.sql`${sellerCode} = ${filters.seller}`);
    const familyCode = Prisma.sql`coalesce(btrim(pc.family_code), '')`;
    const intermediate = Prisma.sql`coalesce(btrim(pc.intermediate_subfamily_code), '')`;
    const subfamily = Prisma.sql`coalesce(btrim(p.subfamily_code), '')`;
    if (filters.family !== undefined) conditions.push(Prisma.sql`${familyCode} = ${filters.family}`);
    if (filters.intermediate !== undefined) conditions.push(Prisma.sql`${intermediate} = ${filters.intermediate}`);
    if (filters.subfamily !== undefined) conditions.push(Prisma.sql`${subfamily} = ${filters.subfamily}`);
    if (filters.customer) conditions.push(Prisma.sql`d.customer_no = ${filters.customer}`);
    if (filters.product) conditions.push(Prisma.sql`l.product_no = ${filters.product}`);
    const search = filters.search?.trim().toLowerCase();
    if (search) {
      conditions.push(Prisma.sql`(
        strpos(lower(d.document_no), ${search}) > 0 OR strpos(lower(d.customer_no), ${search}) > 0
        OR strpos(lower(c.name), ${search}) > 0 OR strpos(lower(l.product_no), ${search}) > 0
        OR strpos(lower(p.description), ${search}) > 0 OR strpos(lower(pc.pm_code), ${search}) > 0
        OR strpos(lower(s.name), ${search}) > 0 OR strpos(lower(pc.family_code), ${search}) > 0
        OR strpos(lower(pc.family_name), ${search}) > 0
        OR strpos(lower(pc.intermediate_subfamily_code), ${search}) > 0
        OR strpos(lower(pc.intermediate_subfamily_name), ${search}) > 0
        OR strpos(lower(pc.nested_subfamily_name), ${search}) > 0
        OR strpos(lower(p.subfamily_code), ${search}) > 0 OR strpos(lower(pc.subfamily_name), ${search}) > 0
      )`);
    }

    const order = filters.ranking === 'margin'
      ? Prisma.sql`"marginPct" DESC NULLS LAST, "profit" DESC NULLS LAST`
      : Prisma.sql`"profit" DESC NULLS LAST, "marginPct" DESC NULLS LAST`;

    const [result] = await this.prisma.$queryRaw<{ dashboard: Prisma.JsonObject }[]>(Prisma.sql`
      WITH candidates AS (
        SELECT l.id, d.document_no AS "documentNo", l.line_no AS "lineNo",
          d.posting_date AS "postingDate", d.document_type AS "documentType",
          d.external_doc_no AS "externalReference",
          d.customer_no AS "customerCode", coalesce(c.name, d.customer_no) AS "customerName",
          ${sellerCode} AS "sellerCode",
          coalesce(rep.name, nullif(${sellerCode}, ''), 'Sin vendedor asignado') AS "sellerName",
          coalesce(nullif(btrim(pc.pm_code), ''), '') AS "productManagerCode",
          coalesce(s.name, nullif(btrim(pc.pm_code), ''), 'Sin responsable asignado') AS "productManagerName",
          ${familyCode} AS "familyCode",
          ${intermediate} AS "branchCode", nullif(btrim(pc.intermediate_subfamily_name), '') AS "branchName",
          ${subfamily} AS "categoryCode",
          concat_ws(' · ', coalesce(nullif(btrim(pc.nested_subfamily_name), ''), nullif(btrim(pc.nested_subfamily_code), '')),
            coalesce(nullif(btrim(pc.subfamily_name), ''), ${subfamily})) AS "categoryName",
          CASE WHEN ${familyCode} = '' THEN 'Sin familia' ELSE nullif(btrim(pc.family_name), '') END AS "familyName",
          l.product_no AS "productCode", coalesce(p.description, l.product_no) AS "productName",
          l.unit_of_measure_code AS "unitOfMeasure", l.quantity, polarity.sign
        FROM public.sales_documents d
        JOIN public.sales_document_lines l ON l.document_no = d.document_no
        CROSS JOIN LATERAL (VALUES (
          CASE WHEN lower(coalesce(d.document_type, '')) ~ '(abono|credit memo|creditmemo|devoluci[oó]n)'
            OR upper(d.document_no) LIKE 'AB%' OR upper(d.document_no) LIKE 'AAV%'
            THEN -1 ELSE 1 END
        )) polarity(sign)
        LEFT JOIN public.customers c ON c.client_id = d.customer_no
        LEFT JOIN public.products p ON p.item_no = l.product_no
        LEFT JOIN public.product_categories pc ON pc.subfamily_code = p.subfamily_code
        LEFT JOIN public.sales_reps s ON s.code = nullif(btrim(pc.pm_code), '')
        LEFT JOIN public.sales_reps rep ON rep.code = nullif(${sellerCode}, '')
        WHERE ${Prisma.join(conditions, ' AND ')}
        ORDER BY d.posting_date DESC, d.document_no, l.line_no, l.id
        LIMIT ${page === 1 ? null : pageSize}::int OFFSET ${(page - 1) * pageSize}
      ), source AS (
        SELECT candidates.*, v.discount_amount_lcy AS discount, v.net_amount_lcy AS "netAmount",
          v.actual_cost_amount_lcy AS "costAmount"
        FROM candidates
        LEFT JOIN LATERAL (
          SELECT discount_amount_lcy, net_amount_lcy, actual_cost_amount_lcy
          FROM public.sales_product_margin_values
          WHERE document_no = candidates."documentNo" AND document_line_no = candidates."lineNo"
            AND item_no = candidates."productCode"
            AND document_type = CASE WHEN candidates.sign = -1 THEN 'Sales Credit Memo' ELSE 'Sales Invoice' END
          LIMIT 1
        ) v ON true
      ), lines AS (
        SELECT id, "documentNo", "lineNo", "postingDate", "documentType", "externalReference",
          "customerCode", "customerName", "sellerCode", "sellerName", "productManagerCode", "productManagerName", "productCode",
          "productName", "familyCode", "familyName", "unitOfMeasure", quantity * sign AS quantity, discount,
          "branchCode", "branchName", "categoryCode", "categoryName",
          "costAmount" / nullif(quantity * sign, 0) AS "actualUnitCost",
          "netAmount" / nullif(quantity * sign, 0) AS "netUnitPrice",
          "netAmount" AS sales, "costAmount" AS cost,
          "netAmount" - "costAmount" AS profit,
          100 * ("netAmount" - "costAmount") / nullif("netAmount", 0) AS "marginPct",
          (quantity IS NOT NULL AND quantity <> 0 AND "netAmount" IS NOT NULL
            AND "costAmount" IS NOT NULL) AS included
        FROM source
      ), current_lines AS (
        SELECT * FROM lines
        ${previousPeriod ? Prisma.sql`WHERE "postingDate" >= ${start.toISOString().slice(0, 10)}::date` : Prisma.empty}
      ), summary AS (
        SELECT count(*)::int AS "totalLines", count(*) FILTER (WHERE included)::int AS "includedLines",
          count(*) FILTER (WHERE sales IS NULL)::int AS "missingSales",
          count(*) FILTER (WHERE cost IS NULL)::int AS "missingCost",
          count(*) FILTER (WHERE quantity IS NULL OR quantity = 0)::int AS "zeroActivity",
          coalesce(sum(cost) FILTER (WHERE included AND sales = 0), 0) AS "zeroSalesCost",
          count(*) FILTER (WHERE included AND sales = 0)::int AS "zeroSalesLines",
          sum(sales) FILTER (WHERE included) AS sales, sum(cost) FILTER (WHERE included) AS cost,
          sum(profit) FILTER (WHERE included) AS profit,
          100 * sum(profit) FILTER (WHERE included) / nullif(sum(sales) FILTER (WHERE included), 0) AS "marginPct"
        FROM current_lines
        HAVING ${page === 1}
      ) ${summaryEnd ? Prisma.sql`
      , family_lines AS (
        SELECT "familyCode", "categoryCode", "categoryName", sales, cost, profit
        FROM current_lines
        WHERE included AND "familyCode" IN ('DTSTEMP', 'DTSPRES', 'DTSFLOW', 'DTSOTROS')
      ), family_summary AS (
        SELECT "familyCode" AS code, sum(sales) AS sales, sum(cost) AS cost, sum(profit) AS profit,
               100 * sum(profit) / nullif(sum(sales), 0) AS "marginPct"
        FROM family_lines
        GROUP BY "familyCode"
      ), previous_family_sales AS (
        SELECT "familyCode" AS code, sum(sales) AS sales
        FROM lines
        WHERE included AND "postingDate" < ${start.toISOString().slice(0, 10)}::date
        GROUP BY "familyCode"
      ), subfamily_summary AS (
        SELECT "familyCode" AS "familyCode", "categoryCode" AS code,
               CASE WHEN "categoryCode" = '' THEN 'Sin subfamilia'
                    ELSE coalesce(min(nullif("categoryName", '')), "categoryCode")
               END AS name,
               sum(sales) AS sales, sum(cost) AS cost, sum(profit) AS profit,
               100 * sum(profit) / nullif(sum(sales), 0) AS "marginPct"
        FROM family_lines
        GROUP BY "familyCode", "categoryCode"
      )
      SELECT jsonb_build_object(
        'summary', to_jsonb(summary) || jsonb_build_object(
          'families', coalesce((
            SELECT jsonb_agg(to_jsonb(f) || jsonb_build_object(
              'growthPct', CASE WHEN p.sales > 0 THEN 100 * (f.sales - p.sales) / p.sales END
            ) ORDER BY f.code)
            FROM family_summary f LEFT JOIN previous_family_sales p USING (code)
          ), '[]'::jsonb),
          'subfamilies', coalesce((
            SELECT jsonb_agg(s ORDER BY s."familyCode", s.profit DESC, s.code) FROM subfamily_summary s
          ), '[]'::jsonb)
        )
      ) AS dashboard
      FROM summary
      ` : Prisma.sql`
      , zero_documents AS (
        SELECT "documentNo", "postingDate", "documentType", "customerName", "externalReference",
          sum(cost) AS cost,
          jsonb_agg(jsonb_build_object(
            'id', id, 'lineNo', "lineNo", 'productCode', "productCode", 'productName', "productName",
            'quantity', quantity, 'unitOfMeasure', "unitOfMeasure", 'cost', cost
          ) ORDER BY "lineNo", id) AS items
        FROM lines
        WHERE included AND sales = 0 AND ${page === 1}
        GROUP BY "documentNo", "postingDate", "documentType", "customerName", "externalReference"
      ), groups AS (
        SELECT dimension, code, parents, coalesce(min(name), code) AS name, count(*)::int AS "lineCount", sum(sales) AS sales,
          sum(cost) AS cost, sum(profit) AS profit,
          100 * sum(profit) / nullif(sum(sales), 0) AS "marginPct"
        FROM lines
        CROSS JOIN LATERAL (VALUES
          ('productManager', "productManagerCode", "productManagerName", NULL),
          ('seller', "sellerCode", "sellerName", NULL),
          ('family', "familyCode", "familyName", NULL),
          ('family', "branchCode", CASE WHEN "branchCode" = '' THEN 'Sin subfamilia' ELSE "branchName" END, ARRAY["familyCode"]),
          ('family', "categoryCode", CASE WHEN "categoryCode" = '' THEN 'Sin categoría' ELSE "categoryName" END, ARRAY["familyCode", "branchCode"]),
          ('customer', "customerCode", "customerName", NULL),
          ('product', "productCode", "productName", NULL)
        ) dimensions(dimension, code, name, parents)
        WHERE included AND ${page === 1}
        GROUP BY dimension, parents, code
      ), detail AS (
        SELECT * FROM lines
        ORDER BY "postingDate" DESC, "documentNo", "lineNo", id
        LIMIT ${pageSize}
      )
      SELECT jsonb_build_object(
        'summary', (SELECT to_jsonb(summary) FROM summary),
        'zeroDocuments', coalesce((
          SELECT jsonb_agg(to_jsonb(z) || jsonb_build_object('hasBilledProductLines', EXISTS (
            SELECT 1
            FROM public.sales_document_lines billed
            JOIN public.sales_product_margin_values value
              ON value.document_no = billed.document_no AND value.document_line_no = billed.line_no
              AND value.item_no = billed.product_no AND value.document_type = 'Sales Invoice'
            WHERE billed.document_no = z."documentNo"
              AND lower(billed.type) = 'item' AND billed.quantity > 0 AND value.net_amount_lcy > 0
          )) ORDER BY abs(z.cost) DESC, z."documentNo")
          FROM zero_documents z
        ), '[]'::jsonb),
        'rankings', coalesce((SELECT jsonb_agg(groups ORDER BY dimension, ${order}, code)
          FROM groups), '[]'::jsonb),
        'lines', coalesce((SELECT jsonb_agg(detail ORDER BY "postingDate" DESC, "documentNo", "lineNo", id)
          FROM detail), '[]'::jsonb),
        'years', coalesce((SELECT jsonb_agg(year ORDER BY year DESC) FROM (
          SELECT DISTINCT extract(year FROM posting_date)::int AS year
          FROM public.sales_documents WHERE posting_date IS NOT NULL AND ${page === 1}
        ) available_years), '[]'::jsonb),
        'pageSize', ${pageSize}::int
      ) AS dashboard
      `}
    `);
    return result.dashboard;
  }
}
