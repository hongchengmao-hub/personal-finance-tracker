import { useQuery } from '@tanstack/react-query';
import { listCategories } from '../../api/categories';

export const categoriesQueryKey = ['categories'];

// The user's categories. They rarely change, and several screens use them, so the
// cached list is shared: the filter bar and the form don't each fetch their own.
export function useCategories() {
  return useQuery({
    queryKey: categoriesQueryKey,
    queryFn: listCategories,
    staleTime: 5 * 60 * 1000,
  });
}
