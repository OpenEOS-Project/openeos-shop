import { describe, expect, it } from 'vitest';
import vectors from './rounding-vectors.json';
import { formatMoney } from './format-money';
import { formatPrice } from '../format';
import { roundToStep } from './rounding';
import type { CurrencyDefinition } from './types';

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

describe('roundToStep', () => {
  it.each(vectors.roundToStep)('roundToStep(%s, %s) = %s', (amount, step, expected) => {
    expect(roundToStep(amount, step)).toBe(expected);
  });
});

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
  it('descriptor delegates to formatMoney', () => {
    expect(formatPrice(12.5, CHF)).toBe('CHF 12.50');
    expect(formatPrice(1234.5, EUR)).toBe('1.234,50 €');
  });
});
