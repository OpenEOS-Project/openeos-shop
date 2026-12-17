import { describe, expect, it } from 'vitest';
import { formatMoney } from './format-money';
import { formatPrice } from '../format';
import type { CurrencyDefinition } from './types';
import { shopTotals } from '../totals';
import { shopCurrencyOf } from '../use-shop-currency';
import type { ShopInfo } from '../api';
import { cartTotal, type CartItem } from '../../stores/cart-store';

const EUR: CurrencyDefinition = {
  code: 'EUR',
  minorUnits: 2,
  symbol: '€',
  short: '€',
  ascii: 'EUR',
  roundingStep: 0.01,
  format: { decimalSeparator: ',', groupSeparator: '.', symbolFirst: false },
};

const CHF: CurrencyDefinition = {
  code: 'CHF',
  minorUnits: 2,
  symbol: 'CHF',
  short: 'Fr.',
  ascii: 'CHF',
  roundingStep: 0.05,
  format: { decimalSeparator: '.', groupSeparator: "'", symbolFirst: true },
};

describe('formatMoney', () => {
  it('formats EUR with symbol last', () => {
    expect(formatMoney(1234.5, EUR)).toBe('1.234,50 €');
  });
  it('formats CHF with symbol first', () => {
    expect(formatMoney(1234.5, CHF)).toBe("CHF 1'234.50");
  });
  it('puts the minus on the number', () => {
    expect(formatMoney(-3.6, CHF)).toBe('CHF -3.60');
  });
  it('does not show negative zero', () => {
    expect(formatMoney(-0.001, EUR)).toBe('0,00 €');
  });
});

describe('formatPrice', () => {
  const legacy = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(12.5);
  it('string code keeps the legacy Intl de-DE output', () => {
    expect(formatPrice(12.5, 'EUR')).toBe(legacy);
    expect(formatPrice(12.5)).toBe(legacy);
  });
  it('descriptor delegates to formatMoney with a non-breaking separator space', () => {
    expect(formatPrice(12.5, CHF)).toBe('CHF\u00a012.50');
    expect(formatPrice(1234.5, EUR)).toBe('1.234,50\u00a0€');
  });
  it('EUR descriptor is identical to the legacy EUR code path', () => {
    for (const x of [0, 12.5, 1234.5, -3.6, 1000000]) {
      expect(formatPrice(x, EUR)).toBe(formatPrice(x, 'EUR'));
    }
  });
});

describe('shopTotals', () => {
  // Owner decision: only cash is rounded to 0.05 in Switzerland; the shop
  // pays online, so its totals are exact to the cent for every currency.
  it('keeps CHF totals exact (no 5-Rappen rounding online)', () => {
    expect(shopTotals(12.33, 0)).toEqual({ itemsTotal: 12.33, serviceFee: 0, total: 12.33 });
    expect(shopTotals(9.98, 0.5)).toEqual({ itemsTotal: 9.98, serviceFee: 0.5, total: 10.48 });
    expect(formatPrice(shopTotals(12.33, 0).total, CHF)).toBe('CHF\u00a012.33');
  });
  it('EUR totals are unchanged (items + service fee)', () => {
    expect(shopTotals(12.33, 0.5).total).toBe(12.83);
    expect(formatPrice(shopTotals(12.33, 0.5).total, EUR)).toBe('12,83\u00a0€');
  });
  it('sums in cents without float noise', () => {
    expect(shopTotals(0.1, 0.2).total).toBe(0.3);
  });
});

describe('cart total with option modifiers', () => {
  it('adds a positive modifier to the unit price', () => {
    const item: CartItem = {
      productId: 'p1',
      name: 'Kaffee',
      unitPrice: 4.5,
      quantity: 1,
      options: [{ group: 'Extras', option: 'Hafermilch', priceModifier: 0.3 }],
    };
    expect(cartTotal([item])).toBe(4.8);
    expect(formatPrice(cartTotal([item]), CHF)).toBe('CHF\u00a04.80');
  });
});

describe('shopCurrencyOf', () => {
  const info = (p: Partial<ShopInfo>) => p as ShopInfo;
  it('old payload without descriptor yields the currency code', () => {
    expect(shopCurrencyOf(info({ currency: 'CHF' }))).toBe('CHF');
  });
  it('new payload yields the descriptor', () => {
    expect(shopCurrencyOf(info({ currency: 'CHF', currencyDefinition: CHF }))).toBe(CHF);
  });
  it('empty currency or no data yields EUR', () => {
    expect(shopCurrencyOf(info({ currency: '' }))).toBe('EUR');
    expect(shopCurrencyOf(undefined)).toBe('EUR');
  });
});
