// Shared steps for the end-to-end tests.
import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'e2e-password-1';

// A new email for every test, so tests never depend on each other or on old data.
export function uniqueEmail(): string {
  return `e2e-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;
}

// Signs up a new user through the real form and waits for their dashboard.
export async function signUp(page: Page, name = 'Alex Rivera'): Promise<string> {
  const email = uniqueEmail();
  await page.goto('/register');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  const firstName = name.split(' ')[0];
  await expect(
    page.getByRole('heading', { level: 1, name: `, ${firstName}`, exact: false }),
  ).toBeVisible();
  return email;
}
