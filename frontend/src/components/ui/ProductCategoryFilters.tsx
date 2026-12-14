import type { ProductCategory } from '../../api/products';
import { MultiSearchableSelect } from './MultiSearchableSelect';
import { SearchableSelect } from './SearchableSelect';

interface Props {
  categories: ProductCategory[];
  family: string;
  intermediate: string;
  finalCategories: string[];
  onFamilyChange: (code: string) => void;
  onIntermediateChange: (code: string) => void;
  onFinalCategoriesChange: (codes: string[]) => void;
}

function options(rows: ProductCategory[], codeKey: keyof ProductCategory, nameKey: keyof ProductCategory) {
  const names = new Map<string, string>();
  for (const row of rows) {
    const code = row[codeKey];
    if (code) names.set(code, row[nameKey] || code);
  }
  return Array.from(names, ([value, name]) => ({ value, label: value === name ? value : `${value} - ${name}` }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

export function ProductCategoryFilters({
  categories, family, intermediate, finalCategories,
  onFamilyChange, onIntermediateChange, onFinalCategoriesChange,
}: Props) {
  const familyRows = family ? categories.filter(row => row.family_code === family) : categories;
  const finalRows = intermediate
    ? familyRows.filter(row => row.intermediate_subfamily_code === intermediate)
    : familyRows;

  const retainFinalCategories = (rows: ProductCategory[]) => {
    const valid = new Set(rows.map(row => row.subfamily_code));
    onFinalCategoriesChange(finalCategories.filter(code => valid.has(code)));
  };
  const changeFamily = (code: string) => {
    const rows = code ? categories.filter(row => row.family_code === code) : categories;
    const branch = rows.filter(row => row.intermediate_subfamily_code === intermediate);
    onFamilyChange(code);
    if (intermediate && branch.length === 0) onIntermediateChange('');
    retainFinalCategories(intermediate && branch.length ? branch : rows);
  };
  const changeIntermediate = (code: string) => {
    onIntermediateChange(code);
    retainFinalCategories(code ? familyRows.filter(row => row.intermediate_subfamily_code === code) : familyRows);
  };

  return <>
    <div className="min-w-0 space-y-1">
      <span className="block text-[10px] font-bold uppercase text-gray-500">Familia</span>
      <SearchableSelect options={options(categories, 'family_code', 'family_name')}
        value={family} onChange={changeFamily} placeholder="Todas las familias" />
    </div>
    <div className="min-w-0 space-y-1">
      <span className="block text-[10px] font-bold uppercase text-gray-500">Subfamilia intermedia</span>
      <SearchableSelect options={options(familyRows, 'intermediate_subfamily_code', 'intermediate_subfamily_name')}
        value={intermediate} onChange={changeIntermediate} placeholder="Todas las subfamilias" />
    </div>
    <div className="min-w-0 space-y-1">
      <span className="block text-[10px] font-bold uppercase text-gray-500">Categoría final</span>
      <MultiSearchableSelect options={options(finalRows, 'subfamily_code', 'subfamily_name')}
        value={finalCategories} onChange={onFinalCategoriesChange} placeholder="Todas las categorías" searchPlaceholder="Buscar categoría final…" />
    </div>
  </>;
}
