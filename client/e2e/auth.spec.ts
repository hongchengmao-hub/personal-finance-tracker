// Sign up, log out, and log back in, through the real UI, API and database.
import { expect, test } from '@playwright/test';
import { PASSWORD, signUp } from './helpers';

test('a new user can sign up, log out, and log back in to the page they asked for', async ({
  page,
}) => {
  const email = await signUp(page);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // A logged-out visitor who opens a private page is sent to log in first...
  await page.goto('/budgets');
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();

  // ...and lands back on that page afterwards.
  await expect(page.getByRole('heading', { level: 1, name: 'Budgets' })).toBeVisible();
  await expect(page).toHaveURL(/\/budgets$/);
});

test('a wrong password is refused', async ({ page }) => {
  const email = await signUp(page);
  await page.getByRole('button', { name: 'Log out' }).click();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
});
