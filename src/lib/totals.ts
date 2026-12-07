import { roundToStep } from './money/rounding';
import type { CurrencyDefinition } from './money/types';

export interface ShopTotals {
  itemsTotal: number;
  serviceFee: number;
  rounding: number;
  total: number;
}

/** Rounding step for a currency: descriptor step, or 0.01 when only a code is known. */
export function roundingStepFor(currency: CurrencyDefinition | string): number {
  if (typeof currency === 'string') return 0.01;
  const step = currency.roundingStep;
  return Number.isFinite(step) && step > 0 ? step : 0.01;
}

/** Displayed total — must equal what the API charges: roundToStep(itemsTotal + serviceFee, step). */
export function shopTotals(itemsTotal: number, serviceFee: number, step: number): ShopTotals {
  const gross = itemsTotal + serviceFee;
  const total = roundToStep(gross, step);
  const rounding = Math.round((total - gross) * 100) / 100 || 0;
  return { itemsTotal, serviceFee, rounding, total };
}
