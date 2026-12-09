import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Transaction } from '../../api/transactions';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { todayDateOnly } from '../../lib/dates';
import { showApiError } from '../../lib/formErrors';
import { useCategories } from '../categories/useCategories';
import { CategoryOptions } from '../categories/CategoryOptions';
import {
  toFormValues,
  toTransactionInput,
  transactionFormSchema,
  type TransactionFormValues,
} from './transactionFormSchema';
import { useCreateTransaction, useUpdateTransaction } from './useTransactions';

type TransactionFormProps = {
  // The transaction to edit, or undefined to add a new one.
  transaction?: Transaction;
  onDone: () => void;
};

const EMPTY_FORM: Omit<TransactionFormValues, 'date'> = {
  description: '',
  amount: '',
  categoryId: '',
  note: '',
};

export function TransactionForm({ transaction, onDone }: TransactionFormProps) {
  const categoriesQuery = useCategories();
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const isEditing = transaction !== undefined;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: isEditing ? toFormValues(transaction) : { ...EMPTY_FORM, date: todayDateOnly() },
  });

  // Wait for the categories before showing the form. When editing, React Hook Form
  // selects the saved category as the form mounts, which only works if that
  // <option> already exists.
  if (categoriesQuery.isPending) {
    return <p className="text-ink-muted">Loading…</p>;
  }

  async function onSubmit(values: TransactionFormValues) {
    const input = toTransactionInput(values);
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: transaction.id, input });
      } else {
        await createMutation.mutateAsync(input);
      }
      onDone();
    } catch (error) {
      showApiError(error, setError, ['description', 'date', 'categoryId', 'note']);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <TextField
        label="Description"
        placeholder="e.g. Weekly groceries"
        error={errors.description?.message}
        {...register('description')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Amount ($)"
          inputMode="decimal"
          placeholder="0.00"
          error={errors.amount?.message}
          {...register('amount')}
        />
        <TextField label="Date" type="date" error={errors.date?.message} {...register('date')} />
      </div>
      <SelectField
        label="Category"
        error={
          errors.categoryId?.message ??
          (categoriesQuery.isError ? 'Couldn’t load your categories.' : undefined)
        }
        {...register('categoryId')}
      >
        <option value="">Choose a category</option>
        <CategoryOptions categories={categoriesQuery.data ?? []} />
      </SelectField>
      <TextField label="Note (optional)" error={errors.note?.message} {...register('note')} />
      <FormAlert message={errors.root?.message} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {isEditing ? 'Save changes' : 'Add transaction'}
        </Button>
      </div>
    </form>
  );
}
