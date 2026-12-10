import { Link } from 'react-router';
import type { BudgetStatus } from '../../api/budgets';
import type { MonthlySummary } from '../../api/insights';
import { formatMonth } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { changeTone, formatChange, percentChange, type Tone } from './dashboardMath';

const TONE_CLASSES: Record<Tone, string> = {
  good: 'bg-positive-wash text-positive-ink',
  bad: 'bg-brick-wash text-brick',
  neutral: 'bg-subtle text-ink-muted',
};

type Tile = {
  label: string;
  value: string;
  change?: { text: string; tone: Tone };
  note: string;
};

type SummaryTilesProps = {
  summary: MonthlySummary;
  // undefined while budgets load; [] when the user has none.
  budgets: BudgetStatus[] | undefined;
};

// The row of headline numbers: income, spending, net, savings rate, budget left.
export function SummaryTiles({ summary, budgets }: SummaryTilesProps) {
  const previous = summary.previousMonth;
  const previousName = formatMonth(previous.month).split(' ')[0];
  const previousNet = previous.incomeCents - previous.expenseCents;

  const incomeChange = percentChange(summary.incomeCents, previous.incomeCents);
  const spendingChange =
    summary.expenseChangePercent === null ? null : Math.round(summary.expenseChangePercent);
  const netChange = percentChange(summary.netCashFlowCents, previousNet);

  const previousRate = previous.incomeCents > 0 ? (previousNet * 100) / previous.incomeCents : null;
  const rateChange =
    summary.savingsRatePercent !== null && previousRate !== null
      ? Math.round(summary.savingsRatePercent - previousRate)
      : null;

  const tiles: Tile[] = [
    {
      label: 'Income',
      value: formatCents(summary.incomeCents),
      change: describeChange(incomeChange, true),
      note: `vs ${previousName}`,
    },
    {
      label: 'Spending',
      value: formatCents(summary.expenseCents),
      // Spending going down is the good direction.
      change: describeChange(spendingChange, false),
      note: `vs ${previousName}`,
    },
    {
      label: 'Net saved',
      value: formatCents(summary.netCashFlowCents),
      change: describeChange(netChange, true),
      note: `vs ${previousName}`,
    },
    {
      label: 'Savings rate',
      value:
        summary.savingsRatePercent === null ? '—' : `${Math.round(summary.savingsRatePercent)}%`,
      change: describeChange(rateChange, true, ' pts'),
      note: summary.savingsRatePercent === null ? 'No income this month' : 'Share of income kept',
    },
  ];

  return (
    <section
      aria-label="This month in numbers"
      className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3"
    >
      {tiles.map((tile) => (
        <SummaryTile key={tile.label} tile={tile} />
      ))}
      <BudgetLeftTile budgets={budgets} />
    </section>
  );
}

function describeChange(change: number | null, upIsGood: boolean, unit = '%') {
  if (change === null) {
    return undefined;
  }
  return { text: formatChange(change, unit), tone: changeTone(change, upIsGood) };
}

function SummaryTile({ tile }: { tile: Tile }) {
  return (
    <div className="rounded-card bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-ink-muted">{tile.label}</h3>
        {tile.change && (
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-xs ${TONE_CLASSES[tile.change.tone]}`}
          >
            {tile.change.text}
          </span>
        )}
      </div>
      <p className="mt-3 font-mono text-2xl tracking-tight">{tile.value}</p>
      <p className="mt-1 text-sm text-ink-muted">{tile.note}</p>
    </div>
  );
}

// Budget left comes from a different endpoint (budget status), so it handles its own
// "loading" and "no budgets yet" cases.
function BudgetLeftTile({ budgets }: { budgets: BudgetStatus[] | undefined }) {
  let limitCents = 0;
  let spentCents = 0;
  for (const budget of budgets ?? []) {
    limitCents += budget.monthlyLimitCents;
    spentCents += budget.spentCents;
  }
  const leftCents = limitCents - spentCents;
  const percentUsed = limitCents > 0 ? Math.round((spentCents * 100) / limitCents) : 0;

  return (
    <div className="rounded-card bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-ink-muted">
          {leftCents < 0 ? 'Over budget' : 'Budget left'}
        </h3>
        {limitCents > 0 && (
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-xs ${TONE_CLASSES[leftCents < 0 ? 'bad' : 'neutral']}`}
          >
            {percentUsed}% used
          </span>
        )}
      </div>
      {budgets === undefined ? (
        <p className="mt-3 text-sm text-ink-muted">Loading…</p>
      ) : limitCents === 0 ? (
        <>
          <p className="mt-3 font-mono text-2xl tracking-tight">—</p>
          <Link
            to="/budgets"
            className="mt-1 inline-block text-sm font-semibold text-spruce hover:underline"
          >
            Set a budget
          </Link>
        </>
      ) : (
        <>
          <p
            className={`mt-3 font-mono text-2xl tracking-tight ${leftCents < 0 ? 'text-brick' : ''}`}
          >
            {formatCents(Math.abs(leftCents))}
          </p>
          <p className="mt-1 text-sm text-ink-muted">of {formatCents(limitCents)}</p>
        </>
      )}
    </div>
  );
}
