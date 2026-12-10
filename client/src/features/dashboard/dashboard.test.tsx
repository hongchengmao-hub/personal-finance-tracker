// Component tests for the dashboard, using the real routes with a fake API.
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MonthlySummary, TrendPoint } from '../../api/insights';
import { loggedInHandlers } from '../../test/fixtures';
import { mockApi, renderApp } from '../../test/renderApp';

// November: $5,850 in, $3,412.60 out. October: $5,600 in, $3,630 out.
const summary: MonthlySummary = {
  month: '2026-11',
  incomeCents: 585000,
  expenseCents: 341260,
  netCashFlowCents: 243740,
  savingsRatePercent: 41.7,
  previousMonth: { month: '2026-10', incomeCents: 560000, expenseCents: 363000 },
  expenseChangePercent: -6,
  recurringMonthly: { incomeCents: 0, expenseCents: 0 },
};

const trend: TrendPoint[] = [
  { month: '2026-10', incomeCents: 560000, expenseCents: 363000, netCents: 197000 },
  { month: '2026-11', incomeCents: 585000, expenseCents: 341260, netCents: 243740 },
];

const categoryTotals = [
  { categoryId: 2, name: 'Housing', color: '#4f46e5', totalCents: 150000, percent: 44 },
  { categoryId: 1, name: 'Groceries', color: '#16a34a', totalCents: 41230, percent: 12.1 },
];

const budgets = [
  {
    categoryId: 1,
    monthlyLimitCents: 50000,
    category: { id: 1, name: 'Groceries', color: '#16a34a' },
    spentCents: 41230,
    remainingCents: 8770,
    percentUsed: 82,
    isOverBudget: false,
  },
  {
    categoryId: 4,
    monthlyLimitCents: 27500,
    category: { id: 4, name: 'Dining Out', color: '#ea580c' },
    spentCents: 28640,
    remainingCents: -1140,
    percentUsed: 104,
    isOverBudget: true,
  },
];

const rentRule = {
  id: 1,
  type: 'EXPENSE',
  amountCents: 150000,
  description: 'Rent',
  frequency: 'MONTHLY',
  startDate: '2026-01-01',
  nextDueDate: '2026-12-01',
  endDate: null,
  isActive: true,
  category: { id: 2, name: 'Housing', color: '#4f46e5' },
};

function dashboardApi(overrides: Parameters<typeof mockApi>[0] = {}) {
  return mockApi({
    ...loggedInHandlers,
    'GET /api/insights/summary': { status: 200, body: summary },
    'GET /api/insights/trend': { status: 200, body: { months: trend } },
    'GET /api/insights/by-category': {
      status: 200,
      body: { month: '2026-11', type: 'EXPENSE', categories: categoryTotals },
    },
    'GET /api/budgets/status': { status: 200, body: { month: '2026-11', budgets } },
    'GET /api/recurring': { status: 200, body: { rules: [rentRule] } },
    ...overrides,
  });
}

