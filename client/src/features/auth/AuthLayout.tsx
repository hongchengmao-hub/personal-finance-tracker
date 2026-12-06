import type { ReactNode } from 'react';

// Sample entries for the ledger page beside the form. Each balance is the previous
// one plus or minus the amount, like a real ledger.
const SAMPLE_ENTRIES = [
  {
    date: 'Nov 1',
    description: 'Salary',
    amount: '+4,200.00',
    balance: '4,200.00',
    isIncome: true,
  },
  { date: 'Nov 1', description: 'Rent', amount: '−1,500.00', balance: '2,700.00', isIncome: false },
  {
    date: 'Nov 3',
    description: 'Groceries',
    amount: '−86.40',
    balance: '2,613.60',
    isIncome: false,
  },
  {
    date: 'Nov 9',
    description: 'Electric bill',
    amount: '−72.15',
    balance: '2,541.45',
    isIncome: false,
  },
  {
    date: 'Nov 15',
    description: 'Freelance invoice',
    amount: '+650.00',
    balance: '3,191.45',
    isIncome: true,
  },
  {
    date: 'Nov 20',
    description: 'Dinner out',
    amount: '−48.90',
    balance: '3,142.55',
    isIncome: false,
  },
];

// Login and register share this layout: the form on the right, and on large screens
// a ruled ledger page on the left that shows what the app is for.
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside
        aria-hidden="true"
        className="hidden flex-col justify-between bg-spruce px-12 py-12 text-paper lg:flex"
      >
        <p className="text-lg font-bold tracking-tight">Finance Tracker</p>

        <div className="max-w-md">
          <p className="mb-6 text-3xl leading-tight font-semibold">
            Every dollar in and out, on one page.
          </p>

          {/* The ledger sheet: ruled rows and a red margin line, like a paper account book. */}
          <div className="relative rounded-sm bg-paper py-5 pr-5 pl-12 text-ink shadow-[0_18px_40px_-18px_rgb(0_0_0/0.45)]">
            <div className="absolute inset-y-0 left-8 w-px bg-brick/70" />
            <p className="mb-3 border-b-2 border-ink pb-2 text-sm font-semibold">November 2026</p>
            <table className="w-full text-sm tabular-nums">
              <tbody>
                {SAMPLE_ENTRIES.map((entry) => (
                  <tr key={entry.description} className="border-b border-rule last:border-0">
                    <td className="py-2 pr-3 whitespace-nowrap text-ink-muted">{entry.date}</td>
                    <td className="py-2 pr-3">{entry.description}</td>
                    <td
                      className={`py-2 pr-3 text-right whitespace-nowrap ${entry.isIncome ? 'text-spruce' : 'text-brick'}`}
                    >
                      {entry.amount}
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">{entry.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 flex justify-between border-t-2 border-double border-ink pt-2 text-sm font-semibold tabular-nums">
              <span>Left this month</span>
              <span>$3,142.55</span>
            </p>
          </div>
        </div>

        <p className="text-sm text-paper/75">
          Budgets, recurring bills and spending trends in one place.
        </p>
      </aside>

      <main className="flex flex-col justify-center px-4 py-12 sm:px-8">
        <div className="mx-auto w-full max-w-sm">
          <p className="mb-10 text-lg font-bold tracking-tight lg:hidden">Finance Tracker</p>
          {children}
        </div>
      </main>
    </div>
  );
}
