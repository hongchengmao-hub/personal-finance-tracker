// Dashboard endpoints (/api/insights). The server does the adding up (in SQL), so the
// browser downloads a few totals instead of every transaction.
import type { TransactionType } from './categories';
import { apiRequest } from './client';

export type MonthlySummary = {
  month: string;
  incomeCents: number;
  expenseCents: number;
  netCashFlowCents: number;
  savingsRatePercent: number | null; // null when there was no income
  previousMonth: { month: string; incomeCents: number; expenseCents: number };
  expenseChangePercent: number | null; // null when last month had no spending
  recurringMonthly: { incomeCents: number; expenseCents: number };
};

export type CategoryTotal = {
  categoryId: number;
  name: string;
  color: string;
  totalCents: number;
  percent: number; // share of the month's total, e.g. 62.5
};

export type TrendPoint = {
  month: string; // "YYYY-MM"
  incomeCents: number;
  expenseCents: number;
  netCents: number;
};

export async function getMonthlySummary(month: string): Promise<MonthlySummary> {
  return apiRequest<MonthlySummary>(`/api/insights/summary?month=${month}`);
}

export async function getCategoryTotals(
  month: string,
  type: TransactionType = 'EXPENSE',
): Promise<CategoryTotal[]> {
  const data = await apiRequest<{ categories: CategoryTotal[] }>(
    `/api/insights/by-category?month=${month}&type=${type}`,
  );
  return data.categories;
}

// One point per month for the `months` months ending with `endMonth`, empty months included.
export async function getTrend(endMonth: string, months: number): Promise<TrendPoint[]> {
  const data = await apiRequest<{ months: TrendPoint[] }>(
    `/api/insights/trend?months=${months}&endMonth=${endMonth}`,
  );
  return data.months;
}