describe('dashboard', () => {
  it('shows the month’s totals, each compared with the month before', async () => {
    dashboardApi();
    renderApp('/?month=2026-11');

    const tiles = await screen.findByRole('region', { name: 'This month in numbers' });
    const income = within(tiles).getByText('Income').closest('div')!.parentElement!;
    expect(income).toHaveTextContent('$5,850.00');
    expect(income).toHaveTextContent('+4%');
    expect(income).toHaveTextContent('vs October');

    const spending = within(tiles).getByText('Spending').closest('div')!.parentElement!;
    expect(spending).toHaveTextContent('−6%');
    // Spending went down, which is good news: green, not red.
    expect(within(spending).getByText('−6%')).toHaveClass('text-positive-ink');

    expect(within(tiles).getByText('42%')).toBeInTheDocument();
    // Budgets: $775 limit, $698.70 spent, so $76.30 left.
    expect(within(tiles).getByText('$76.30')).toBeInTheDocument();
  });

  it('lists the trend values in a table under the chart', async () => {
    dashboardApi();
    renderApp('/?month=2026-11');

    const card = await screen.findByRole('region', { name: 'Income and spending' });
    await userEvent.click(await within(card).findByText('Show the numbers'));
    const octoberRow = within(card).getByText('October 2026').closest('tr')!;
    expect(octoberRow).toHaveTextContent('$5,600.00');
    expect(octoberRow).toHaveTextContent('$3,630.00');
    expect(octoberRow).toHaveTextContent('$1,970.00');
  });

  it('shows spending by category, budgets (fullest first) and upcoming bills', async () => {
    dashboardApi();
    renderApp('/?month=2026-11');

    const spending = await screen.findByRole('region', { name: 'Where the money went' });
    expect(await within(spending).findByText('Housing')).toBeInTheDocument();
    expect(within(spending).getByText('$1,500.00')).toBeInTheDocument();
    expect(within(spending).getByText('44%')).toBeInTheDocument();

    const budgetCard = screen.getByRole('region', { name: 'Budgets' });
    const meters = await within(budgetCard).findAllByRole('progressbar');
    expect(meters[0]).toHaveAccessibleName('Dining Out budget used');
    expect(within(budgetCard).getByText('$11.40 over (104%)')).toBeInTheDocument();

    const bills = screen.getByRole('region', { name: 'Upcoming bills' });
    expect(await within(bills).findByText('Rent')).toBeInTheDocument();
    expect(within(bills).getByText('Dec 1, 2026')).toBeInTheDocument();
  });

  it('switches month, asking every card for the new month', async () => {
    const asked: string[] = [];
    dashboardApi({
      'GET /api/insights/summary': (_body, query) => {
        asked.push(`summary ${query.get('month')}`);
        return { status: 200, body: summary };
      },
      'GET /api/insights/by-category': (_body, query) => {
        asked.push(`by-category ${query.get('month')}`);
        return { status: 200, body: { categories: [] } };
      },
    });
    const router = renderApp('/?month=2026-11');
    await screen.findByText('Here’s where your money went in November 2026.');

    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(
      await screen.findByText('Here’s where your money went in October 2026.'),
    ).toBeInTheDocument();
    expect(router.state.location.search).toBe('?month=2026-10');
    await waitFor(() => expect(asked).toContain('summary 2026-10'));
    expect(asked).toContain('by-category 2026-10');
  });

  it('points a new user to the next step instead of empty charts', async () => {
    dashboardApi({
      'GET /api/insights/by-category': { status: 200, body: { categories: [] } },
      'GET /api/budgets/status': { status: 200, body: { month: '2026-11', budgets: [] } },
      'GET /api/recurring': { status: 200, body: { rules: [] } },
    });
    renderApp('/?month=2026-11');

    expect(await screen.findByText('No spending recorded this month.')).toBeInTheDocument();
    expect(await screen.findByText(/No budgets yet/)).toBeInTheDocument();
    expect(await screen.findByText(/No upcoming bills/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set a budget' })).toHaveAttribute('href', '/budgets');
  });

  it('keeps the other cards working when one request fails', async () => {
    dashboardApi({
      'GET /api/recurring': {
        status: 500,
        body: { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } },
      },
    });
    renderApp('/?month=2026-11');

    const bills = await screen.findByRole('region', { name: 'Upcoming bills' });
    expect(await within(bills).findByText('Couldn’t load this.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'This month in numbers' })).toHaveTextContent(
      '$5,850.00',
    );
  });

  it('adds a transaction without leaving the dashboard', async () => {
    dashboardApi();
    renderApp('/?month=2026-11');

    await userEvent.click(await screen.findByRole('button', { name: 'Add transaction' }));

    const dialog = await screen.findByRole('dialog', { name: 'Add transaction' });
    expect(await within(dialog).findByLabelText('Amount ($)')).toBeInTheDocument();
  });
});
