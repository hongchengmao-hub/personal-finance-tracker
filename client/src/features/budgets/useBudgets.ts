// TanStack Query hooks for budgets.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteBudget, getBudgetStatus, setBudget } from '../../api/budgets';

// Every budget key starts with 'budgets', so changing a transaction (which
// invalidates ['budgets']) refreshes the spent amounts for every cached month.
const budgetsKey = ['budgets'];

// Each budget with what was spent against it in `month` ("YYYY-MM").
export function useBudgetStatus(month: string) {
  return useQuery({
    queryKey: [...budgetsKey, 'status', month],
    queryFn: () => getBudgetStatus(month),
    // Keep the previous month on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useSetBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, limitCents }: { categoryId: number; limitCents: number }) =>
      setBudget(categoryId, limitCents),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetsKey }),
  });
}

export function useDeleteBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: number) => deleteBudget(categoryId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetsKey }),
  });
}
