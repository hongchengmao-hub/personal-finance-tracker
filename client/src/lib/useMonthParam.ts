// The month a page shows, kept in the URL (?month=2026-11) so a refresh or a shared
// link keeps it. No ?month means this month, which keeps the usual URL short.
import { useSearchParams } from 'react-router';
import { currentMonth } from './dates';

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function useMonthParam(): [string, (month: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams();

  const fromUrl = searchParams.get('month');
  // Anything that isn't a valid "YYYY-MM" falls back to this month.
  const month = fromUrl && MONTH_PATTERN.test(fromUrl) ? fromUrl : currentMonth();

  function setMonth(newMonth: string) {
    setSearchParams(newMonth === currentMonth() ? {} : { month: newMonth });
  }

  return [month, setMonth];
}
