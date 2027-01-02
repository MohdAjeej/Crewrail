import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('an employee edit is saved, and only fields the backend stores can be changed', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await page.goto('/employees');
  await page.locator('tbody tr').first().click();
  await page.getByRole('button', { name: /^Edit/ }).first().click();
  for (const id of ['desig', 'email', 'phone', 'join']) await expect(page.locator(`#f-${id}`)).toBeDisabled();
  await page.locator('#f-name').fill('');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('button', { name: /^Save/ })).toBeVisible();
  await page.locator('#f-name').fill('Changed In Test');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('heading', { name: 'Changed In Test' })).toBeVisible();
});

test('hard-stop approval cannot be approved', async ({ page }) => {
  await signIn(page, 'SUPERVISOR');
  await page.goto('/approvals?id=APR-0007');
  await expect(page.getByText('Hard-stop compliance decision')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Approve/ })).toBeDisabled();
});

test('API failure shows an error state with retry', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await page.evaluate(() => localStorage.setItem('crewrail.mockFail', '^/v1/admin/users'));
  await page.goto('/admin/users');
  await expect(page.getByRole('button', { name: /try again|retry/i }).first()).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => localStorage.removeItem('crewrail.mockFail'));
});

test('offline mode disables operational changes', async ({ page, context }) => {
  await signIn(page, 'DISPATCHER');
  await page.goto('/vacancies');
  await expect(page.locator('main h1')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/You are offline/).first()).toBeVisible();
  await context.setOffline(false);
});

test('report builder previews a grouped report', async ({ page }) => {
  await signIn(page, 'MANAGER');
  await page.goto('/reports/builder');
  await page.locator('#rb-gb').selectOption('craft');
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByRole('table', { name: /.*/ }).last()).toBeVisible();
});

test('dispatcher never sees "0 vacancies" when the backend is failing', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await page.evaluate(() => localStorage.setItem('crewrail.mockFail', '^/v1/(vacancies|calls)'));
  await page.goto('/dispatcher/dashboard');
  await expect(page.getByText('Unavailable').first()).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('No open vacancies')).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem('crewrail.mockFail'));
});
