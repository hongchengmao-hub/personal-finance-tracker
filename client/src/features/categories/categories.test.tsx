// Component tests for the Categories page, using the real routes with a fake API.
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loggedInHandlers, sampleCategories, sentBody } from '../../test/fixtures';
import { mockApi, renderApp } from '../../test/renderApp';

function conflict(message: string) {
  return { status: 409, body: { error: { code: 'CONFLICT', message } } };
}

async function openAddForm() {
  await userEvent.click(await screen.findByRole('button', { name: 'Add category' }));
  return screen.findByRole('dialog', { name: 'Add category' });
}

describe('categories page', () => {
  it('lists expense and income categories separately', async () => {
    mockApi(loggedInHandlers);
    renderApp('/categories');

    const expenses = await screen.findByRole('region', { name: /Expenses/ });
    expect(within(expenses).getByText('Groceries')).toBeInTheDocument();
    expect(within(expenses).getByText('Rent')).toBeInTheDocument();
    const income = screen.getByRole('region', { name: /Income/ });
    expect(within(income).getByText('Salary')).toBeInTheDocument();
  });

  it('adds a category with the chosen type and color', async () => {
    let categories = [...sampleCategories];
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'GET /api/categories': () => ({ status: 200, body: { categories } }),
      'POST /api/categories': (body) => {
        const created = { id: 9, ...(body as { name: string }), type: 'INCOME', color: '#0d9488' };
        categories = [...categories, created as (typeof categories)[number]];
        return { status: 201, body: { category: created } };
      },
    });
    renderApp('/categories');

    const dialog = await openAddForm();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Side gigs');
    await userEvent.click(within(dialog).getByLabelText('Income'));
    await userEvent.click(within(dialog).getByLabelText('Teal'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add category' }));

    const income = screen.getByRole('region', { name: /Income/ });
    expect(await within(income).findByText('Side gigs')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/categories')).toEqual({
      name: 'Side gigs',
      type: 'INCOME',
      color: '#0d9488',
    });
  });

  it('shows a duplicate name on the name field', async () => {
    mockApi({
      ...loggedInHandlers,
      'POST /api/categories': conflict('You already have a category with this name'),
    });
    renderApp('/categories');

    const dialog = await openAddForm();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Rent');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add category' }));

    expect(
      await within(dialog).findByText('You already have a category with this name'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
  });

  it('edits the name and color, but not the type', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'PATCH /api/categories/1': { status: 200, body: { category: sampleCategories[0] } },
    });
    renderApp('/categories');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Groceries' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit category' });
    expect(within(dialog).queryByLabelText('Income')).not.toBeInTheDocument();
    expect(within(dialog).getByText(/That can’t be changed/)).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText('Name');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Food');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBody(fetchMock, 'PATCH', '/api/categories/1')).toEqual({
      name: 'Food',
      color: '#16a34a',
    });
  });

  it('explains why a category in use can’t be deleted, and keeps the dialog open', async () => {
    mockApi({
      ...loggedInHandlers,
      'DELETE /api/categories/2': conflict(
        'This category is used by transactions or recurring rules. Move or delete them first.',
      ),
    });
    renderApp('/categories');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Rent' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete category?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This category is used by transactions or recurring rules',
    );
  });

  it('deletes an unused category', async () => {
    let categories = [...sampleCategories];
    mockApi({
      ...loggedInHandlers,
      'GET /api/categories': () => ({ status: 200, body: { categories } }),
      'DELETE /api/categories/2': () => {
        categories = categories.filter((category) => category.id !== 2);
        return { status: 204 };
      },
    });
    renderApp('/categories');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Rent' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete category?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText('Rent')).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
