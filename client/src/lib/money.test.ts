import { describe, expect, it } from 'vitest';
import { centsToDollarInput, formatCents, parseDollarsToCents } from './money';

describe('formatCents', () => {
  it('formats cents as dollars with separators', () => {
    expect(formatCents(123456)).toBe('$1,234.56');
    expect(formatCents(5)).toBe('$0.05');
  });
});

describe('parseDollarsToCents', () => {
  it('reads whole and decimal amounts', () => {
    expect(parseDollarsToCents('12')).toBe(1200);
    expect(parseDollarsToCents('12.5')).toBe(1250);
    expect(parseDollarsToCents('12.05')).toBe(1205);
  });

  it('ignores $, commas and spaces', () => {
    expect(parseDollarsToCents(' $1,234.56 ')).toBe(123456);
  });

  it('has no floating point rounding errors', () => {
    // parseFloat('4.35') * 100 would give 434.99999999999994.
    expect(parseDollarsToCents('4.35')).toBe(435);
  });

  it('rejects anything that is not a plain amount', () => {
    expect(parseDollarsToCents('12.345')).toBeNull();
    expect(parseDollarsToCents('-5')).toBeNull();
    expect(parseDollarsToCents('abc')).toBeNull();
    expect(parseDollarsToCents('')).toBeNull();
  });
});

describe('centsToDollarInput', () => {
  it('gives the text to put back into the amount input', () => {
    expect(centsToDollarInput(1250)).toBe('12.50');
  });
});
