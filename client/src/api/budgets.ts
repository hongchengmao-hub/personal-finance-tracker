// Budget endpoints (/api/budgets). A budget is a monthly spending limit on one
// expense category, so it is identified by its category id.
import type { Category } from './categories';
import { apiRequest } from './client';

export type BudgetStatus = {
  categoryId: number;
  monthlyLimitCents: number;
  category: Pick<Category, 'id' | 'name' | 'color'>;
  spentCents: number;
  remainingCents: number; // negative when over budget
  percentUsed: number; // rounded; can go above 100
  isOverBudget: boolean;
};

// Every budget with what was spent against it in `month` ("YYYY-MM").
export async function getBudgetStatus(month: string): Promise<BudgetStatus[]> {
  const data = await apiRequest<{ month: string; budgets: BudgetStatus[] }>(
    `/api/budgets/status?month=${month}`,
  );
  return data.budgets;
}

// Creates the budget, or changes its limit if the category already has one.
export async function setBudget(categoryId: number, monthlyLimitCents: number): Promise<void> {
  await apiRequest(`/api/budgets/${categoryId}`, {
    method: 'PUT',
    body: { monthlyLimitCents },
  });
}

export async function deleteBudget(categoryId: number): Promise<void> {
  await apiRequest<void>(`/api/budgets/${categoryId}`, { method: 'DELETE' });
}
