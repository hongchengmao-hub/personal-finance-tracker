import { Link } from 'react-router';
import type { RecurringRule } from '../../api/recurring';
import { formatDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { upcomingBills } from './dashboardMath';

// The next few recurring expenses, soonest first.
export function UpcomingBills({ rules }: { rules: RecurringRule[] }) {
  const bills = upcomingBills(rules);

  if (bills.length === 0) {
    return (
      <p className="text-ink-muted">
        No upcoming bills.{' '}
        <Link to="/recurring" className="font-semibold text-spruce hover:underline">
          Add rent or a subscription
        </Link>{' '}
        and it’s recorded for you each time it’s due.
      </p>
    );
  }

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-ink-muted">
          <th className="pb-2 font-normal">Bill</th>
          <th className="pb-2 font-normal">Due</th>
          <th className="pb-2 text-right font-normal">Amount</th>
        </tr>
      </thead>
      <tbody>
        {bills.map((bill) => (
          <tr key={bill.id} className="border-t border-rule">
            <td className="py-2.5 pr-3">
              <span className="flex items-center gap-2 font-medium">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: bill.category.color }}
                />
                {bill.description}
              </span>
            </td>
            <td className="py-2.5 pr-3 whitespace-nowrap text-ink-muted">
              {formatDate(bill.nextDueDate)}
            </td>
            <td className="py-2.5 text-right font-mono whitespace-nowrap tabular-nums">
              {formatCents(bill.amountCents)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
