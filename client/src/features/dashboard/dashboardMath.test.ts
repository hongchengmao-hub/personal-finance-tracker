import { describe, expect, it } from 'vitest';
import type { CategoryTotal } from '../../api/insights';
import type { RecurringRule } from '../../api/recurring';
import {
  changeTone,
  formatChange,
  percentChange,
  topSpendingParts,
  upcomingBills,
} from './dashboardMath';

describe('percentChange', () => {
  it('gives the rounded change in percent', () => {
    expect(percentChange(585000, 560000)).toBe(4);
    expect(percentChange(341260, 363000)).toBe(-6);
  });

  it('returns null when there is nothing to compare against', () => {
    expect(percentChange(5000, 0)).toBeNull();
  });
});

describe('changeTone', () => {
  it('treats more income as good and more spending as bad', () => {
    expect(changeTone(4, true)).toBe('good');
    expect(changeTone(4, false)).toBe('bad');
    expect(changeTone(-6, false)).toBe('good');
  });

  it('is neutral when nothing changed or there is no comparison', () => {
    expect(changeTone(0, true)).toBe('neutral');
    expect(changeTone(null, true)).toBe('neutral');
  });
});

describe('formatChange', () => {
  it('signs the number with + or a minus sign', () => {
    expect(formatChange(4)).toBe('+4%');
    expect(formatChange(-6)).toBe('−6%');
    expect(formatChange(7, ' pts')).toBe('+7 pts');
  });
});

function total(categoryId: number, totalCents: number, percent: number): CategoryTotal {
  return { categoryId, name: `Category ${categoryId}`, color: '#000000', totalCents, percent };
}

describe('topSpendingParts', () => {
  it('keeps up to six categories as they are', () => {
    const totals = [total(1, 600, 60), total(2, 400, 40)];

    expect(topSpendingParts(totals).map((part) => part.name)).toEqual(['Category 1', 'Category 2']);
  });

  it('folds everything after the top five into "Other"', () => {
    const totals = [];
    for (let id = 1; id <= 8; id++) {
      totals.push(total(id, 100, 12.5));
    }

    const parts = topSpendingParts(totals);

    expect(parts).toHaveLength(6);
    expect(parts[5]).toMatchObject({ name: 'Other', totalCents: 300, percent: 37.5 });
  });
});

function rule(overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id: 1,
    type: 'EXPENSE',
    amountCents: 1000,
    description: 'Bill',
    frequency: 'MONTHLY',
    startDate: '2026-01-01',
    nextDueDate: '2026-12-10',
    endDate: null,
    isActive: true,
    category: { id: 1, name: 'Housing', color: '#000000' },
    ...overrides,
  };
}

describe('upcomingBills', () => {
  it('lists active expense rules, soonest first', () => {
    const rules = [
      rule({ id: 1, nextDueDate: '2026-12-20' }),
      rule({ id: 2, nextDueDate: '2026-12-03' }),
      rule({ id: 3, type: 'INCOME' }),
      rule({ id: 4, isActive: false }),
      rule({ id: 5, endDate: '2026-06-30', nextDueDate: '2026-07-01' }),
    ];

    expect(upcomingBills(rules).map((bill) => bill.id)).toEqual([2, 1]);
  });
});
