// Runs once when the logged-in app loads: asks the API to create any transactions
// from recurring rules (rent, salary...) that have come due since the last visit.
import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { generateDueTransactions } from '../../api/recurring';

export function useGenerateDueTransactions() {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: generateDueTransactions,
    onSuccess: (result) => {
      // New transactions change lists, totals and charts: refetch whatever is cached.
      if (result.createdCount > 0) {
        void queryClient.invalidateQueries();
      }
    },
    // If it fails, nothing breaks: the next page load tries again.
  });

  // In development, React's StrictMode runs effects twice, so this may fire twice.
  // That is harmless because the endpoint is idempotent.
  useEffect(() => {
    mutate();
  }, [mutate]);
}
