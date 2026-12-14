import { Prisma } from '@prisma/client';

export function intermediateCategoryWhere(selection?: string | null) {
  const [branch, group] = (selection || '').trim().split(':', 2);
  return {
    intermediate_subfamily_code: branch || undefined,
    nested_subfamily_code: group || undefined,
  };
}

// Las consultas de segmentos usan pc como alias de product_categories.
export function intermediateCategorySql(selection?: string | null) {
  const { intermediate_subfamily_code: branch, nested_subfamily_code: group } = intermediateCategoryWhere(selection);
  return Prisma.sql`
    ${branch ? Prisma.sql`AND pc.intermediate_subfamily_code = ${branch}` : Prisma.empty}
    ${group ? Prisma.sql`AND pc.nested_subfamily_code = ${group}` : Prisma.empty}
  `;
}
