// The list's filters live in the URL (?type=EXPENSE&page=2), not in React state.
// So a refresh keeps them, the Back button undoes a filter change, and a link to
// a filtered list can be bookmarked or shared.
import { z } from 'zod';
import { TRANSACTION_SORTS, type TransactionFilters } from '../../api/transactions';

// Anyone can type anything into a URL. `.catch()` turns a bad value into the
// default instead of an error, so ?page=banana just shows page 1.
const filtersSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  sort: z.enum(TRANSACTION_SORTS).catch('date_desc'),
  type: z.enum(['EXPENSE', 'INCOME']).optional().catch(undefined),
  categoryId: z.coerce.number().int().positive().optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

export function readFilters(params: URLSearchParams): TransactionFilters {
  return filtersSchema.parse({
    page: params.get('page') ?? undefined,
    sort: params.get('sort') ?? undefined,
    type: params.get('type') ?? undefined,
    categoryId: params.get('categoryId') ?? undefined,
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
  });
}

// The reverse: filters -> URL params. Defaults are left out to keep URLs short.
export function writeFilters(filters: TransactionFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }
  if (filters.sort !== 'date_desc') {
    params.set('sort', filters.sort);
  }
  if (filters.type) {
    params.set('type', filters.type);
  }
  if (filters.categoryId) {
    params.set('categoryId', String(filters.categoryId));
  }
  if (filters.from) {
    params.set('from', filters.from);
  }
  if (filters.to) {
    params.set('to', filters.to);
  }
  return params;
}

// True when anything narrows the list (sorting and paging don't count).
export function hasActiveFilters(filters: TransactionFilters): boolean {
  return Boolean(filters.type || filters.categoryId || filters.from || filters.to);
}
