// TanStack Query hooks for categories: the shared list, plus create, update, delete.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from '../../api/categories';
import { refreshMoneyData } from '../../lib/queryClient';

export const categoriesQueryKey = ['categories'];

// The user's categories. They rarely change, and several screens use them, so the
// cached list is shared: the filter bar and the forms don't each fetch their own.
export function useCategories() {
  return useQuery({
    queryKey: categoriesQueryKey,
    queryFn: listCategories,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoriesQueryKey }),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateCategoryInput }) =>
      updateCategory(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesQueryKey });
      // Transactions, budgets and rules show the category's name and color too.
      refreshMoneyData(queryClient);
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesQueryKey });
      // Deleting a category also deletes its budget.
      refreshMoneyData(queryClient);
    },
  });
}
