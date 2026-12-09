// TanStack Query keeps "server state": data that lives in the API and is cached here.
// Components ask for data with a key (e.g. ['auth', 'me']); the cache returns it
// instantly if fresh, fetches it if not, and shares one request between components.
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';

// Transactions feed budget totals, recurring "next due" dates and dashboard charts.
// After anything that adds, changes or removes transactions, refetch all of those.
// invalidateQueries only refetches queries that are on screen; the rest are marked
// stale and refetch when next used.
export function refreshMoneyData(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['transactions'] });
  void queryClient.invalidateQueries({ queryKey: ['budgets'] });
  void queryClient.invalidateQueries({ queryKey: ['recurring'] });
  void queryClient.invalidateQueries({ queryKey: ['insights'] });
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data counts as fresh for 30s, so moving between pages doesn't refetch everything.
        staleTime: 30_000,
        // Retry network blips and server errors, but not 4xx answers: asking again for
        // something that is invalid or not allowed gives the same answer.
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
            return false;
          }
          return failureCount < 2;
        },
      },
    },
  });
}
