import type { Transaction } from '../../api/transactions';
import { Icon } from '../../components/Icon';
import { formatDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';

type TransactionTableProps = {
  transactions: Transaction[];
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
};

// Income shows as "+$12.50" in green and expenses as "−$12.50" in red. The sign
// says it too, so the meaning doesn't rely on color alone.
function Amount({ transaction }: { transaction: Transaction }) {
  const isIncome = transaction.type === 'INCOME';
  return (
    <span className={isIncome ? 'text-positive-ink' : 'text-brick'}>
      {isIncome ? '+' : '−'}
      {formatCents(transaction.amountCents)}
    </span>
  );
}

export function TransactionTable({ transactions, onEdit, onDelete }: TransactionTableProps) {
  return (
    // On narrow screens the table scrolls sideways inside its box, not the whole page.
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="text-left text-ink-muted">
            <th className="py-3 pr-4 font-normal">Date</th>
            <th className="py-3 pr-4 font-normal">Description</th>
            <th className="py-3 pr-4 font-normal">Category</th>
            <th className="py-3 pr-4 text-right font-normal">Amount</th>
            <th className="py-3 font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => (
            <tr key={transaction.id} className="border-t border-rule">
              <td className="py-3 pr-4 whitespace-nowrap text-ink-muted">
                {formatDate(transaction.date)}
              </td>
              <td className="py-3 pr-4">
                <p className="font-medium">{transaction.description}</p>
                {transaction.note && <p className="text-ink-muted">{transaction.note}</p>}
              </td>
              <td className="py-3 pr-4 whitespace-nowrap">
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ backgroundColor: transaction.category.color }}
                  />
                  {transaction.category.name}
                </span>
              </td>
              <td className="py-3 pr-4 text-right font-mono whitespace-nowrap tabular-nums">
                <Amount transaction={transaction} />
              </td>
              <td className="py-1 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onEdit(transaction)}
                  aria-label={`Edit ${transaction.description}`}
                  title="Edit"
                  className="inline-flex size-11 items-center justify-center rounded-xl text-ink-muted hover:bg-subtle hover:text-ink"
                >
                  <Icon name="edit" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(transaction)}
                  aria-label={`Delete ${transaction.description}`}
                  title="Delete"
                  className="inline-flex size-11 items-center justify-center rounded-xl text-ink-muted hover:bg-brick-wash hover:text-brick"
                >
                  <Icon name="trash" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
