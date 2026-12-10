import { useState } from 'react';
import type { BudgetStatus } from '../../api/budgets';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { MonthPicker } from '../../components/MonthPicker';
import { PageHeader } from '../../components/PageHeader';
import { RowActions } from '../../components/RowActions';
import { formatCents } from '../../lib/money';
import { useMonthParam } from '../../lib/useMonthParam';
import { BudgetForm } from './BudgetForm';
import { BudgetProgress } from './BudgetProgress';
import { useBudgetStatus, useDeleteBudget } from './useBudgets';

type OpenDialog =
  | { kind: 'none' }
  | { kind: 'form'; budget?: BudgetStatus }
  | { kind: 'delete'; budget: BudgetStatus };

export function BudgetsPage() {
  const [month, setMonth] = useMonthParam();
  const statusQuery = useBudgetStatus(month);
  const deleteMutation = useDeleteBudget();
  const [openDialog, setOpenDialog] = useState<OpenDialog>({ kind: 'none' });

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

      <div className="mt-6">
        <MonthPicker month={month} onChange={setMonth} />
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
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule py-4 first:border-t-0 first:pt-0 last:pb-0">
      <BudgetProgress budget={budget} className="min-w-0 flex-1 basis-60" />
      <RowActions label={`${budget.category.name} budget`} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}
