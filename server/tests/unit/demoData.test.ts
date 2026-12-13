// Unit tests for the demo data builder (no database).
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories.js';
import { buildDemoData } from '../../src/demo/demoData.js';
import { parseDateOnly } from '../../src/utils/dates.js';

const today = parseDateOnly('2026-12-13');

describe('buildDemoData', () => {
  it('gives the same data every time for the same day', () => {
    expect(buildDemoData(today)).toEqual(buildDemoData(today));
  });

  it('only uses dates from 12 months ago up to today', () => {
    const data = buildDemoData(today);
    const firstDay = parseDateOnly('2026-01-01');

    for (const transaction of data.transactions) {
      expect(transaction.date >= firstDay && transaction.date <= today).toBe(true);
    }
    for (const rule of data.recurringRules) {
      for (const date of rule.pastDates) {
        expect(date >= firstDay && date <= today).toBe(true);
      }
      // The next occurrence is still to come, so loading the app creates nothing extra.
      expect(rule.nextDueDate > today).toBe(true);
    }
  });

  it('uses positive whole-cent amounts and only the default categories', () => {
    const data = buildDemoData(today);
    const categoryNames = new Set<string>();
    for (const category of DEFAULT_CATEGORIES) {
      categoryNames.add(category.name);
    }

    for (const transaction of data.transactions) {
      expect(Number.isInteger(transaction.amountCents)).toBe(true);
      expect(transaction.amountCents).toBeGreaterThan(0);
      expect(categoryNames.has(transaction.categoryName)).toBe(true);
    }
    for (const rule of data.recurringRules) {
      expect(categoryNames.has(rule.categoryName)).toBe(true);
    }
  });

  it('pays the monthly rent once a month', () => {
    const rent = buildDemoData(today).recurringRules.find((rule) => rule.description === 'Rent');

    expect(rent?.pastDates).toHaveLength(12);
    expect(rent?.nextDueDate).toEqual(parseDateOnly('2027-01-01'));
  });
});
