import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { BudgetStatus } from '../../api/budgets';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { RowActions } from '../../components/RowActions';
import { currentMonth, formatMonth, shiftMonth } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { BudgetForm } from './BudgetForm';
import { useBudgetStatus, useDeleteBudget } from './useBudgets';

type OpenDialog =
  | { kind: 'none' }
  | { kind: 'form'; budget?: BudgetStatus }
  | { kind: 'delete'; budget: BudgetStatus };

// The month lives in the URL (?month=2026-11), like the transaction filters.
// Anything that isn't a valid "YYYY-MM" falls back to this month.
function readMonth(params: URLSearchParams): string {
  const month = params.get('month');
  if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return month;
  }
  return currentMonth();
}

export function BudgetsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const month = readMonth(searchParams);
  const statusQuery = useBudgetStatus(month);
  const deleteMutation = useDeleteBudget();
  const [openDialog, setOpenDialog] = useState<OpenDialog>({ kind: 'none' });

  function goToMonth(newMonth: string) {
    setSearchParams(newMonth === currentMonth() ? {} : { month: newMonth });
  }

  function closeDialog() {
    setOpenDialog({ kind: 'none' });
    deleteMutation.reset();
  }

  const budgets = statusQuery.data ?? [];
  const budgetedCategoryIds = [];
  for (const budget of budgets) {
    budgetedCategoryIds.push(budget.categoryId);
  }
  const deleting = openDialog.kind === 'delete' ? openDialog.budget : null;

  return (
    <>
      <PageHeader
        title="Budgets"
        description="Monthly spending limits per category."
        action={
          <Button onClick={() => setOpenDialog({ kind: 'form' })}>
            <Icon name="plus" className="size-4" />
            Set budget
          </Button>
        }
      />

      <div className="mt-6 flex items-center gap-2">
        <Button variant="quiet" onClick={() => goToMonth(shiftMonth(month, -1))}>
          Previous
        </Button>
        {/* aria-live: screen readers announce the new month when it changes. */}
        <p aria-live="polite" className="min-w-40 text-center font-semibold">
          {formatMonth(month)}
        </p>
        <Button variant="quiet" onClick={() => goToMonth(shiftMonth(month, 1))}>
          Next
        </Button>
      </div>

      {statusQuery.isPending && <p className="mt-6 text-ink-muted">Loading budgets…</p>}

      {statusQuery.isError && (
        <Card className="mt-4 text-center">
          <p className="text-ink-muted">Couldn’t load your budgets.</p>
          <Button variant="quiet" onClick={() => void statusQuery.refetch()} className="mt-3">
            Try again
          </Button>
        </Card>
      )}

      {statusQuery.isSuccess && budgets.length === 0 && (
        <Card className="mt-4 py-10 text-center">
          <p className="font-medium">No budgets yet.</p>
          <p className="mt-1 text-ink-muted">
            Set a monthly limit on a spending category to see how much is left.
          </p>
          <Button onClick={() => setOpenDialog({ kind: 'form' })} className="mt-4">
            Set budget
          </Button>
        </Card>
      )}

      {budgets.length > 0 && (
        <div className={statusQuery.isPlaceholderData ? 'opacity-60' : undefined}>
          <BudgetSummary budgets={budgets} />
          <Card className="mt-4">
            <ul>
              {budgets.map((budget) => (
                <BudgetRow
                  key={budget.categoryId}
                  budget={budget}
                  onEdit={() => setOpenDialog({ kind: 'form', budget })}
                  onDelete={() => setOpenDialog({ kind: 'delete', budget })}
                />
              ))}
            </ul>
          </Card>
        </div>
      )}

      <Dialog
        open={openDialog.kind === 'form'}
        onClose={closeDialog}
        title={openDialog.kind === 'form' && openDialog.budget ? 'Change budget' : 'Set budget'}
      >
        {openDialog.kind === 'form' && (
          <BudgetForm
            budget={openDialog.budget}
            budgetedCategoryIds={budgetedCategoryIds}
            onDone={closeDialog}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Remove budget?"
        message={`The limit on “${deleting?.category.name}” will be removed. Its transactions stay.`}
        confirmLabel="Remove"
        onConfirm={() =>
          deleting && deleteMutation.mutate(deleting.categoryId, { onSuccess: closeDialog })
        }
        onCancel={closeDialog}
        isPending={deleteMutation.isPending}
        error={deleteMutation.error?.message}
      />
    </>
  );
}

// Totals across all budgets: budgeted, spent, and what's left.
function BudgetSummary({ budgets }: { budgets: BudgetStatus[] }) {
  let limitCents = 0;
  let spentCents = 0;
  for (const budget of budgets) {
    limitCents += budget.monthlyLimitCents;
    spentCents += budget.spentCents;
  }
  const leftCents = limitCents - spentCents;

  const items = [
    { label: 'Budgeted', value: formatCents(limitCents) },
    { label: 'Spent', value: formatCents(spentCents) },
    {
      label: leftCents < 0 ? 'Over budget' : 'Left',
      value: formatCents(Math.abs(leftCents)),
      isBad: leftCents < 0,
    },
  ];

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <Card key={item.label}>
          <p className="text-ink-muted">{item.label}</p>
          <p className={`mt-2 font-mono text-2xl tabular-nums ${item.isBad ? 'text-brick' : ''}`}>
            {item.value}
          </p>
        </Card>
      ))}
    </div>
  );
}

type BudgetRowProps = {
  budget: BudgetStatus;
  onEdit: () => void;
  onDelete: () => void;
};

function BudgetRow({ budget, onEdit, onDelete }: BudgetRowProps) {
  // The bar stops at full; the text says how far over it went.
  const barWidth = Math.min(budget.percentUsed, 100);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-60">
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
      <RowActions label={`${budget.category.name} budget`} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}
