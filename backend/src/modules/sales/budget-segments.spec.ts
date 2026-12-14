import type { PrismaService } from '../../prisma/prisma.service';
import { getBudgetSegments } from './budget-segments';

it('clasifica TS1O y TS1P por categoría antes de aplicar la regla dinámica', async () => {
  const queryRaw = jest.fn().mockResolvedValue([]);
  await getBudgetSegments({ $queryRaw: queryRaw } as unknown as PrismaService, {
    year: 2026,
    months: [],
    subfamilyCodes: [],
    segmentCodes: [],
  });

  const [[query]] = queryRaw.mock.calls;
  expect(query.sql).toContain("WHEN 'TS1O' THEN 'dtstemp-oem'");
  expect(query.sql).toContain("WHEN 'TS1P' THEN 'dtstemp-process'");
  expect(query.sql).toContain("mapping.family_code IN ('ETM', 'DTSTEMP') AND mapping.segment_code IS NULL");
  expect(query.sql).toContain("e.customer_code <> '99999999'");
  const fallback = query.sql.slice(query.sql.indexOf("WHEN e.source = 'budget'"));
  expect(fallback).not.toContain('TS1O');
  expect(fallback).toContain("THEN 'dtstemp-process'");
});
