import type { BudgetStatus } from '../../api/budgets';
import { formatCents } from '../../lib/money';

type BudgetProgressProps = {
  budget: BudgetStatus;
  className?: string;
};

// One budget as a meter: name, "spent of limit", a bar, and what's left (or over).
// Used on the Budgets page and on the dashboard.
export function BudgetProgress({ budget, className = '' }: BudgetProgressProps) {
  // The bar stops at full; the text says how far over it went.
  const barWidth = Math.min(budget.percentUsed, 100);

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-center gap-2 font-medium">
          <span
            aria-hidden="true"
            className="size-3 rounded-full"
            style={{ backgroundColor: budget.category.color }}
          />
          {budget.category.name}
        </p>
        <p className="font-mono text-sm tabular-nums">
          {formatCents(budget.spentCents)}{' '}
          <span className="text-ink-muted">of {formatCents(budget.monthlyLimitCents)}</span>
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={`${budget.category.name} budget used`}
        aria-valuenow={budget.percentUsed}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2 overflow-hidden rounded-full bg-subtle"
      >
        <div
          className={`h-full rounded-full ${budget.isOverBudget ? 'bg-brick' : 'bg-positive'}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
      <p className={`mt-1.5 text-sm ${budget.isOverBudget ? 'text-brick' : 'text-ink-muted'}`}>
        {budget.isOverBudget
          ? `${formatCents(-budget.remainingCents)} over (${budget.percentUsed}%)`
          : `${formatCents(budget.remainingCents)} left (${budget.percentUsed}% used)`}
      </p>
    </div>
  );
}
