// Recurring rule endpoints (/api/recurring). The rest are added with the recurring UI (M13).
import { apiRequest } from './client';

// Creates any transactions from recurring rules that have come due. Safe to call
// any number of times: the API never creates the same occurrence twice.
export async function generateDueTransactions(): Promise<{ createdCount: number }> {
  return apiRequest<{ createdCount: number }>('/api/recurring/generate', { method: 'POST' });
}
