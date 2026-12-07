import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Transaction, TransactionFilters } from '../../api/transactions';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Dialog } from '../../components/Dialog';
import { FormAlert } from '../../components/FormAlert';
import { Icon } from '../../components/Icon';
import { Pagination } from '../../components/Pagination';
import { hasActiveFilters, readFilters, writeFilters } from './filtersInUrl';
import { TransactionFilterBar } from './TransactionFilterBar';
import { TransactionForm } from './TransactionForm';
import { TransactionTable } from './TransactionTable';
import { useDeleteTransaction, useTransactions } from './useTransactions';

// Which dialog is open: none, the form (to add, or to edit one transaction), or the
// delete confirmation.
type OpenDialog =
  | { kind: 'none' }
  | { kind: 'form'; transaction?: Transaction }
  | { kind: 'delete'; transaction: Transaction };

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  const transactionsQuery = useTransactions(filters);
  const deleteMutation = useDeleteTransaction();
  const [openDialog, setOpenDialog] = useState<OpenDialog>({ kind: 'none' });

  // Any filter change goes back to page 1: page 4 of the old list may not exist.
  function changeFilters(changes: Partial<TransactionFilters>) {
    setSearchParams(writeFilters({ ...filters, page: 1, ...changes }));
  }

  function changePage(page: number) {
    setSearchParams(writeFilters({ ...filters, page }));
  }

  function clearFilters() {
    setSearchParams(writeFilters({ page: 1, sort: filters.sort }));
  }

  function confirmDelete(transaction: Transaction) {
    setOpenDialog({ kind: 'none' });
    // The row disappears right away (see useDeleteTransaction).
    deleteMutation.mutate(transaction.id);
  }

  const closeDialog = () => setOpenDialog({ kind: 'none' });
  const total = transactionsQuery.data?.pagination.total;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Transactions</h1>
          <p className="mt-1 text-ink-muted">
            {total === undefined ? 'Every expense and income entry.' : `${total} found`}
          </p>
        </div>
        <Button onClick={() => setOpenDialog({ kind: 'form' })}>
          <Icon name="plus" className="size-4" />
          Add transaction
        </Button>
      </div>

      <Card className="mt-6">
        <TransactionFilterBar filters={filters} onChange={changeFilters} onClear={clearFilters} />
      </Card>

      {deleteMutation.isError && (
        <div className="mt-4">
          <FormAlert message="Couldn’t delete that transaction, so it has been put back. Please try again." />
        </div>
      )}

      <Card className="mt-4">
        <TransactionList
          query={transactionsQuery}
          filtersActive={hasActiveFilters(filters)}
          onAdd={() => setOpenDialog({ kind: 'form' })}
          onClearFilters={clearFilters}
          onEdit={(transaction) => setOpenDialog({ kind: 'form', transaction })}
          onDelete={(transaction) => setOpenDialog({ kind: 'delete', transaction })}
          onPageChange={changePage}
        />
      </Card>

      <Dialog
        open={openDialog.kind === 'form'}
        onClose={closeDialog}
        title={
          openDialog.kind === 'form' && openDialog.transaction
            ? 'Edit transaction'
            : 'Add transaction'
        }
      >
        {openDialog.kind === 'form' && (
          <TransactionForm transaction={openDialog.transaction} onDone={closeDialog} />
        )}
      </Dialog>

      <Dialog open={openDialog.kind === 'delete'} onClose={closeDialog} title="Delete transaction?">
        {openDialog.kind === 'delete' && (
          <>
            <p className="text-ink-muted">
              “{openDialog.transaction.description}” will be deleted. This can’t be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="quiet" onClick={closeDialog}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => confirmDelete(openDialog.transaction)}>
                Delete
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}

type TransactionListProps = {
  query: ReturnType<typeof useTransactions>;
  filtersActive: boolean;
  onAdd: () => void;
  onClearFilters: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onPageChange: (page: number) => void;
};

// The list's four states: loading, failed, empty, or rows.
function TransactionList({
  query,
  filtersActive,
  onAdd,
  onClearFilters,
  onEdit,
  onDelete,
  onPageChange,
}: TransactionListProps) {
  if (query.isPending) {
    return <p className="py-8 text-center text-ink-muted">Loading transactions…</p>;
  }

  if (query.isError) {
    return (
      <div className="py-8 text-center">
        <p className="text-ink-muted">Couldn’t load your transactions.</p>
        <Button variant="quiet" onClick={() => void query.refetch()} className="mt-3">
          Try again
        </Button>
      </div>
    );
  }

  const { transactions, pagination } = query.data;

  if (transactions.length === 0) {
    // Two different empty states: nothing at all yet, or nothing matching the filters.
    return filtersActive ? (
      <div className="py-8 text-center">
        <p className="font-medium">No transactions match these filters.</p>
        <Button variant="quiet" onClick={onClearFilters} className="mt-3">
          Clear filters
        </Button>
      </div>
    ) : (
      <div className="py-8 text-center">
        <p className="font-medium">No transactions yet.</p>
        <p className="mt-1 text-ink-muted">Add your first expense or paycheck to get started.</p>
        <Button onClick={onAdd} className="mt-4">
          Add transaction
        </Button>
      </div>
    );
  }

  return (
    // Fade the old page while the next one loads (placeholderData keeps it on screen).
    <div className={query.isPlaceholderData ? 'opacity-60' : undefined}>
      <TransactionTable transactions={transactions} onEdit={onEdit} onDelete={onDelete} />
      {pagination.totalPages > 1 && (
        <div className="mt-4 border-t border-rule pt-4">
          <Pagination pagination={pagination} onPageChange={onPageChange} />
        </div>
      )}
    </div>
  );
}
