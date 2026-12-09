import type { TransactionType } from '../api/categories';
import { formatCents } from '../lib/money';

// Income shows as "+$12.50" in green and expenses as "−$12.50" in red. The sign
// says it too, so the meaning doesn't rely on color alone.
export function SignedAmount({ type, cents }: { type: TransactionType; cents: number }) {
  const isIncome = type === 'INCOME';
  return (
    <span className={`font-mono tabular-nums ${isIncome ? 'text-positive-ink' : 'text-brick'}`}>
      {isIncome ? '+' : '−'}
      {formatCents(cents)}
    </span>
  );
}
