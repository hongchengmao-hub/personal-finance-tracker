// Component tests for the Transactions page, using the real routes with a fake API.
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Transaction } from '../../api/transactions';
import { mockApi, renderApp, sampleUser } from '../../test/renderApp';

const categories = [
  { id: 1, name: 'Groceries', type: 'EXPENSE', color: '#16a34a' },
  { id: 2, name: 'Rent', type: 'EXPENSE', color: '#4f46e5' },
  { id: 3, name: 'Salary', type: 'INCOME', color: '#0891b2' },
];

function makeTransaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: 1,
    type: 'EXPENSE',
    amountCents: 8640,
    date: '2026-11-05',
    description: 'Weekly groceries',
    note: null,
    recurringRuleId: null,
    category: { id: 1, name: 'Groceries', color: '#16a34a' },
    createdAt: '2026-11-05T10:00:00.000Z',
    updatedAt: '2026-11-05T10:00:00.000Z',
    ...overrides,
  };
}

const groceries = makeTransaction({});
const salary = makeTransaction({
  id: 2,
  type: 'INCOME',
  amountCents: 420000,
  date: '2026-11-01',
  description: 'November salary',
  note: 'Paid early',
  category: { id: 3, name: 'Salary', color: '#0891b2' },
});

function pageOf(transactions: Transaction[]) {
  return {
    transactions,
    pagination: { page: 1, limit: 20, total: transactions.length, totalPages: 1 },
  };
}

// A fake API with a tiny in-memory "database", so creating or deleting changes what
// the next list request returns, like the real server.
function setupApi(initial: Transaction[], overrides: Parameters<typeof mockApi>[0] = {}) {
  let rows = [...initial];
  const listQueries: URLSearchParams[] = [];
  const fetchMock = mockApi({
    'GET /api/auth/me': { status: 200, body: { user: sampleUser } },
    'POST /api/recurring/generate': { status: 200, body: { createdCount: 0 } },
    'GET /api/categories': { status: 200, body: { categories } },
    'GET /api/transactions': (_body, query) => {
      listQueries.push(query);
      return { status: 200, body: pageOf(rows) };
    },
    'POST /api/transactions': (body) => {
      const created = makeTransaction({ id: 99, description: 'Farmers market' });
      rows = [created, ...rows];
      return { status: 201, body: { transaction: { ...created, body } } };
    },
    'DELETE /api/transactions/1': () => {
      rows = rows.filter((row) => row.id !== 1);
      return { status: 204 };
    },
    ...overrides,
  });
  return { fetchMock, listQueries };
}

// The body sent with the first request matching "METHOD url".
function sentBody(fetchMock: ReturnType<typeof mockApi>, method: string, url: string) {
  for (const [calledUrl, init] of fetchMock.mock.calls) {
    if (calledUrl === url && init?.method === method) {
      return JSON.parse(init.body as string) as unknown;
    }
  }
  return undefined;
}

