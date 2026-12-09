import { useState } from 'react';
import type { Category, TransactionType } from '../../api/categories';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { RowActions } from '../../components/RowActions';
import { CategoryForm } from './CategoryForm';
import { useCategories, useDeleteCategory } from './useCategories';

type OpenDialog =
  { kind: 'none' } | { kind: 'form'; category?: Category } | { kind: 'delete'; category: Category };

export function CategoriesPage() {
  const categoriesQuery = useCategories();
  const deleteMutation = useDeleteCategory();
  const [openDialog, setOpenDialog] = useState<OpenDialog>({ kind: 'none' });

  function closeDialog() {
    setOpenDialog({ kind: 'none' });
    // Forget a failed delete, so its error doesn't show the next time the dialog opens.
    deleteMutation.reset();
  }

  function confirmDelete(category: Category) {
    // Not optimistic: a category in use can't be deleted (409), and that is common
    // enough that the dialog should stay open and explain why.
    deleteMutation.mutate(category.id, { onSuccess: closeDialog });
  }

  const deleting = openDialog.kind === 'delete' ? openDialog.category : null;

  return (
    <>
      <PageHeader
        title="Categories"
        description="The groups your transactions are sorted into."
        action={
          <Button onClick={() => setOpenDialog({ kind: 'form' })}>
            <Icon name="plus" className="size-4" />
            Add category
          </Button>
        }
      />

      {categoriesQuery.isPending && <p className="mt-6 text-ink-muted">Loading categories…</p>}

      {categoriesQuery.isError && (
        <Card className="mt-6 text-center">
          <p className="text-ink-muted">Couldn’t load your categories.</p>
          <Button variant="quiet" onClick={() => void categoriesQuery.refetch()} className="mt-3">
            Try again
          </Button>
        </Card>
      )}

      {categoriesQuery.data && (
        <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
          <CategoryGroup
            title="Expenses"
            type="EXPENSE"
            categories={categoriesQuery.data}
            onEdit={(category) => setOpenDialog({ kind: 'form', category })}
            onDelete={(category) => setOpenDialog({ kind: 'delete', category })}
          />
          <CategoryGroup
            title="Income"
            type="INCOME"
            categories={categoriesQuery.data}
            onEdit={(category) => setOpenDialog({ kind: 'form', category })}
            onDelete={(category) => setOpenDialog({ kind: 'delete', category })}
          />
        </div>
      )}

      <Dialog
        open={openDialog.kind === 'form'}
        onClose={closeDialog}
        title={openDialog.kind === 'form' && openDialog.category ? 'Edit category' : 'Add category'}
      >
        {openDialog.kind === 'form' && (
          <CategoryForm category={openDialog.category} onDone={closeDialog} />
        )}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete category?"
        message={`“${deleting?.name}” and its budget will be deleted.`}
        confirmLabel="Delete"
        onConfirm={() => deleting && confirmDelete(deleting)}
        onCancel={closeDialog}
        isPending={deleteMutation.isPending}
        error={deleteMutation.error?.message}
      />
    </>
  );
}

type CategoryGroupProps = {
  title: string;
  type: TransactionType;
  categories: Category[];
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
};

// One card listing the expense (or income) categories.
function CategoryGroup({ title, type, categories, onEdit, onDelete }: CategoryGroupProps) {
  const inGroup = [];
  for (const category of categories) {
    if (category.type === type) {
      inGroup.push(category);
    }
  }

  return (
    <Card aria-labelledby={`${type}-heading`}>
      <h2 id={`${type}-heading`} className="font-medium text-ink-muted">
        {title} <span className="font-mono text-sm">({inGroup.length})</span>
      </h2>
      {inGroup.length === 0 ? (
        <p className="mt-4 text-ink-muted">No {title.toLowerCase()} categories yet.</p>
      ) : (
        <ul className="mt-2">
          {inGroup.map((category) => (
            <li
              key={category.id}
              className="flex items-center gap-3 border-t border-rule py-1 first:border-t-0"
            >
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: category.color }}
              />
              <span className="flex-1 font-medium">{category.name}</span>
              <RowActions
                label={category.name}
                onEdit={() => onEdit(category)}
                onDelete={() => onDelete(category)}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
