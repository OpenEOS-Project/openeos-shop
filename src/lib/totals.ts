export interface ShopTotals {
  itemsTotal: number;
  serviceFee: number;
  total: number;
}

/**
 * Displayed total — must equal what the API charges. The shop pays online,
 * and only cash is rounded to the currency step (CHF 0.05), so online totals
 * are always exact to the cent, for every currency. Summed in integer cents
 * so float noise (0.1 + 0.2) never shows up.
 */
export function shopTotals(itemsTotal: number, serviceFee: number): ShopTotals {
  const total = (Math.round(itemsTotal * 100) + Math.round(serviceFee * 100)) / 100;
  return { itemsTotal, serviceFee, total };
}
