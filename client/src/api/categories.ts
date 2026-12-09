// Category endpoints (/api/categories).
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

export type CreateCategoryInput = { name: string; type: TransactionType; color: string };

// The type can't change after creation: the category's transactions all have that type.
export type UpdateCategoryInput = { name: string; color: string };

export async function createCategory(input: CreateCategoryInput): Promise<Category> {
  const data = await apiRequest<{ category: Category }>('/api/categories', {
    method: 'POST',
    body: input,
  });
  return data.category;
}

export async function updateCategory(id: number, input: UpdateCategoryInput): Promise<Category> {
  const data = await apiRequest<{ category: Category }>(`/api/categories/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return data.category;
}

// Fails with 409 if transactions or recurring rules still use the category.
export async function deleteCategory(id: number): Promise<void> {
  await apiRequest<void>(`/api/categories/${id}`, { method: 'DELETE' });
}