describe('transactions list', () => {
  it('shows each transaction with its date, category and signed amount', async () => {
    setupApi([groceries, salary]);
    renderApp('/transactions');

    const groceriesRow = (await screen.findByText('Weekly groceries')).closest('tr')!;
    expect(within(groceriesRow).getByText('Nov 5, 2026')).toBeInTheDocument();
    expect(within(groceriesRow).getByText('Groceries')).toBeInTheDocument();
    expect(within(groceriesRow).getByText('−$86.40')).toBeInTheDocument();

    const salaryRow = screen.getByText('November salary').closest('tr')!;
    expect(within(salaryRow).getByText('+$4,200.00')).toBeInTheDocument();
    expect(within(salaryRow).getByText('Paid early')).toBeInTheDocument();
  });

  it('invites the user to add a first transaction when there are none', async () => {
    setupApi([]);
    renderApp('/transactions');

    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
  });

  it('puts a filter in the URL and asks the API for the filtered list', async () => {
    const { listQueries } = setupApi([groceries]);
    const router = renderApp('/transactions');
    await screen.findByText('Weekly groceries');

    await userEvent.selectOptions(screen.getByLabelText('Type'), 'Expenses');

    await waitFor(() => expect(router.state.location.search).toBe('?type=EXPENSE'));
    await waitFor(() => expect(listQueries.at(-1)?.get('type')).toBe('EXPENSE'));
  });

  it('reads filters from the URL, and can clear them', async () => {
    const { listQueries } = setupApi([]);
    const router = renderApp('/transactions?type=INCOME&page=2');

    expect(await screen.findByText('No transactions match these filters.')).toBeInTheDocument();
    expect(listQueries[0].get('type')).toBe('INCOME');
    expect(listQueries[0].get('page')).toBe('2');

    const [clearButton] = screen.getAllByRole('button', { name: 'Clear filters' });
    await userEvent.click(clearButton);

    await waitFor(() => expect(router.state.location.search).toBe(''));
  });
});

describe('adding and editing', () => {
  it('adds a transaction, sending the amount in cents', async () => {
    const { fetchMock } = setupApi([groceries]);
    renderApp('/transactions');
    await screen.findByText('Weekly groceries');

    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add transaction' });
    await userEvent.type(within(dialog).getByLabelText('Description'), 'Farmers market');
    await userEvent.type(within(dialog).getByLabelText('Amount ($)'), '12.5');
    await userEvent.clear(within(dialog).getByLabelText('Date'));
    await userEvent.type(within(dialog).getByLabelText('Date'), '2026-11-20');
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'Groceries');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    // The list refetches and shows the new row; the dialog closes.
    expect(await screen.findByText('Farmers market')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/transactions')).toEqual({
      description: 'Farmers market',
      amountCents: 1250,
      date: '2026-11-20',
      categoryId: 1,
      note: null,
    });
  });

  it('checks the form before sending anything', async () => {
    const { fetchMock } = setupApi([groceries]);
    renderApp('/transactions');
    await screen.findByText('Weekly groceries');

    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add transaction' });
    await userEvent.type(within(dialog).getByLabelText('Amount ($)'), '12.345');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    expect(await within(dialog).findByText('Enter an amount like 12.50')).toBeInTheDocument();
    expect(within(dialog).getByText('Enter a description')).toBeInTheDocument();
    expect(within(dialog).getByText('Pick a category')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/transactions')).toBeUndefined();
  });

  it('opens the form filled in for editing, and saves the change', async () => {
    const { fetchMock } = setupApi([groceries], {
      'PATCH /api/transactions/1': { status: 200, body: { transaction: groceries } },
    });
    renderApp('/transactions');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Weekly groceries' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit transaction' });
    const amountInput = within(dialog).getByLabelText('Amount ($)');
    expect(amountInput).toHaveValue('86.40');
    expect(within(dialog).getByLabelText('Category')).toHaveValue('1');

    await userEvent.clear(amountInput);
    await userEvent.type(amountInput, '90');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBody(fetchMock, 'PATCH', '/api/transactions/1')).toMatchObject({
      amountCents: 9000,
      categoryId: 1,
    });
  });
});

describe('deleting', () => {
  it('asks first, then removes the row', async () => {
    setupApi([groceries, salary]);
    renderApp('/transactions');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Weekly groceries' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete transaction?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText('Weekly groceries')).not.toBeInTheDocument());
    expect(screen.getByText('November salary')).toBeInTheDocument();
  });

  it('puts the row back and says so when the delete fails', async () => {
    setupApi([groceries], {
      'DELETE /api/transactions/1': {
        status: 500,
        body: { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } },
      },
    });
    renderApp('/transactions');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Weekly groceries' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete transaction?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t delete that transaction');
    expect(screen.getByText('Weekly groceries')).toBeInTheDocument();
  });
});
