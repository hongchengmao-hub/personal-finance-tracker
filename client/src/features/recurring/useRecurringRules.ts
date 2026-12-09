// TanStack Query hooks for recurring rules.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRecurringRule,
  deleteRecurringRule,
  generateDueTransactions,
  listRecurringRules,
  updateRecurringRule,
  type CreateRecurringRuleInput,
  type UpdateRecurringRuleInput,
} from '../../api/recurring';
import { refreshMoneyData } from '../../lib/queryClient';

const recurringKey = ['recurring'];

export function useRecurringRules() {
  return useQuery({ queryKey: recurringKey, queryFn: listRecurringRules });
}

export function useCreateRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateRecurringRuleInput) => {
      const rule = await createRecurringRule(input);
      // The server only creates due transactions when asked. Ask now, so a rule that
      // starts today (or earlier) shows up in Transactions straight away.
      await generateDueTransactions();
      return rule;
    },
    // New transactions may exist now, which changes lists, budgets and totals.
    onSuccess: () => refreshMoneyData(queryClient),
  });
}

export function useUpdateRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateRecurringRuleInput }) =>
      updateRecurringRule(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recurringKey }),
  });
}

export function useDeleteRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteRecurringRule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recurringKey }),
  });
}
