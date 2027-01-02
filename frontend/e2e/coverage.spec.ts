import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

const source = readFileSync('src/app/routes.tsx', 'utf8');
const paths = Array.from(source.matchAll(/^\s*\['([^']+)', P\./gm), m => m[1]);
const examples: Record<string, string> = {
  employees: 'emp-0001', 'duty-rest': 'emp-0001', boards: 'BRD-0001', vacancies: 'VAC-0001',
  calling: 'CALL-0004', rules: 'RULE-0001', bidding: 'BID-2027-01', master: 'terminals', reports: 'attendance', integrations: 'payroll',
  operations: 'trains', 'motor-coach': 'drivers', safety: 'investigations', regulatory: 'reminders', training: 'completions', 'workforce-groups': 'groups', analytics: 'fatigue',
};

const own = (role: string) => paths.filter(p => /^me(\/|$)/.test(p) === (role === 'EMPLOYEE'));
const half = Math.ceil(own('ADMIN').length / 2);
// The admin sweep is split only to keep each test short; together the parts visit every route.
for (const [role, part, list] of [
  ['ADMIN', ' (1 of 2)', own('ADMIN').slice(0, half)],
  ['ADMIN', ' (2 of 2)', own('ADMIN').slice(half)],
  ['EMPLOYEE', '', own('EMPLOYEE')],
] as const) {
  test(`${role} protected route layouts${part}`, async ({ page }) => {
    test.setTimeout(240000);
    expect(paths.length).toBeGreaterThan(50);
    const issues: string[] = [];
    page.on('pageerror', error => issues.push(page.url() + ' ' + error.message));
    page.on('console', msg => {
      if (msg.type() === 'error') console.warn(page.url(), msg.text().slice(0, 160));
    });
    await signIn(page, role);
    for (const path of list) {
      const url = '/' + path.replace(/:\w+/, examples[path.split('/')[0]] ?? 'missing-record');
      await page.evaluate(target => {
        history.pushState({}, '', target);
        dispatchEvent(new PopStateEvent('popstate'));
      }, url);
      await page.waitForLoadState('networkidle', { timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(350);
      await expect(page.locator('main')).toBeVisible();
      for (const width of [768, 390, 320, 360, 375, 414, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 850 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (overflow > 1) {
          const culprit = await page.locator('main *').evaluateAll(nodes =>
            nodes.find(n => n.getBoundingClientRect().right > innerWidth + 1 && !n.closest('.overflow-auto, .overflow-x-auto, .overflow-hidden'))?.outerHTML.slice(0, 140));
          issues.push(url + ' overflow ' + overflow + ' at ' + width + ' ' + culprit);
        }
      }
    }
    expect(issues).toEqual([]);
  });
}

test('editing a duty projection clears the previous decision', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await page.goto('/duty-rest/emp-0001');
  const project = page.getByRole('button', { name: 'Project', exact: true });
  await project.click();
  await expect(page.getByText(/· projected/i)).toBeVisible();
  await page.locator('#pj-min').fill('1.5');
  await expect(project).toBeDisabled();
  await expect(page.getByText(/· projected/i)).toHaveCount(0);
});
