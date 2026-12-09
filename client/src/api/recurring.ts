// Recurring rule endpoints (/api/recurring). Types mirror what the API returns.
import type { Category, TransactionType } from './categories';
import { apiRequest } from './client';

export const FREQUENCIES = ['WEEKLY', 'MONTHLY', 'YEARLY'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export type RecurringRule = {
  id: number;
  type: TransactionType;
  amountCents: number;
  description: string;
  frequency: Frequency;
  startDate: string; // "YYYY-MM-DD"
  nextDueDate: string;
  endDate: string | null; // null = repeats forever
  isActive: boolean; // false = paused
  category: Pick<Category, 'id' | 'name' | 'color'>;
};

export type CreateRecurringRuleInput = {
  description: string;
  amountCents: number;
  categoryId: number;
  frequency: Frequency;
  startDate: string;
  endDate: string | null;
};

// The schedule (frequency, start date) can't change after creation: the server
// works out every due date from it. Everything else can.
export type UpdateRecurringRuleInput = Partial<{
  description: string;
  amountCents: number;
  categoryId: number;
  endDate: string | null;
  isActive: boolean;
}>;

export async function listRecurringRules(): Promise<RecurringRule[]> {
  const data = await apiRequest<{ rules: RecurringRule[] }>('/api/recurring');
  return data.rules;
}

export async function createRecurringRule(input: CreateRecurringRuleInput): Promise<RecurringRule> {
  const data = await apiRequest<{ rule: RecurringRule }>('/api/recurring', {
    method: 'POST',
    body: input,
  });
  return data.rule;
}

export async function updateRecurringRule(
  id: number,
  input: UpdateRecurringRuleInput,
): Promise<RecurringRule> {
  const data = await apiRequest<{ rule: RecurringRule }>(`/api/recurring/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return data.rule;
}

// Transactions the rule already created are kept; they just lose the link to it.
export async function deleteRecurringRule(id: number): Promise<void> {
  await apiRequest<void>(`/api/recurring/${id}`, { method: 'DELETE' });
}

// Creates any transactions from recurring rules that have come due. Safe to call
// any number of times: the API never creates the same occurrence twice.
export async function generateDueTransactions(): Promise<{ createdCount: number }> {
  return apiRequest<{ createdCount: number }>('/api/recurring/generate', { method: 'POST' });
}
