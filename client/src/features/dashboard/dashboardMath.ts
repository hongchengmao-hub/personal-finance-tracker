// Small calculations for the dashboard. The heavy adding-up happens on the server
// (SQL); these only compare and arrange the few numbers it sends back.
import type { CategoryTotal } from '../../api/insights';
import type { RecurringRule } from '../../api/recurring';

// Whether a change is good news, bad news, or neither.
export type Tone = 'good' | 'bad' | 'neutral';

// Change from `previous` to `current` in percent, rounded. null when there is nothing
// to compare against (dividing by zero).
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

// More income is good; more spending is bad. `upIsGood` says which kind of number this is.
export function changeTone(change: number | null, upIsGood: boolean): Tone {
  if (change === null || change === 0) {
    return 'neutral';
  }
  const wentUp = change > 0;
  return wentUp === upIsGood ? 'good' : 'bad';
}

// 4 -> "+4%", -6 -> "−6%" (a real minus sign, as in the tables). `unit` can be " pts".
export function formatChange(change: number, unit = '%'): string {
  if (change > 0) {
    return `+${change}${unit}`;
  }
  if (change < 0) {
    return `−${Math.abs(change)}${unit}`;
  }
  return `0${unit}`;
}

export type SpendingPart = {
  key: string;
  name: string;
  color: string;
  totalCents: number;
  percent: number;
};

// The biggest categories, with the rest folded into one "Other" part. A bar split into
// more than about six colors can't be read at a glance.
export function topSpendingParts(totals: CategoryTotal[], maxParts = 6): SpendingPart[] {
  // The server already sorts biggest first.
  const parts: SpendingPart[] = [];
  let otherCents = 0;
  let otherPercent = 0;

  for (let i = 0; i < totals.length; i++) {
    const total = totals[i];
    // Keep maxParts - 1 named parts when there's a tail to fold, so "Other" fits.
    const keepNamed = totals.length <= maxParts ? maxParts : maxParts - 1;
    if (i < keepNamed) {
      parts.push({
        key: String(total.categoryId),
        name: total.name,
        color: total.color,
        totalCents: total.totalCents,
        percent: total.percent,
      });
    } else {
      otherCents += total.totalCents;
      otherPercent += total.percent;
    }
  }

  if (otherCents > 0) {
    parts.push({
      key: 'other',
      name: 'Other',
      color: '#94a3b8',
      totalCents: otherCents,
      percent: Math.round(otherPercent * 10) / 10,
    });
  }
  return parts;
}

// The next bills to pay: active, not ended, expense rules, soonest first.
export function upcomingBills(rules: RecurringRule[], limit = 5): RecurringRule[] {
  const bills: RecurringRule[] = [];
  for (const rule of rules) {
    const ended = rule.endDate !== null && rule.nextDueDate > rule.endDate;
    if (rule.isActive && !ended && rule.type === 'EXPENSE') {
      bills.push(rule);
    }
  }
  // "YYYY-MM-DD" strings sort in date order.
  bills.sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  return bills.slice(0, limit);
}
