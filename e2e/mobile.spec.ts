import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('employee portal is usable on a phone with bottom navigation', async ({ page }) => {
  await signIn(page, 'EMPLOYEE');
  const bottom = page.getByRole('navigation', { name: 'Primary' });
  await expect(bottom.getByRole('link', { name: 'Schedule' })).toBeVisible();
  await bottom.getByRole('link', { name: 'Calls' }).click();
  await expect(page.locator('main h1')).toContainText('Call-outs');
  await expect(page.getByRole('button', { name: /Accept/ }).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('employee can open the leave request sheet', async ({ page }) => {
  await signIn(page, 'EMPLOYEE');
  await page.goto('/me/leave');
  await page.getByRole('button', { name: 'Request' }).click();
  await page.getByRole('button', { name: 'Submit request' }).click();
  await expect(page.getByText('Start is required')).toBeVisible();
});
