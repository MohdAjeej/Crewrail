import { expect, type Page } from '@playwright/test';

export const ROLE_LABEL = {
  ADMIN: 'System Administrator',
  DISPATCHER: 'Crew Caller / Dispatcher',
  SCHEDULER: 'Scheduler',
  SUPERVISOR: 'Supervisor',
  MANAGER: 'Manager',
  EMPLOYEE: 'Railway Employee',
} as const;
export type Role = keyof typeof ROLE_LABEL;

export async function signIn(page: Page, role: Role) {
  await page.goto('/login');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await page.getByRole('button', { name: new RegExp(`^${ROLE_LABEL[role].replace(/[/]/g, '\\/')}`) }).click();
  await page.getByRole('button', { name: /^Continue as/ }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.locator('main h1').first()).toBeVisible();
}
