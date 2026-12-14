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

const pressureGroupLabels: Record<string, string> = {
  'PRES-GAU:SSG': 'Presión indicadores acero inox.',
  'PRES-GAU:UPG': 'Presión indicadores OEM',
};

function matchesIntermediate(row: ProductCategory, selection: string) {
  const [branch, group] = selection.split(':');
  return row.intermediate_subfamily_code === branch && (!group || row.nested_subfamily_code === group);
}

function intermediateOptions(rows: ProductCategory[]) {
  const branches = options(rows, 'intermediate_subfamily_code', 'intermediate_subfamily_name');
  return branches.flatMap(branch => {
    const groups = options(rows.filter(row => row.intermediate_subfamily_code === branch.value),
      'nested_subfamily_code', 'nested_subfamily_name');
    return [branch, ...groups.map(group => {
      const value = branch.value + ':' + group.value;
      const name = pressureGroupLabels[value]
        || rows.find(row => matchesIntermediate(row, value))?.nested_subfamily_name
        || group.value;
      return { value, label: branch.value + '-' + group.value + ' - ' + name };
    })];
  });
}

export function ProductCategoryFilters({
  categories, family, intermediate, finalCategories,
  onFamilyChange, onIntermediateChange, onFinalCategoriesChange,
}: Props) {
  const familyRows = family ? categories.filter(row => row.family_code === family) : categories;
  const finalRows = intermediate
    ? familyRows.filter(row => matchesIntermediate(row, intermediate))
    : familyRows;

  const retainFinalCategories = (rows: ProductCategory[]) => {
    const valid = new Set(rows.map(row => row.subfamily_code));
    onFinalCategoriesChange(finalCategories.filter(code => valid.has(code)));
  };
  const changeFamily = (code: string) => {
    const rows = code ? categories.filter(row => row.family_code === code) : categories;
    const branch = rows.filter(row => matchesIntermediate(row, intermediate));
    onFamilyChange(code);
    if (intermediate && branch.length === 0) onIntermediateChange('');
    retainFinalCategories(intermediate && branch.length ? branch : rows);
  };
  const changeIntermediate = (code: string) => {
    onIntermediateChange(code);
    retainFinalCategories(code ? familyRows.filter(row => matchesIntermediate(row, code)) : familyRows);
  };

  return <>
    <div className="min-w-0 space-y-1">
      <span className="block text-[10px] font-bold uppercase text-gray-500">Familia</span>
      <SearchableSelect options={options(categories, 'family_code', 'family_name')}
        value={family} onChange={changeFamily} placeholder="Todas las familias" />
    </div>
    <div className="min-w-0 space-y-1">
      <span className="block text-[10px] font-bold uppercase text-gray-500">Subfamilia intermedia</span>
      <SearchableSelect options={intermediateOptions(familyRows)}
        value={intermediate} onChange={changeIntermediate} placeholder="Todas las subfamilias" />
    </div>
    <div className="min-w-0 space-y-1">
      <span className="block text-[10px] font-bold uppercase text-gray-500">Categoría final</span>
      <MultiSearchableSelect options={options(finalRows, 'subfamily_code', 'subfamily_name')}
        value={finalCategories} onChange={onFinalCategoriesChange} placeholder="Todas las categorías" searchPlaceholder="Buscar categoría final…" />
    </div>
  </>;
}
