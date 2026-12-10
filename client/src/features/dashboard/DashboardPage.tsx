import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { MonthPicker } from '../../components/MonthPicker';
import { formatMonth } from '../../lib/dates';
import { useMonthParam } from '../../lib/useMonthParam';
import { useCurrentUser } from '../auth/useAuth';
import { useBudgetStatus } from '../budgets/useBudgets';
import { useRecurringRules } from '../recurring/useRecurringRules';
import { TransactionForm } from '../transactions/TransactionForm';
import { BudgetMeters } from './BudgetMeters';
import { DashboardCard } from './DashboardCard';
import { SpendingBreakdown } from './SpendingBreakdown';
import { SummaryTiles } from './SummaryTiles';
import { TrendChart } from './TrendChart';
import { UpcomingBills } from './UpcomingBills';
import { useCategoryTotals, useMonthlySummary, useTrend } from './useInsights';

function greetingForHour(hour: number): string {
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

const cardLinkClass = 'text-sm font-semibold text-spruce hover:underline';

// The home page: one month at a glance. Each card fetches its own data, so the
// requests run in parallel and a slow one doesn't hold up the rest.
export function DashboardPage() {
  const { data: user } = useCurrentUser();
  const [month, setMonth] = useMonthParam();
  const [isAdding, setIsAdding] = useState(false);

  const summaryQuery = useMonthlySummary(month);
  const trendQuery = useTrend(month);
  const categoryQuery = useCategoryTotals(month);
  const budgetQuery = useBudgetStatus(month);
  const recurringQuery = useRecurringRules();

  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {greetingForHour(new Date().getHours())}, {firstName}
          </h1>
          <p className="mt-1 text-ink-muted">
            Here’s where your money went in {formatMonth(month)}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthPicker month={month} onChange={setMonth} />
          <Button onClick={() => setIsAdding(true)}>
            <Icon name="plus" className="size-4" />
            Add transaction
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {summaryQuery.data ? (
          <div className={summaryQuery.isPlaceholderData ? 'opacity-60' : undefined}>
            <SummaryTiles summary={summaryQuery.data} budgets={budgetQuery.data} />
          </div>
        ) : (
          <DashboardCard
            title="This month"
            isPending={summaryQuery.isPending}
            isError={summaryQuery.isError}
            onRetry={() => void summaryQuery.refetch()}
          >
            {null}
          </DashboardCard>
        )}

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <DashboardCard
            title="Income and spending"
            isPending={trendQuery.isPending}
            isError={trendQuery.isError}
            onRetry={() => void trendQuery.refetch()}
            isRefreshing={trendQuery.isPlaceholderData}
          >
            <TrendChart points={trendQuery.data ?? []} />
          </DashboardCard>

          <DashboardCard
            title="Budgets"
            action={
              <Link to="/budgets" className={cardLinkClass}>
                Manage
              </Link>
            }
            isPending={budgetQuery.isPending}
            isError={budgetQuery.isError}
            onRetry={() => void budgetQuery.refetch()}
            isRefreshing={budgetQuery.isPlaceholderData}
          >
            <BudgetMeters budgets={budgetQuery.data ?? []} />
          </DashboardCard>
        </div>

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <DashboardCard
            title="Where the money went"
            action={
              <Link to="/transactions?type=EXPENSE" className={cardLinkClass}>
                See all
              </Link>
            }
            isPending={categoryQuery.isPending}
            isError={categoryQuery.isError}
            onRetry={() => void categoryQuery.refetch()}
            isRefreshing={categoryQuery.isPlaceholderData}
          >
            <SpendingBreakdown totals={categoryQuery.data ?? []} />
          </DashboardCard>

          <DashboardCard
            title="Upcoming bills"
            action={
              <Link to="/recurring" className={cardLinkClass}>
                Recurring
              </Link>
            }
            isPending={recurringQuery.isPending}
            isError={recurringQuery.isError}
            onRetry={() => void recurringQuery.refetch()}
          >
            <UpcomingBills rules={recurringQuery.data ?? []} />
          </DashboardCard>
        </div>
      </div>

      <Dialog open={isAdding} onClose={() => setIsAdding(false)} title="Add transaction">
        {/* Saving refreshes every 'insights' query, so the cards update by themselves. */}
        <TransactionForm onDone={() => setIsAdding(false)} />
      </Dialog>
    </>
  );
}
