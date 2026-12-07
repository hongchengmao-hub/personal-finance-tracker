// Transaction endpoints (/api/transactions). Types mirror what the API returns.
import type { Category, TransactionType } from './categories';
import { apiRequest } from './client';

export type Transaction = {
  id: number;
  type: TransactionType;
  amountCents: number;
  date: string; // "YYYY-MM-DD"
  description: string;
  note: string | null;
  recurringRuleId: number | null;
  category: Pick<Category, 'id' | 'name' | 'color'>;
  createdAt: string;
  updatedAt: string;
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type TransactionPage = {
  transactions: Transaction[];
  pagination: Pagination;
};

export const TRANSACTION_SORTS = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc'] as const;
export type TransactionSort = (typeof TRANSACTION_SORTS)[number];

// What the list can be filtered and sorted by. Unset fields mean "no filter".
export type TransactionFilters = {
  page: number;
  sort: TransactionSort;
  type?: TransactionType;
  categoryId?: number;
  from?: string;
  to?: string;
};

// What create and update send. There is no type: the server takes it from the category.
export type TransactionInput = {
  description: string;
  amountCents: number;
  date: string;
  categoryId: number;
  note: string | null;
};

export const PAGE_SIZE = 20;

export async function listTransactions(filters: TransactionFilters): Promise<TransactionPage> {
  // Only send the filters that are set: the server treats a missing one as "any".
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('limit', String(PAGE_SIZE));
  params.set('sort', filters.sort);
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
  return apiRequest<TransactionPage>(`/api/transactions?${params.toString()}`);
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  const data = await apiRequest<{ transaction: Transaction }>('/api/transactions', {
    method: 'POST',
    body: input,
  });
  return data.transaction;
}

export async function updateTransaction(id: number, input: TransactionInput): Promise<Transaction> {
  const data = await apiRequest<{ transaction: Transaction }>(`/api/transactions/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return data.transaction;
}

export async function deleteTransaction(id: number): Promise<void> {
  await apiRequest<void>(`/api/transactions/${id}`, { method: 'DELETE' });
}
