import type { Category, TransactionType } from '../../api/categories';

const GROUP_LABELS: Record<TransactionType, string> = {
  EXPENSE: 'Expenses',
  INCOME: 'Income',
};

// <option>s for a category <select>, grouped under "Expenses" and "Income".
// Pass `onlyType` to show one group only.
export function CategoryOptions({
  categories,
  onlyType,
}: {
  categories: Category[];
  onlyType?: TransactionType;
}) {
  const groups: TransactionType[] = onlyType ? [onlyType] : ['EXPENSE', 'INCOME'];

  return (
    <>
      {groups.map((type) => {
        const inGroup = [];
        for (const category of categories) {
          if (category.type === type) {
            inGroup.push(category);
          }
        }
        return (
          <optgroup key={type} label={GROUP_LABELS[type]}>
            {inGroup.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </>
  );
}
