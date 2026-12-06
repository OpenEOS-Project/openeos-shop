// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PaymentMethods, showTwint } from './payment-methods';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('showTwint', () => {
  it('is true for CH with flag "true"', () => {
    expect(showTwint('CH', 'true')).toBe(true);
  });
  it('is false without flag', () => {
    expect(showTwint('CH', undefined)).toBe(false);
  });
  it('is false for other countries', () => {
    expect(showTwint('DE', 'true')).toBe(false);
    expect(showTwint(null, 'true')).toBe(false);
  });
});

describe('PaymentMethods TWINT badge', () => {
  it('renders the TWINT badge for CH with flag set', () => {
    vi.stubEnv('NEXT_PUBLIC_SHOW_TWINT_BADGE', 'true');
    render(<PaymentMethods organizationCountry="CH" />);
    expect(screen.getByLabelText('TWINT')).toBeTruthy();
  });
  it('does not render the badge without flag', () => {
    vi.stubEnv('NEXT_PUBLIC_SHOW_TWINT_BADGE', '');
    render(<PaymentMethods organizationCountry="CH" />);
    expect(screen.queryByLabelText('TWINT')).toBeNull();
  });
  it('does not render the badge for non-CH with flag set', () => {
    vi.stubEnv('NEXT_PUBLIC_SHOW_TWINT_BADGE', 'true');
    render(<PaymentMethods organizationCountry="DE" />);
    expect(screen.queryByLabelText('TWINT')).toBeNull();
  });
  it('renders nothing when the TWINT image fails to load', () => {
    vi.stubEnv('NEXT_PUBLIC_SHOW_TWINT_BADGE', 'true');
    const { container } = render(<PaymentMethods organizationCountry="CH" />);
    const img = container.querySelector('img[src="/payment/twint.svg"]');
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(screen.queryByLabelText('TWINT')).toBeNull();
  });
});
