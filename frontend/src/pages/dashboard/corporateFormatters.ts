import { formatCurrency as currency, formatPercent as percent } from '../../api/formatters';

export const formatCurrency = (value: number) => currency(value, 0);
export const formatPercent = (ratio: number) => percent(ratio, 1);

export const signedCurrency = new Intl.NumberFormat('de-DE', {
  style: 'currency', currency: 'EUR', signDisplay: 'exceptZero', maximumFractionDigits: 0,
});
export const signedPercent = new Intl.NumberFormat('es-ES', {
  style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1,
});
