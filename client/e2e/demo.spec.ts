// "Try the demo": no account needed, and a year of sample data is ready straight away.
import { expect, test } from '@playwright/test';

test('a visitor can try the demo with a year of sample data', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Try the demo' }).click();

  await expect(page.getByRole('heading', { level: 1, name: ', Demo', exact: false })).toBeVisible();
  await expect(page.getByText(/resets the next time someone starts the demo/)).toBeVisible();
  // The monthly rent is one of the upcoming bills.
  await expect(page.getByText('Rent', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Transactions' }).click();
  // Hundreds of transactions across 12 months.
  await expect(page.getByText(/^\d{3} found$/)).toBeVisible();
});
