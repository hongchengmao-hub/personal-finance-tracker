// TanStack Query keeps "server state": data that lives in the API and is cached here.
// Components ask for data with a key (e.g. ['auth', 'me']); the cache returns it
// instantly if fresh, fetches it if not, and shares one request between components.
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';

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
