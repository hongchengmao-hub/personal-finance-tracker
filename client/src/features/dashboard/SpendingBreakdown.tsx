import type { CategoryTotal } from '../../api/insights';
import { formatCents } from '../../lib/money';
import { topSpendingParts } from './dashboardMath';

// Where the month's spending went: one thin bar split by category, with the names
// and amounts listed under it.
//
// Why not a pie chart: people compare lengths far more accurately than angles, and a
// pie with many similar slices is hard to read. The bar shows the overall split at a
// glance; the list gives the exact numbers.
export function SpendingBreakdown({ totals }: { totals: CategoryTotal[] }) {
  if (totals.length === 0) {
    return <p className="text-ink-muted">No spending recorded this month.</p>;
  }

  const parts = topSpendingParts(totals);

  return (
    <div>
      {/* The bar repeats the list below, so screen readers skip it. */}
      <div aria-hidden="true" className="flex h-2 gap-0.5">
        {parts.map((part) => (
          <span
            key={part.key}
            title={`${part.name}: ${formatCents(part.totalCents)} (${part.percent}%)`}
            className="rounded-full"
            style={{ flexGrow: part.totalCents, backgroundColor: part.color }}
          />
        ))}
      </div>

      <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {parts.map((part) => (
          <li key={part.key} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: part.color }}
            />
            <span className="flex-1 truncate">{part.name}</span>
            <span className="font-mono tabular-nums">{formatCents(part.totalCents)}</span>
            <span className="w-12 text-right font-mono text-ink-muted tabular-nums">
              {Math.round(part.percent)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
