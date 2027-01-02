import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers';

const open = async (page: Page, path: string) => { await page.goto(path); await expect(page.locator('main h1').first()).toBeVisible(); };
const confirm = async (page: Page, button: string, reason?: string) => {
  const dialog = page.getByRole('dialog').last();
  if (reason) await dialog.getByRole('textbox').fill(reason);
  await dialog.getByRole('button', { name: button, exact: true }).click();
};

const MODULES: Record<string, string[]> = {
  '/motor-coach': ['Trips', 'Driver calls', 'Drivers', 'Routes'],
  '/safety': ['Occurrences', 'Incidents', 'Investigations', 'Corrective actions'],
  '/regulatory': ['Certificates', 'Renewal reminders'],
  '/training': ['Courses', 'Schedule', 'Completions', 'Competencies', 'Recurring requirements'],
  '/workforce-groups': ['Shifts', 'Groups'],
  '/analytics': ['Demand forecast', 'Shortages', 'Fatigue risk', 'Workforce planning'],
  '/operations': ['Events', 'Train status'],
};
for (const [path, tabs] of Object.entries(MODULES)) {
  test(`${path}: every tab loads, and every form validates`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, 'ADMIN');
    await open(page, path);
    for (const tab of tabs) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      await expect(page.locator('main table tbody tr, main .recharts-surface').first()).toBeVisible();
      const add = page.getByRole('button', { name: /^Add / });
      if (await add.count()) {
        await add.click();
        await page.getByRole('dialog').getByRole('button', { name: /^Save / }).click();
        await expect(page.getByRole('dialog').getByText(/is required$/).first()).toBeVisible();
        await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
    }
    expect(errors).toEqual([]);
  });
}

test('a safety occurrence is reported, reviewed and escalated', async ({ page }) => {
  await signIn(page, 'SUPERVISOR');
  await open(page, '/safety');
  await page.getByRole('button', { name: 'Add occurrence' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill('Broken handrail');
  await form.getByLabel('Type').selectOption('HAZARD');
  await form.getByLabel('Occurred at').fill('2027-01-01T08:00');
  await form.getByLabel('Location').fill('Yard track 2');
  await form.getByLabel('What happened').fill('Handrail loose on car 12');
  await form.getByRole('button', { name: 'Save occurrence' }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole('button', { name: 'Broken handrail' }).click();
  await page.getByRole('button', { name: 'Start review' }).click();
  await confirm(page, 'Start review');
  await page.getByRole('button', { name: 'Escalate to incident' }).click();
  await confirm(page, 'Escalate to incident', 'Repeat defect on this car series');
  await expect(page.getByRole('dialog').getByText('Repeat defect on this car series')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Edit' })).toHaveCount(0);
});

test('a dispatcher can report an occurrence but not manage it', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await open(page, '/safety');
  await expect(page.getByRole('button', { name: 'Add occurrence' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch left lined against movement' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start review' })).toHaveCount(0);
});

test('a manager reads module records without changing them, and an employee sees no module', async ({ page, browser }) => {
  await signIn(page, 'MANAGER');
  await open(page, '/training');
  await expect(page.locator('main tbody tr').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add / })).toHaveCount(0);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, 'EMPLOYEE');
  await other.goto('/training');
  await expect(other.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await other.context().close();
});

test('a failed module request shows an error and recovers', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await page.evaluate(() => localStorage.setItem('crewrail.mockFail', '^/v1/(training|operational-events)'));
  await open(page, '/training');
  const retry = page.getByRole('button', { name: /retry|try again/i }).first();
  await expect(retry).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => localStorage.removeItem('crewrail.mockFail'));
  await retry.click();
  await expect(page.getByRole('button', { name: 'Operating rules' })).toBeVisible();
});

