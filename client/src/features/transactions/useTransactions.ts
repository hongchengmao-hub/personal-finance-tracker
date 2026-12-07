// TanStack Query hooks for transactions: one query for the list, and one mutation
// each for create, update and delete.
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
  type TransactionFilters,
  type TransactionInput,
  type TransactionPage,
} from '../../api/transactions';

// Every transaction query key starts with 'transactions', so one call to
// invalidateQueries({ queryKey: ['transactions'] }) refreshes every cached page.
const transactionsKey = ['transactions'];

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    // The filters are part of the key: each page/filter combination is cached
    // separately, and changing a filter fetches the matching list.
    queryKey: [...transactionsKey, filters],
    queryFn: () => listTransactions(filters),
    // While the next page loads, keep showing the current one instead of
    // flashing a loading state.
    placeholderData: keepPreviousData,
  });
}

// A changed transaction changes more than the list: budget totals and dashboard
// charts are built from transactions too, so refetch those as well.
function refreshAfterChange(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: transactionsKey });
  void queryClient.invalidateQueries({ queryKey: ['budgets'] });
  void queryClient.invalidateQueries({ queryKey: ['insights'] });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TransactionInput) => createTransaction(input),
    onSuccess: () => refreshAfterChange(queryClient),
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: TransactionInput }) =>
      updateTransaction(id, input),
    onSuccess: () => refreshAfterChange(queryClient),
  });
}

function withoutTransaction(page: TransactionPage, id: number): TransactionPage {
  const remaining = [];
  for (const transaction of page.transactions) {
    if (transaction.id !== id) {
      remaining.push(transaction);
    }
  }
  return { ...page, transactions: remaining };
}

// Delete is "optimistic": the row disappears at once, before the server answers.
// If the server then fails, the saved copy of the list is put back.
export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteTransaction(id),

    onMutate: async (id) => {
      // Stop any list fetch in flight, so it can't land and bring the row back.
      await queryClient.cancelQueries({ queryKey: transactionsKey });
      // Save every cached page as it is now, for the rollback.
      const savedPages = queryClient.getQueriesData<TransactionPage>({
        queryKey: transactionsKey,
      });
      queryClient.setQueriesData<TransactionPage>({ queryKey: transactionsKey }, (page) =>
        page ? withoutTransaction(page, id) : page,
      );
      // Whatever onMutate returns is handed to onError as `context`.
      return { savedPages };
    },

    onError: (_error, _id, context) => {
      const savedPages: [QueryKey, TransactionPage | undefined][] = context?.savedPages ?? [];
      for (const [queryKey, page] of savedPages) {
        queryClient.setQueryData(queryKey, page);
      }
    },

    // Success or failure, refetch so the list (and its totals) match the server.
    onSettled: () => refreshAfterChange(queryClient),
  });
}
