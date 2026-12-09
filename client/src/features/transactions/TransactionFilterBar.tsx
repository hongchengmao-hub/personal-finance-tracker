import type { TransactionType } from '../../api/categories';
import type { TransactionFilters, TransactionSort } from '../../api/transactions';
import { Button } from '../../components/Button';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { useCategories } from '../categories/useCategories';
import { CategoryOptions } from '../categories/CategoryOptions';
import { hasActiveFilters } from './filtersInUrl';

type FilterBarProps = {
  filters: TransactionFilters;
  onChange: (changes: Partial<TransactionFilters>) => void;
  onClear: () => void;
};

const SORT_LABELS: Record<TransactionSort, string> = {
  date_desc: 'Newest first',
  date_asc: 'Oldest first',
  amount_desc: 'Largest first',
  amount_asc: 'Smallest first',
};

// Every control applies as soon as it changes; there is no "Apply" button.
export function TransactionFilterBar({ filters, onChange, onClear }: FilterBarProps) {
  const categoriesQuery = useCategories();

  function handleTypeChange(value: string) {
    const type = value === '' ? undefined : (value as TransactionType);
    // A category of the other type would match nothing, so drop it.
    onChange({ type, categoryId: undefined });
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto] xl:items-end">
      <SelectField
        label="Type"
        value={filters.type ?? ''}
        onChange={(event) => handleTypeChange(event.target.value)}
      >
        <option value="">All</option>
        <option value="EXPENSE">Expenses</option>
        <option value="INCOME">Income</option>
      </SelectField>

      <SelectField
        label="Category"
        value={filters.categoryId ?? ''}
        onChange={(event) =>
          onChange({ categoryId: event.target.value ? Number(event.target.value) : undefined })
        }
      >
        <option value="">All categories</option>
        <CategoryOptions categories={categoriesQuery.data ?? []} onlyType={filters.type} />
      </SelectField>

      <TextField
        label="From"
        type="date"
        value={filters.from ?? ''}
        // The browser's date picker won't allow a start after the end date.
        max={filters.to}
        onChange={(event) => onChange({ from: event.target.value || undefined })}
      />
      <TextField
        label="To"
        type="date"
        value={filters.to ?? ''}
        min={filters.from}
        onChange={(event) => onChange({ to: event.target.value || undefined })}
      />

      <SelectField
        label="Sort"
        value={filters.sort}
        onChange={(event) => onChange({ sort: event.target.value as TransactionSort })}
      >
        {Object.entries(SORT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>

      {hasActiveFilters(filters) && (
        <Button variant="quiet" onClick={onClear} className="self-end">
          Clear filters
        </Button>
      )}
    </div>
  );
}
