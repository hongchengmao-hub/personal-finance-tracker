import { useState } from 'react';
import type { RecurringRule } from '../../api/recurring';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { RowActions } from '../../components/RowActions';
import { SignedAmount } from '../../components/SignedAmount';
import { formatDate } from '../../lib/dates';
import { FREQUENCY_LABELS } from './frequencyLabels';
import { RecurringForm } from './RecurringForm';
import {
  useDeleteRecurringRule,
  useRecurringRules,
  useUpdateRecurringRule,
} from './useRecurringRules';

type OpenDialog =
  | { kind: 'none' }
  | { kind: 'form'; rule?: RecurringRule }
  | { kind: 'delete'; rule: RecurringRule };

// A rule has ended once its next date would fall after its end date.
function hasEnded(rule: RecurringRule): boolean {
  return rule.endDate !== null && rule.nextDueDate > rule.endDate;
}

export function RecurringPage() {
  const rulesQuery = useRecurringRules();
  const updateMutation = useUpdateRecurringRule();
  const deleteMutation = useDeleteRecurringRule();
  const [openDialog, setOpenDialog] = useState<OpenDialog>({ kind: 'none' });

  function closeDialog() {
    setOpenDialog({ kind: 'none' });
    deleteMutation.reset();
  }

  function togglePaused(rule: RecurringRule) {
    updateMutation.mutate({ id: rule.id, input: { isActive: !rule.isActive } });
  }

  const deleting = openDialog.kind === 'delete' ? openDialog.rule : null;

  return (
    <>
      <PageHeader
        title="Recurring"
        description="Rent, subscriptions and paychecks that repeat on a schedule."
        action={
          <Button onClick={() => setOpenDialog({ kind: 'form' })}>
            <Icon name="plus" className="size-4" />
            Add recurring
          </Button>
        }
      />

      <Card className="mt-6">
        {rulesQuery.isPending && (
          <p className="py-8 text-center text-ink-muted">Loading recurring items…</p>
        )}

        {rulesQuery.isError && (
          <div className="py-8 text-center">
            <p className="text-ink-muted">Couldn’t load your recurring items.</p>
            <Button variant="quiet" onClick={() => void rulesQuery.refetch()} className="mt-3">
              Try again
            </Button>
          </div>
        )}

        {rulesQuery.data?.length === 0 && (
          <div className="py-8 text-center">
            <p className="font-medium">Nothing repeats yet.</p>
            <p className="mt-1 text-ink-muted">
              Add rent, a subscription or your paycheck, and it’s recorded for you each time it’s
              due.
            </p>
            <Button onClick={() => setOpenDialog({ kind: 'form' })} className="mt-4">
              Add recurring
            </Button>
          </div>
        )}

        {rulesQuery.data && rulesQuery.data.length > 0 && (
          <RecurringTable
            rules={rulesQuery.data}
            onTogglePaused={togglePaused}
            onEdit={(rule) => setOpenDialog({ kind: 'form', rule })}
            onDelete={(rule) => setOpenDialog({ kind: 'delete', rule })}
          />
        )}
      </Card>

      <Dialog
        open={openDialog.kind === 'form'}
        onClose={closeDialog}
        title={openDialog.kind === 'form' && openDialog.rule ? 'Edit recurring' : 'Add recurring'}
      >
        {openDialog.kind === 'form' && (
          <RecurringForm rule={openDialog.rule} onDone={closeDialog} />
        )}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete recurring item?"
        message={`“${deleting?.description}” will stop repeating. Transactions it already added are kept.`}
        confirmLabel="Delete"
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id, { onSuccess: closeDialog })}
        onCancel={closeDialog}
        isPending={deleteMutation.isPending}
        error={deleteMutation.error?.message}
      />
    </>
  );
}

type RecurringTableProps = {
  rules: RecurringRule[];
  onTogglePaused: (rule: RecurringRule) => void;
  onEdit: (rule: RecurringRule) => void;
  onDelete: (rule: RecurringRule) => void;
};

function RecurringTable({ rules, onTogglePaused, onEdit, onDelete }: RecurringTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] text-sm">
        <thead>
          <tr className="text-left text-ink-muted">
            <th className="pb-3 pr-4 font-normal">Description</th>
            <th className="pb-3 pr-4 font-normal">Repeats</th>
            <th className="pb-3 pr-4 font-normal">Next</th>
            <th className="pb-3 pr-4 text-right font-normal">Amount</th>
            <th className="pb-3 font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rules.map((rule) => {
            const ended = hasEnded(rule);
            return (
              <tr
                key={rule.id}
                className={`border-t border-rule ${rule.isActive && !ended ? '' : 'text-ink-muted'}`}
              >
                <td className="py-3 pr-4">
                  <p className="font-medium">{rule.description}</p>
                  <p className="flex items-center gap-1.5 text-ink-muted">
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: rule.category.color }}
                    />
                    {rule.category.name}
                  </p>
                </td>
                <td className="py-3 pr-4">{FREQUENCY_LABELS[rule.frequency]}</td>
                <td className="py-3 pr-4 whitespace-nowrap">
                  {ended ? 'Ended' : rule.isActive ? formatDate(rule.nextDueDate) : 'Paused'}
                </td>
                <td className="py-3 pr-4 text-right whitespace-nowrap">
                  <SignedAmount type={rule.type} cents={rule.amountCents} />
                </td>
                <td className="py-1 text-right whitespace-nowrap">
                  {!ended && (
                    <Button
                      variant="quiet"
                      onClick={() => onTogglePaused(rule)}
                      aria-label={`${rule.isActive ? 'Pause' : 'Resume'} ${rule.description}`}
                    >
                      {rule.isActive ? 'Pause' : 'Resume'}
                    </Button>
                  )}
                  <RowActions
                    label={rule.description}
                    onEdit={() => onEdit(rule)}
                    onDelete={() => onDelete(rule)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
