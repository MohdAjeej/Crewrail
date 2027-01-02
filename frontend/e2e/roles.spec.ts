import { expect, test } from '@playwright/test';
import { signIn, type Role } from './helpers';

const HOMES: Record<Role, { url: RegExp; heading: RegExp; navHas: string[]; navLacks: string[]; forbidden: string }> = {
  ADMIN: { url: /\/admin\/dashboard/, heading: /Operations overview/, navHas: ['Users & roles', 'Integrations', 'Audit log', 'Rail safety', 'Operational updates'], navLacks: [], forbidden: '/me' },
  DISPATCHER: { url: /\/dispatcher\/dashboard/, heading: /Dispatcher dashboard/, navHas: ['Control room', 'Crew calling'], navLacks: ['Users & roles', 'Integrations'], forbidden: '/admin/users' },
  SCHEDULER: { url: /\/scheduler\/dashboard/, heading: /Scheduler dashboard/, navHas: ['Scheduling'], navLacks: ['Users & roles'], forbidden: '/admin/audit' },
  SUPERVISOR: { url: /\/supervisor\/dashboard/, heading: /Supervisor dashboard/, navHas: ['Approvals'], navLacks: ['Integrations'], forbidden: '/integrations' },
  MANAGER: { url: /\/manager\/dashboard/, heading: /Management analytics/, navHas: ['Reports'], navLacks: ['Users & roles', 'Control room'], forbidden: '/control-room' },
  EMPLOYEE: { url: /\/me$/, heading: /Hello/, navHas: ['My schedule', 'Call-outs'], navLacks: ['Employees', 'Control room', 'Approvals', 'Training', 'Operational updates'], forbidden: '/employees' },
};

for (const [role, h] of Object.entries(HOMES) as [Role, (typeof HOMES)[Role]][]) {
  test.describe(`${role} role`, () => {
    test('lands on its dashboard with role-filtered navigation', async ({ page }) => {
      await signIn(page, role);
      await expect(page).toHaveURL(h.url);
      await expect(page.locator('main h1').first()).toHaveText(h.heading);
      const nav = page.getByRole('navigation', { name: 'Main navigation' });
      for (const item of h.navHas) await expect(nav.getByRole('link', { name: item, exact: false }).first()).toBeVisible();
      for (const item of h.navLacks) await expect(nav.getByRole('link', { name: item, exact: true })).toHaveCount(0);
    });

    test('is denied a forbidden route', async ({ page }) => {
      await signIn(page, role);
      await page.goto(h.forbidden);
      await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    });
  });
}

test('mock environment is clearly labelled', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await expect(page.getByText(/MOCK ENVIRONMENT/)).toBeVisible();
});
