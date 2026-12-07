// Category endpoints (/api/categories). M12 only needs the list, for the form's
// category picker and the filter bar; M13 adds create, edit and delete.
import { apiRequest } from './client';

export type TransactionType = 'EXPENSE' | 'INCOME';

export type Category = {
  id: number;
  name: string;
  type: TransactionType;
  color: string;
};

export async function listCategories(): Promise<Category[]> {
  const data = await apiRequest<{ categories: Category[] }>('/api/categories');
  return data.categories;
}
