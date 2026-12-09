import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FREQUENCIES, type RecurringRule } from '../../api/recurring';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { amountTextSchema } from '../../lib/amountField';
import { formatDate, todayDateOnly } from '../../lib/dates';
import { showApiError } from '../../lib/formErrors';
import { centsToDollarInput, parseDollarsToCents } from '../../lib/money';
import { CategoryOptions } from '../categories/CategoryOptions';
import { useCategories } from '../categories/useCategories';
import { FREQUENCY_LABELS } from './frequencyLabels';
import { useCreateRecurringRule, useUpdateRecurringRule } from './useRecurringRules';

const recurringFormSchema = z
  .object({
    description: z
      .string()
      .trim()
      .min(1, 'Enter a description')
      .max(255, 'Keep it under 255 characters'),
    amount: amountTextSchema,
    categoryId: z.string().min(1, 'Pick a category'),
    frequency: z.enum(FREQUENCIES),
    startDate: z.iso.date('Pick a start date'),
    // Empty = repeats forever.
    endDate: z.union([z.literal(''), z.iso.date('Pick a date or leave it empty')]),
  })
  .refine((values) => values.endDate === '' || values.endDate >= values.startDate, {
    message: 'The end date must be on or after the start date',
    path: ['endDate'],
  });

type RecurringFormValues = z.infer<typeof recurringFormSchema>;

type RecurringFormProps = {
  // The rule to edit, or undefined to add a new one.
  rule?: RecurringRule;
  onDone: () => void;
};

export function RecurringForm({ rule, onDone }: RecurringFormProps) {
  const categoriesQuery = useCategories();
  const createMutation = useCreateRecurringRule();
  const updateMutation = useUpdateRecurringRule();
  const isEditing = rule !== undefined;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringFormSchema),
    defaultValues: isEditing
      ? {
          description: rule.description,
          amount: centsToDollarInput(rule.amountCents),
          categoryId: String(rule.category.id),
          frequency: rule.frequency,
          startDate: rule.startDate,
          endDate: rule.endDate ?? '',
        }
      : {
          description: '',
          amount: '',
          categoryId: '',
          frequency: 'MONTHLY',
          startDate: todayDateOnly(),
          endDate: '',
        },
  });

  // Wait for the categories so the saved one can be selected (see TransactionForm).
  if (categoriesQuery.isPending) {
    return <p className="text-ink-muted">Loading…</p>;
  }

  async function onSubmit(values: RecurringFormValues) {
    const shared = {
      description: values.description,
      amountCents: parseDollarsToCents(values.amount) ?? 0,
      categoryId: Number(values.categoryId),
      endDate: values.endDate === '' ? null : values.endDate,
    };
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: rule.id, input: shared });
      } else {
        await createMutation.mutateAsync({
          ...shared,
          frequency: values.frequency,
          startDate: values.startDate,
        });
      }
      onDone();
    } catch (error) {
      showApiError(error, setError, ['description', 'categoryId', 'startDate', 'endDate']);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <TextField
        label="Description"
        placeholder="e.g. Rent"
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
        <SelectField
          label="Category"
          error={errors.categoryId?.message}
          {...register('categoryId')}
        >
          <option value="">Choose a category</option>
          <CategoryOptions categories={categoriesQuery.data ?? []} />
        </SelectField>
      </div>

      {isEditing ? (
        // The server works out every due date from the schedule, so it can't change.
        <p className="rounded-xl bg-subtle px-4 py-3 text-sm text-ink-muted">
          Repeats {FREQUENCY_LABELS[rule.frequency].toLowerCase()}, starting{' '}
          {formatDate(rule.startDate)}. To change the schedule, delete this rule and add a new one.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Repeats" {...register('frequency')}>
            {FREQUENCIES.map((frequency) => (
              <option key={frequency} value={frequency}>
                {FREQUENCY_LABELS[frequency]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Start date"
            type="date"
            error={errors.startDate?.message}
            {...register('startDate')}
          />
        </div>
      )}

      <TextField
        label="End date (optional)"
        type="date"
        hint="Leave empty to repeat until you stop it."
        error={errors.endDate?.message}
        {...register('endDate')}
      />

      <FormAlert message={errors.root?.message} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {isEditing ? 'Save changes' : 'Add recurring'}
        </Button>
      </div>
    </form>
  );
}
