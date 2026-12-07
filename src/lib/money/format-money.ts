import type { CurrencyDefinition } from './types';

function formatNumber(value: number, currency: CurrencyDefinition): string {
  const fixed = Math.abs(value).toFixed(currency.minorUnits);
  const [intPart, fracPart] = fixed.split('.');
  const grouped = intPart.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    currency.format.groupSeparator,
  );
  const number = fracPart
    ? `${grouped}${currency.format.decimalSeparator}${fracPart}`
    : grouped;
  return value < 0 && Number(fixed) !== 0 ? `-${number}` : number;
}

/** Formatiert ohne Intl, damit die Ausgabe ueber Node-Versionen und Browser identisch bleibt. */
export function formatMoney(amount: number, currency: CurrencyDefinition): string {
  const signed = formatNumber(Number(amount), currency);
  return currency.format.symbolFirst
    ? `${currency.symbol} ${signed}`
    : `${signed} ${currency.symbol}`;
}