test('a train delay is recorded and shows its effect on crew', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await open(page, '/operations/trains');
  const delay = page.getByRole('button', { name: /^Delay: train/ }).first();
  const train = (await delay.getAttribute('aria-label'))!.replace('Delay: train ', '');
  await delay.click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Save event' }).click();
  await expect(form.getByText('Delay (minutes) is required')).toBeVisible();
  await form.getByLabel('Delay (minutes)').fill('75');
  await form.getByLabel('What happened').fill('Frozen switch');
  await form.getByRole('button', { name: 'Save event' }).click();
  await expect(form).toHaveCount(0);
  await expect(page.locator('tbody tr', { hasText: train }).getByText('Delayed').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Events' }).click();
  await page.locator('tbody tr').first().getByRole('button').click();
  await expect(page.getByText('Effect on crew')).toBeVisible();
  await expect(page.getByText(/^Affected assignments \([1-9]/)).toBeVisible();
  await expect(page.getByText('Crew availability after the event')).toBeVisible();
});

test('a dispatcher cannot decide a duty exception', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await open(page, '/duty-rest/exceptions');
  await page.locator('tbody tr', { hasText: 'Pending' }).first().getByRole('button').click();
  await expect(page.getByRole('button', { name: 'Withdraw' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);
});

test('a duty exception is decided by a supervisor, with a reason', async ({ page }) => {
  await signIn(page, 'SUPERVISOR');
  await open(page, '/duty-rest/exceptions');
  await page.locator('tbody tr', { hasText: 'Pending' }).first().getByRole('button').click();
  await page.getByRole('button', { name: 'Approve' }).click();
  await confirm(page, 'Approve');
  await expect(page.getByText(/at least 10 characters for the audit record/)).toBeVisible();
  await confirm(page, 'Approve', 'Relief crew confirmed for 22:00');
  await expect(page.getByRole('dialog').getByText('Approved', { exact: true }).first()).toBeVisible();
});

test('an active rule can be disabled with a reason', async ({ page }) => {
  await signIn(page, 'MANAGER');
  await open(page, '/rules/RULE-0001');
  await page.getByRole('button', { name: 'Disable' }).click();
  await confirm(page, 'Disable', 'Replaced by the new agreement');
  await expect(page.getByRole('button', { name: 'Enable' })).toBeVisible();
});

test('notification channels, escalation and notices can be managed', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, '/admin/notifications');
  await page.getByRole('tab', { name: 'Channels' }).click();
  await page.locator('#ch-SMS-retries').fill('20');
  await expect(page.getByText('Enter a whole number from 0 to 10')).toBeVisible();
  await page.locator('#ch-SMS-retries').fill('4');
  await page.getByRole('button', { name: 'Save SMS settings' }).click();
  await expect(page.getByText('Channel settings saved')).toBeVisible();
  await page.getByRole('tab', { name: 'Escalation' }).click();
  await expect(page.getByRole('button', { name: 'Unfilled vacancy' })).toBeVisible();
  await page.getByRole('tab', { name: 'Notices' }).click();
  await page.getByRole('button', { name: 'Spring general bid' }).click();
  await expect(page.getByText(/of 120 employees have acknowledged/)).toBeVisible();
});

test('privacy: deletion request, retention change and hold release', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, '/admin/privacy');
  await page.getByRole('button', { name: 'Log request' }).click();
  await page.locator('#pr-kind').selectOption('DELETION');
  await page.getByRole('dialog').getByRole('button', { name: 'Log request' }).click();
  await expect(page.getByText('Employee is required')).toBeVisible();
  await page.locator('#pr-emp').selectOption({ index: 1 });
  await page.locator('#pr-detail').fill('Delete my old address history');
  await page.getByRole('dialog').getByRole('button', { name: 'Log request' }).click();
  await expect(page.locator('tbody').getByText('deletion')).toBeVisible();
  await page.getByRole('tab', { name: 'Retention' }).click();
  await page.getByRole('button', { name: /^Edit retention of/ }).first().click();
  await page.locator('#rt-years').fill('9');
  await page.locator('#rt-reason').fill('New records schedule approved');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('tbody').getByText('9 years')).toBeVisible();
  await page.getByRole('tab', { name: 'Legal holds' }).click();
  await page.getByRole('button', { name: /^Release / }).first().click();
  await confirm(page, 'Release hold', 'Investigation closed by legal');
  await expect(page.getByRole('button', { name: /^Release / })).toHaveCount(0);
});

