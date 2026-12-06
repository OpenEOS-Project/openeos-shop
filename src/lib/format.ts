import { formatMoney } from '@/lib/money/format-money';
import type { CurrencyDefinition } from '@/lib/money/types';

/**
 * Descriptor (neue API) → `formatMoney`; reiner Währungscode (ältere API ohne
 * `currencyDefinition`) → bisheriges Intl-Format de-DE.
 */
export function formatPrice(amount: number, currency: CurrencyDefinition | string = 'EUR'): string {
  if (typeof currency === 'string') {
    return new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(amount);
  }
  // Intl (de-DE) setzt ein NBSP vor das Symbol; formatMoney ein normales Leerzeichen.
  // NBSP, damit Preise in schrumpfenden Flex-Items nicht umbrechen.
  return formatMoney(amount, currency).replace(' ', '\u00a0');
}
