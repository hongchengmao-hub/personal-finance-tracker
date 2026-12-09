import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import type { Category } from '../../api/categories';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { TextField } from '../../components/TextField';
import { showApiError } from '../../lib/formErrors';
import { CATEGORY_COLORS } from './categoryColors';
import { ColorPicker } from './ColorPicker';
import { useCreateCategory, useUpdateCategory } from './useCategories';

const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(50, 'Keep it under 50 characters'),
  type: z.enum(['EXPENSE', 'INCOME']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Pick a color'),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

type CategoryFormProps = {
  // The category to edit, or undefined to add a new one.
  category?: Category;
  onDone: () => void;
};

export function CategoryForm({ category, onDone }: CategoryFormProps) {
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const isEditing = category !== undefined;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: isEditing
      ? { name: category.name, type: category.type, color: category.color }
      : { name: '', type: 'EXPENSE', color: CATEGORY_COLORS[0].value },
  });

  async function onSubmit(values: CategoryFormValues) {
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({
          id: category.id,
          input: { name: values.name, color: values.color },
        });
      } else {
        await createMutation.mutateAsync(values);
      }
      onDone();
    } catch (error) {
      // 409 = the user already has a category with this name.
      if (error instanceof ApiError && error.status === 409) {
        setError('name', { message: error.message });
        return;
      }
      showApiError(error, setError, ['name', 'type', 'color']);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <TextField
        label="Name"
        placeholder="e.g. Pets"
        error={errors.name?.message}
        {...register('name')}
      />

      {isEditing ? (
        // The type is fixed once a category exists, so show it instead of asking.
        <p className="text-sm text-ink-muted">
          This is {category.type === 'EXPENSE' ? 'an expense' : 'an income'} category. That can’t be
          changed.
        </p>
      ) : (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Type</legend>
          <div className="flex gap-6">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                value="EXPENSE"
                className="size-4 accent-spruce"
                {...register('type')}
              />
              Expense
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                value="INCOME"
                className="size-4 accent-spruce"
                {...register('type')}
              />
              Income
            </label>
          </div>
        </fieldset>
      )}

      <ColorPicker
        registration={register('color')}
        currentColor={category?.color}
        error={errors.color?.message}
      />

      <FormAlert message={errors.root?.message} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingText="Saving…">
          {isEditing ? 'Save changes' : 'Add category'}
        </Button>
      </div>
    </form>
  );
}
