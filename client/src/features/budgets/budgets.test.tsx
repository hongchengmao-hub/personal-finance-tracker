// Component tests for the Budgets page, using the real routes with a fake API.
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BudgetStatus } from '../../api/budgets';
import { loggedInHandlers, sentBody } from '../../test/fixtures';
import { mockApi, renderApp } from '../../test/renderApp';

const groceriesBudget: BudgetStatus = {
  categoryId: 1,
  monthlyLimitCents: 50000,
  category: { id: 1, name: 'Groceries', color: '#16a34a' },
  spentCents: 41230,
  remainingCents: 8770,
  percentUsed: 82,
  isOverBudget: false,
};

const rentBudget: BudgetStatus = {
  categoryId: 2,
  monthlyLimitCents: 150000,
  category: { id: 2, name: 'Rent', color: '#4f46e5' },
  spentCents: 160000,
  remainingCents: -10000,
  percentUsed: 107,
  isOverBudget: true,
};

function statusOf(budgets: BudgetStatus[]) {
  return { status: 200, body: { month: '2026-11', budgets } };
}

describe('budgets page', () => {
  it('shows each budget’s spending, and totals for the month', async () => {
    mockApi({
      ...loggedInHandlers,
      'GET /api/budgets/status': statusOf([groceriesBudget, rentBudget]),
    });
    renderApp('/budgets?month=2026-11');

    expect(await screen.findByText('November 2026')).toBeInTheDocument();
    expect(await screen.findByText('$87.70 left (82% used)')).toBeInTheDocument();
    expect(screen.getByText('$100.00 over (107%)')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Groceries budget used' })).toHaveAttribute(
      'aria-valuenow',
      '82',
    );
    // Totals: $2,000 budgeted, $2,012.30 spent, so $12.30 over.
    expect(screen.getByText('$2,000.00')).toBeInTheDocument();
    expect(screen.getByText('$2,012.30')).toBeInTheDocument();
    expect(screen.getByText('Over budget')).toBeInTheDocument();
  });

  it('moves between months, keeping the month in the URL', async () => {
    const askedMonths: (string | null)[] = [];
    mockApi({
      ...loggedInHandlers,
      'GET /api/budgets/status': (_body, query) => {
        askedMonths.push(query.get('month'));
        return statusOf([groceriesBudget]);
      },
    });
    const router = renderApp('/budgets?month=2026-01');

    await screen.findByText('January 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(await screen.findByText('December 2025')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?month=2025-12');
    await waitFor(() => expect(askedMonths).toEqual(['2026-01', '2025-12']));
  });

  it('invites the user to set a first budget', async () => {
    mockApi({ ...loggedInHandlers, 'GET /api/budgets/status': statusOf([]) });
    renderApp('/budgets?month=2026-11');

    expect(await screen.findByText('No budgets yet.')).toBeInTheDocument();
  });

  it('sets a budget on an expense category that doesn’t have one', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'GET /api/budgets/status': statusOf([groceriesBudget]),
      'PUT /api/budgets/2': { status: 200, body: {} },
    });
    renderApp('/budgets?month=2026-11');
    await screen.findByText('Groceries');

    await userEvent.click(screen.getByRole('button', { name: 'Set budget' }));
    const dialog = await screen.findByRole('dialog', { name: 'Set budget' });
    const picker = within(dialog).getByLabelText('Category');
    // Groceries already has a budget and Salary is income, so only Rent is offered.
    expect(within(picker).queryByRole('option', { name: 'Groceries' })).not.toBeInTheDocument();
    expect(within(picker).queryByRole('option', { name: 'Salary' })).not.toBeInTheDocument();

    await userEvent.selectOptions(picker, 'Rent');
    await userEvent.type(within(dialog).getByLabelText('Monthly limit ($)'), '1,500');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Set budget' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBody(fetchMock, 'PUT', '/api/budgets/2')).toEqual({ monthlyLimitCents: 150000 });
  });

  it('changes an existing limit', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'GET /api/budgets/status': statusOf([groceriesBudget]),
      'PUT /api/budgets/1': { status: 200, body: {} },
    });
    renderApp('/budgets?month=2026-11');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Groceries budget' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change budget' });
    const limitInput = within(dialog).getByLabelText('Monthly limit ($)');
    expect(limitInput).toHaveValue('500.00');

    await userEvent.clear(limitInput);
    await userEvent.type(limitInput, '600');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save limit' }));

    await waitFor(() =>
      expect(sentBody(fetchMock, 'PUT', '/api/budgets/1')).toEqual({ monthlyLimitCents: 60000 }),
    );
  });

  it('removes a budget after confirming', async () => {
    let budgets = [groceriesBudget];
    mockApi({
      ...loggedInHandlers,
      'GET /api/budgets/status': () => statusOf(budgets),
      'DELETE /api/budgets/1': () => {
        budgets = [];
        return { status: 204 };
      },
    });
    renderApp('/budgets?month=2026-11');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Groceries budget' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove budget?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(await screen.findByText('No budgets yet.')).toBeInTheDocument();
  });
});
