// Component tests for the Recurring page, using the real routes with a fake API.
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RecurringRule } from '../../api/recurring';
import { loggedInHandlers, sentBody } from '../../test/fixtures';
import { mockApi, renderApp } from '../../test/renderApp';

function makeRule(overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id: 1,
    type: 'EXPENSE',
    amountCents: 150000,
    description: 'Rent',
    frequency: 'MONTHLY',
    startDate: '2026-01-01',
    nextDueDate: '2026-12-01',
    endDate: null,
    isActive: true,
    category: { id: 2, name: 'Rent', color: '#4f46e5' },
    ...overrides,
  };
}

const rent = makeRule({});
const gym = makeRule({
  id: 2,
  description: 'Gym',
  amountCents: 2900,
  isActive: false,
  category: { id: 1, name: 'Groceries', color: '#16a34a' },
});
const oldPhone = makeRule({
  id: 3,
  description: 'Phone plan',
  amountCents: 3500,
  endDate: '2026-06-30',
  nextDueDate: '2026-07-01',
});

function rulesOf(rules: RecurringRule[]) {
  return { status: 200, body: { rules } };
}

describe('recurring page', () => {
  it('shows when each rule is next due, or that it is paused or ended', async () => {
    mockApi({ ...loggedInHandlers, 'GET /api/recurring': rulesOf([rent, gym, oldPhone]) });
    renderApp('/recurring');

    const rentRow = (await screen.findByText('Rent', { selector: 'p.font-medium' })).closest('tr')!;
    expect(within(rentRow).getByText('Monthly')).toBeInTheDocument();
    expect(within(rentRow).getByText('Dec 1, 2026')).toBeInTheDocument();
    expect(within(rentRow).getByText('−$1,500.00')).toBeInTheDocument();

    const gymRow = screen.getByText('Gym').closest('tr')!;
    expect(within(gymRow).getByText('Paused')).toBeInTheDocument();
    expect(within(gymRow).getByRole('button', { name: 'Resume Gym' })).toBeInTheDocument();

    const phoneRow = screen.getByText('Phone plan').closest('tr')!;
    expect(within(phoneRow).getByText('Ended')).toBeInTheDocument();
    expect(within(phoneRow).queryByRole('button', { name: /Pause|Resume/ })).toBeNull();
  });

  it('adds a rule, then asks the API to create any transactions now due', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'GET /api/recurring': rulesOf([]),
      'POST /api/recurring': { status: 201, body: { rule: rent } },
    });
    renderApp('/recurring');

    await userEvent.click((await screen.findAllByRole('button', { name: 'Add recurring' }))[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Add recurring' });
    await userEvent.type(within(dialog).getByLabelText('Description'), 'Netflix');
    await userEvent.type(within(dialog).getByLabelText('Amount ($)'), '15.49');
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'Groceries');
    await userEvent.selectOptions(within(dialog).getByLabelText('Repeats'), 'Monthly');
    await userEvent.clear(within(dialog).getByLabelText('Start date'));
    await userEvent.type(within(dialog).getByLabelText('Start date'), '2026-12-05');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add recurring' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBody(fetchMock, 'POST', '/api/recurring')).toEqual({
      description: 'Netflix',
      amountCents: 1549,
      categoryId: 1,
      frequency: 'MONTHLY',
      startDate: '2026-12-05',
      endDate: null,
    });
    // Called once when the app loaded, and again right after the rule was created.
    const generateCalls = fetchMock.mock.calls.filter(([url]) => url === '/api/recurring/generate');
    expect(generateCalls).toHaveLength(2);
  });

  it('rejects an end date before the start date', async () => {
    const fetchMock = mockApi({ ...loggedInHandlers, 'GET /api/recurring': rulesOf([]) });
    renderApp('/recurring');

    await userEvent.click((await screen.findAllByRole('button', { name: 'Add recurring' }))[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Add recurring' });
    await userEvent.type(within(dialog).getByLabelText('Description'), 'Netflix');
    await userEvent.type(within(dialog).getByLabelText('Amount ($)'), '15.49');
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'Groceries');
    await userEvent.clear(within(dialog).getByLabelText('Start date'));
    await userEvent.type(within(dialog).getByLabelText('Start date'), '2026-12-05');
    await userEvent.type(within(dialog).getByLabelText('End date (optional)'), '2026-11-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add recurring' }));

    expect(
      await within(dialog).findByText('The end date must be on or after the start date'),
    ).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/recurring')).toBeUndefined();
  });

  it('edits a rule without changing its schedule', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'GET /api/recurring': rulesOf([rent]),
      'PATCH /api/recurring/1': { status: 200, body: { rule: rent } },
    });
    renderApp('/recurring');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Rent' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit recurring' });
    expect(within(dialog).queryByLabelText('Repeats')).not.toBeInTheDocument();
    expect(within(dialog).getByText(/Repeats monthly, starting Jan 1, 2026/)).toBeInTheDocument();

    const amountInput = within(dialog).getByLabelText('Amount ($)');
    await userEvent.clear(amountInput);
    await userEvent.type(amountInput, '1550');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBody(fetchMock, 'PATCH', '/api/recurring/1')).toEqual({
      description: 'Rent',
      amountCents: 155000,
      categoryId: 2,
      endDate: null,
    });
  });

  it('pauses a rule', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'GET /api/recurring': rulesOf([rent]),
      'PATCH /api/recurring/1': { status: 200, body: { rule: { ...rent, isActive: false } } },
    });
    renderApp('/recurring');

    await userEvent.click(await screen.findByRole('button', { name: 'Pause Rent' }));

    await waitFor(() =>
      expect(sentBody(fetchMock, 'PATCH', '/api/recurring/1')).toEqual({ isActive: false }),
    );
  });

  it('deletes a rule after confirming', async () => {
    let rules = [rent];
    mockApi({
      ...loggedInHandlers,
      'GET /api/recurring': () => rulesOf(rules),
      'DELETE /api/recurring/1': () => {
        rules = [];
        return { status: 204 };
      },
    });
    renderApp('/recurring');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Rent' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete recurring item?' });
    expect(dialog).toHaveTextContent('Transactions it already added are kept');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Nothing repeats yet.')).toBeInTheDocument();
  });
});
