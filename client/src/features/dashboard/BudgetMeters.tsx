import { Link } from 'react-router';
import type { BudgetStatus } from '../../api/budgets';
import { BudgetProgress } from '../budgets/BudgetProgress';

const MAX_SHOWN = 4;

// The budgets closest to (or past) their limit, so problems show first.
export function BudgetMeters({ budgets }: { budgets: BudgetStatus[] }) {
  if (budgets.length === 0) {
    return (
      <p className="text-ink-muted">
        No budgets yet.{' '}
        <Link to="/budgets" className="font-semibold text-spruce hover:underline">
          Set one
        </Link>{' '}
        to see how much is left.
      </p>
    );
  }

  const mostUsed = [...budgets].sort((a, b) => b.percentUsed - a.percentUsed).slice(0, MAX_SHOWN);

  return (
    <ul className="space-y-4">
      {mostUsed.map((budget) => (
        <li key={budget.categoryId}>
          <BudgetProgress budget={budget} />
        </li>
      ))}
      {budgets.length > MAX_SHOWN && (
        <li className="text-sm text-ink-muted">
          and {budgets.length - MAX_SHOWN} more on the{' '}
          <Link to="/budgets" className="font-semibold text-spruce hover:underline">
            Budgets page
          </Link>
        </li>
      )}
    </ul>
  );
}
