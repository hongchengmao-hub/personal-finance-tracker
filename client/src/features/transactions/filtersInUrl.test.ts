import { describe, expect, it } from 'vitest';
import { readFilters, writeFilters } from './filtersInUrl';

describe('readFilters', () => {
  it('reads every filter from the URL', () => {
    const params = new URLSearchParams(
      'page=3&sort=amount_desc&type=EXPENSE&categoryId=7&from=2026-11-01&to=2026-11-30',
    );

    expect(readFilters(params)).toEqual({
      page: 3,
      sort: 'amount_desc',
      type: 'EXPENSE',
      categoryId: 7,
      from: '2026-11-01',
      to: '2026-11-30',
    });
  });

  it('uses the defaults for missing or invalid values instead of failing', () => {
    const params = new URLSearchParams('page=banana&sort=random&type=GIFT&from=yesterday');

    expect(readFilters(params)).toEqual({ page: 1, sort: 'date_desc' });
  });
});

describe('writeFilters', () => {
  it('leaves defaults out of the URL', () => {
    expect(writeFilters({ page: 1, sort: 'date_desc' }).toString()).toBe('');
  });

  it('round-trips through readFilters', () => {
    const filters = { page: 2, sort: 'date_asc' as const, type: 'INCOME' as const };

    expect(readFilters(writeFilters(filters))).toEqual(filters);
  });
});
