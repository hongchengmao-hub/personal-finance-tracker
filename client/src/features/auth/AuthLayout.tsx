import type { ReactNode } from 'react';

// Sample numbers for the preview card beside the form. They add up:
// $5,850.00 income - $3,412.60 spending = $2,437.40 saved.
const SAMPLE_SUMMARY = [
  { label: 'Income', value: '$5,850.00', change: '+4%' },
  { label: 'Spending', value: '$3,412.60', change: '−6%' },
  { label: 'Net saved', value: '$2,437.40', change: '+24%' },
];

const SAMPLE_BUDGETS = [
  { name: 'Groceries', percentUsed: 82 },
  { name: 'Dining out', percentUsed: 104 },
  { name: 'Transport', percentUsed: 46 },
  { name: 'Utilities', percentUsed: 69 },
];

const BARS_PER_BUDGET = 8;

// One budget is drawn as 8 rising bars; the share of filled bars is the share of the
// budget used. Over budget fills them all in red.
function BudgetBars({ percentUsed }: { percentUsed: number }) {
  const isOver = percentUsed > 100;
  const filledCount = Math.min(BARS_PER_BUDGET, Math.round((percentUsed / 100) * BARS_PER_BUDGET));

  const bars = [];
  for (let i = 0; i < BARS_PER_BUDGET; i++) {
    let color = 'bg-rule';
    if (i < filledCount) {
      color = isOver ? 'bg-brick' : 'bg-positive';
    }
    bars.push(
      <span key={i} className={`flex-1 rounded-[3px] ${color}`} style={{ height: 24 + i * 8 }} />,
    );
  }
  return <div className="flex h-20 items-end gap-[3px]">{bars}</div>;
}

// Login and register share this layout: the form in a white card, and on large screens
// a green panel with a preview of the dashboard that shows what the app is for.
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside
        aria-hidden="true"
        className="hidden flex-col justify-between rounded-card bg-spruce p-10 text-white lg:flex"
      >
        <p className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-lg bg-white text-sm text-spruce">
            $
          </span>
          Finance Tracker
        </p>

        <div className="max-w-md">
          <p className="mb-8 text-3xl leading-tight font-semibold tracking-tight">
            Every dollar in and out, in one place.
          </p>

          {/* A small slice of the real dashboard: monthly totals and budget bars. */}
          <div className="rounded-card bg-surface p-5 text-ink shadow-[0_24px_48px_-24px_rgb(0_0_0/0.5)]">
            <p className="text-sm font-medium text-ink-muted">November 2026</p>
            <ul className="mt-3 divide-y divide-rule">
              {SAMPLE_SUMMARY.map((row) => (
                <li key={row.label} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="flex-1 text-ink-muted">{row.label}</span>
                  <span className="font-mono text-base tabular-nums">{row.value}</span>
                  <span className="w-12 rounded-md bg-positive-wash py-0.5 text-center font-mono text-xs text-positive-ink">
                    {row.change}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 grid grid-cols-4 gap-3 border-t border-rule pt-4">
              {SAMPLE_BUDGETS.map((budget) => (
                <div key={budget.name}>
                  <p
                    className={`mb-2 font-mono text-xs ${budget.percentUsed > 100 ? 'font-medium text-brick' : ''}`}
                  >
                    {budget.percentUsed}%
                  </p>
                  <BudgetBars percentUsed={budget.percentUsed} />
                  <p className="mt-2 truncate text-xs text-ink-muted">{budget.name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="text-sm text-white/75">
          Budgets, recurring bills and spending trends, side by side.
        </p>
      </aside>

      <main className="flex items-center justify-center py-6">
        <div className="w-full max-w-md rounded-card bg-surface p-6 sm:p-10">
          <p className="mb-8 flex items-center gap-2.5 text-base font-bold tracking-tight lg:hidden">
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-lg bg-spruce text-sm text-white"
            >
              $
            </span>
            Finance Tracker
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}
