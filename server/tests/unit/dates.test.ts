// Unit tests for the calendar date helpers.
import { describe, expect, it } from 'vitest';
import { formatDateOnly, getMonthRange, parseDateOnly } from '../../src/utils/dates.js';

describe('parseDateOnly / formatDateOnly', () => {
  it('round-trips a date string', () => {
    expect(formatDateOnly(parseDateOnly('2026-02-28'))).toBe('2026-02-28');
  });
});

describe('getMonthRange', () => {
  it('returns the first day of the month and of the next month', () => {
    const { start, end } = getMonthRange('2026-11');

    expect(formatDateOnly(start)).toBe('2026-11-01');
    expect(formatDateOnly(end)).toBe('2026-12-01');
  });

  it('rolls December over into the next year', () => {
    const { end } = getMonthRange('2026-12');

    expect(formatDateOnly(end)).toBe('2027-01-01');
  });
});
