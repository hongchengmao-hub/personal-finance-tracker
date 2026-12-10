// TanStack Query hooks for the dashboard's numbers. Every key starts with 'insights',
// which refreshMoneyData() invalidates after any transaction change.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getCategoryTotals, getMonthlySummary, getTrend } from '../../api/insights';

// How many months the trend chart shows, ending with the selected month.
export const TREND_MONTHS = 6;

export function useMonthlySummary(month: string) {
  return useQuery({
    queryKey: ['insights', 'summary', month],
    queryFn: () => getMonthlySummary(month),
    placeholderData: keepPreviousData,
  });
}

export function useCategoryTotals(month: string) {
  return useQuery({
    queryKey: ['insights', 'by-category', month],
    queryFn: () => getCategoryTotals(month),
    placeholderData: keepPreviousData,
  });
}

export function useTrend(month: string) {
  return useQuery({
    queryKey: ['insights', 'trend', month, TREND_MONTHS],
    queryFn: () => getTrend(month, TREND_MONTHS),
    placeholderData: keepPreviousData,
  });
}
