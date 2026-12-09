import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { BudgetStatus } from '../../api/budgets';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { amountTextSchema } from '../../lib/amountField';
import { showApiError } from '../../lib/formErrors';
import { centsToDollarInput, parseDollarsToCents } from '../../lib/money';
import { CategoryOptions } from '../categories/CategoryOptions';
import { useCategories } from '../categories/useCategories';
import { useSetBudget } from './useBudgets';

const budgetFormSchema = z.object({
  categoryId: z.string().min(1, 'Pick a category'),
  limit: amountTextSchema,
});

type BudgetFormValues = z.infer<typeof budgetFormSchema>;

type BudgetFormProps = {
  // The budget to change, or undefined to set a new one.
  budget?: BudgetStatus;
  // Categories that already have a budget, left out of the picker for a new one.
  budgetedCategoryIds: number[];
  onDone: () => void;
};

export function BudgetForm({ budget, budgetedCategoryIds, onDone }: BudgetFormProps) {
  const categoriesQuery = useCategories();
  const setBudgetMutation = useSetBudget();
  const isEditing = budget !== undefined;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: isEditing
      ? {
          categoryId: String(budget.categoryId),
          limit: centsToDollarInput(budget.monthlyLimitCents),
        }
      : { categoryId: '', limit: '' },
  });

  if (categoriesQuery.isPending) {
    return <p className="text-ink-muted">Loading…</p>;
  }

  // Only expense categories can have a budget, and only one each.
  const choices = [];
  for (const category of categoriesQuery.data ?? []) {
    if (category.type === 'EXPENSE' && !budgetedCategoryIds.includes(category.id)) {
      choices.push(category);
    }
  }

  async function onSubmit(values: BudgetFormValues) {
    try {
      await setBudgetMutation.mutateAsync({
        categoryId: Number(values.categoryId),
        limitCents: parseDollarsToCents(values.limit) ?? 0,
      });
      onDone();
    } catch (error) {
      showApiError(error, setError, []);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {isEditing ? (
        <p className="flex items-center gap-2 font-medium">
          <span
            aria-hidden="true"
            className="size-3 rounded-full"
            style={{ backgroundColor: budget.category.color }}
          />
          {budget.category.name}
        </p>
      ) : (
        <SelectField
          label="Category"
          error={errors.categoryId?.message}
          {...register('categoryId')}
        >
          <option value="">
            {choices.length === 0 ? 'Every expense category has a budget' : 'Choose a category'}
          </option>
          <CategoryOptions categories={choices} onlyType="EXPENSE" />
        </SelectField>
      )}

      <TextField
        label="Monthly limit ($)"
        inputMode="decimal"
        placeholder="0.00"
        hint="The same limit applies to every month."
        error={errors.limit?.message}
        {...register('limit')}
      />

      <FormAlert message={errors.root?.message} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {isEditing ? 'Save limit' : 'Set budget'}
        </Button>
      </div>
    </form>
  );
}
