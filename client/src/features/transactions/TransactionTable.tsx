import type { Transaction } from '../../api/transactions';
import { RowActions } from '../../components/RowActions';
import { SignedAmount } from '../../components/SignedAmount';
import { formatDate } from '../../lib/dates';

type TransactionTableProps = {
  transactions: Transaction[];
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
};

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
              <td className="py-3 pr-4 text-right whitespace-nowrap">
                <SignedAmount type={transaction.type} cents={transaction.amountCents} />
              </td>
              <td className="py-1 text-right">
                <RowActions
                  label={transaction.description}
                  onEdit={() => onEdit(transaction)}
                  onDelete={() => onDelete(transaction)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
