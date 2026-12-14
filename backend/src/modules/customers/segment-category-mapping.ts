import { Prisma } from '@prisma/client';

export const fixedTemperatureSegment = Prisma.sql`
  CASE WHEN pc.family_code IN ('ETM', 'DTSTEMP') THEN
    CASE pc.subfamily_code
      WHEN 'TS1O' THEN 'dtstemp-oem'
      WHEN 'TS1P' THEN 'dtstemp-process'
    END
  END
`;

export const dynamicTemperatureMapping = Prisma.sql`
  (mapping.family_code IN ('ETM', 'DTSTEMP') AND mapping.segment_code IS NULL)
`;

// Keep the segment attached to a final category when its catalog family changes.
// Prefer the current family and accept a previous one only if the mapping is unambiguous.
export const segmentCategoryMapping = Prisma.sql`
  LEFT JOIN LATERAL (
    SELECT candidate.family_code, candidate.subfamily_code, candidate.segment_code
    FROM (
      SELECT m.*, COUNT(*) OVER () AS matches
      FROM public.crm_segment_subcategories m
      WHERE m.subfamily_code = pc.subfamily_code
    ) candidate
    WHERE candidate.family_code = pc.family_code OR candidate.matches = 1
  ) mapping ON TRUE
`;