test('leave can be recorded for an employee', async ({ page }) => {
  await signIn(page, 'SUPERVISOR');
  await open(page, '/leave');
  await page.getByRole('button', { name: 'Record leave' }).click();
  await page.locator('#rl-emp').selectOption({ index: 2 });
  await page.locator('#rl-from').fill('2027-01-01T08:00');
  await page.locator('#rl-to').fill('2027-01-01T07:00');
  await page.locator('#rl-note').fill('Called in sick at 07:00');
  await page.getByRole('dialog').getByRole('button', { name: 'Record leave' }).click();
  await expect(page.getByText('End must be after start')).toBeVisible();
  await page.locator('#rl-to').fill('2027-01-02T08:00');
  await page.getByRole('dialog').getByRole('button', { name: 'Record leave' }).click();
  await expect(page.getByText('Leave recorded')).toBeVisible();
});

test('vacation allocation criteria can be reordered and saved', async ({ page }) => {
  await signIn(page, 'SCHEDULER');
  await open(page, '/vacation');
  await page.getByRole('tab', { name: 'Entitlements & periods' }).click();
  await page.getByRole('button', { name: 'Move Terminal limits up' }).click();
  await expect(page.getByRole('list', { name: 'Allocation criteria in order' }).getByRole('listitem').first()).toContainText('Terminal limits');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Vacation settings saved')).toBeVisible();
});

test('the ERP connector is listed and a sync schedule needs a time', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, '/integrations/erp');
  await page.getByRole('tab', { name: 'Schedule' }).click();
  await expect(page.getByRole('button', { name: 'Synchronize now' })).toBeDisabled();
  await page.getByRole('switch', { name: 'Run automatically' }).click();
  await expect(page.getByText('Choose a time')).toBeVisible();
  await page.locator('#sy-t').fill('02:30');
  await page.getByRole('button', { name: 'Save schedule' }).click();
  await expect(page.getByText('Schedule saved')).toBeVisible();
});

test('service information shows what is missing, and exports offer a download when ready', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, '/service');
  await expect(page.getByText('Recovery point objective')).toBeVisible();
  expect(await page.getByText('Not provided').count()).toBeGreaterThan(5);
  await open(page, '/data-exports');
  await page.getByRole('button', { name: 'Year-end copy 2026' }).click();
  await expect(page.getByRole('link', { name: 'Download export' })).toBeVisible();
});

test('an employee manages availability, rest and privacy requests', async ({ page }) => {
  await signIn(page, 'EMPLOYEE');
  await open(page, '/me/availability');
  await page.getByRole('button', { name: 'Add period' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Availability').selectOption('PREFERRED');
  await form.getByLabel('From').fill('2027-02-01T08:00');
  await form.getByLabel('To', { exact: false }).last().fill('2027-02-01T16:00');
  await form.getByRole('button', { name: 'Save period' }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Prefer to work' })).toBeVisible();
  await open(page, '/me/rest');
  await page.getByRole('button', { name: 'Request', exact: true }).click();
  await expect(page.locator('#ml-type option')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await open(page, '/me/qualifications');
  await open(page, '/me/privacy');
  await page.getByRole('button', { name: 'See my information' }).click();
  await expect(page.getByRole('dialog').getByText('Answer due')).toBeVisible();
});

test('the attendance report shows worked hours per employee', async ({ page }) => {
  await signIn(page, 'MANAGER');
  await open(page, '/reports/attendance');
  await expect(page.getByRole('heading', { level: 1, name: 'Attendance & timesheets' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Worked hours', exact: true })).toBeVisible();
  await expect(page.locator('tbody tr').nth(1)).toBeVisible();
});
