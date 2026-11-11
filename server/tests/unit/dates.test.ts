// Unit tests for the calendar date helpers.
import { describe, expect, it } from 'vitest';
import type { Frequency } from '../../src/generated/prisma/enums.js';
import {
  formatDateOnly,
  getMonthRange,
  getNextOccurrence,
  parseDateOnly,
  shiftMonth,
} from '../../src/utils/dates.js';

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

describe('getNextOccurrence', () => {
  // Follows a rule from its start date and returns the first `count` occurrences.
  function occurrences(startDate: string, frequency: Frequency, count: number): string[] {
    const start = parseDateOnly(startDate);
    const anchorDay = start.getUTCDate();
    const dates = [];
    let current = start;
    for (let i = 0; i < count; i++) {
      dates.push(formatDateOnly(current));
      current = getNextOccurrence(current, frequency, anchorDay);
    }
    return dates;
  }

  it('adds 7 days for weekly rules, across a month end', () => {
    expect(occurrences('2026-01-28', 'WEEKLY', 3)).toEqual([
      '2026-01-28',
      '2026-02-04',
      '2026-02-11',
    ]);
  });

  it('keeps a monthly rule on the 31st, using the last day of shorter months', () => {
    expect(occurrences('2026-01-31', 'MONTHLY', 5)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
  });

  it('moves a monthly rule from December into January', () => {
    expect(occurrences('2026-12-15', 'MONTHLY', 2)).toEqual(['2026-12-15', '2027-01-15']);
  });

  it('puts a yearly Feb 29 rule on Feb 28, and back on Feb 29 in leap years', () => {
    expect(occurrences('2028-02-29', 'YEARLY', 5)).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
  });
});

describe('shiftMonth', () => {
  it('moves forward and back across year boundaries', () => {
    expect(shiftMonth('2026-11', -11)).toBe('2025-12');
    expect(shiftMonth('2026-11', 2)).toBe('2027-01');
    expect(shiftMonth('2026-03', 0)).toBe('2026-03');
  });
});
