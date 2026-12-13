// Adding a transaction: the form, the API, the database, and every place that shows it.
import { expect, test } from '@playwright/test';
import { signUp } from './helpers';

test('an added expense shows in the list and in the dashboard totals', async ({ page }) => {
  await signUp(page);

  await page.getByRole('link', { name: 'Transactions' }).click();
  // A new user's empty list has its own "Add transaction" button too; use the header's.
  await page.getByRole('button', { name: 'Add transaction' }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Add transaction' });
  await dialog.getByLabel('Description').fill('Team lunch');
  await dialog.getByLabel('Amount ($)').fill('12.50');
  // The date defaults to today.
  await dialog.getByLabel('Category').selectOption({ label: 'Dining Out' });
  await dialog.getByRole('button', { name: 'Add transaction' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole('row', { name: /Team lunch/ });
  await expect(row).toContainText('Dining Out');
  await expect(row).toContainText('$12.50');
  await expect(page.getByText('1 found')).toBeVisible();

  // The dashboard reads the same data through the reports API.
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByText('$12.50').first()).toBeVisible();
});
