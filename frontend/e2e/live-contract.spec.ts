import { expect, test, type Page } from '@playwright/test';
import type { AddressInfo } from 'node:net';
import type { ViteDevServer } from 'vite';
import { ID, contractStub, type Stub } from './contractStub';
import { ROLE_LABEL, type Role } from './helpers';

/** The live application, with no mock code, against the strict contract stub. Proves requests, not the real backend's replies. */
let server: ViteDevServer;
let base = '';
test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  Object.assign(process.env, { VITE_API_MODE: 'live', VITE_API_BASE_URL: '', VITE_DEV_PROXY_TARGET: 'http://localhost:9', VITE_ENABLE_DEV_LOGIN: 'true' });
  const { createServer } = await import('vite');
  server = await createServer({ configLoader: 'runner', mode: 'e2e', logLevel: 'error',
    // Every dependency is found before the first page opens; finding one later reloads the page in the middle of a test.
    optimizeDeps: { entries: ['index.html', 'src/app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}', '!**/*.test.*'] },
    cacheDir: `node_modules/.vite-contract-e2e-${process.env.TEST_PARALLEL_INDEX}`, server: { host: 'localhost', port: 5230 + Number(process.env.TEST_PARALLEL_INDEX) * 10, strictPort: false, open: false } });
  await server.listen();
  base = `http://localhost:${(server.httpServer!.address() as AddressInfo).port}`;
  const page = await browser.newPage();
  await page.goto(`${base}/login`, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: /^Continue as/ })).toBeVisible({ timeout: 60_000 });
  await page.close();
});
test.afterAll(async () => { await server?.close(); });

let stub: Stub;
let crashes: string[];
test.beforeEach(async ({ context, page }) => {
  test.setTimeout(90_000);
  stub = await contractStub(context);
  crashes = [];
  page.on('pageerror', (e) => crashes.push(`${page.url()} ${e.message}`));
});
test.afterEach(() => {
  expect(stub.violations).toEqual([]);
  expect(crashes).toEqual([]);
});

async function signIn(page: Page, role: Role) {
  await page.goto(`${base}/login`);
  await page.getByRole('button', { name: new RegExp(`^${ROLE_LABEL[role].replace(/\//g, '\\/')}`) }).click();
  if (role === 'EMPLOYEE') {
    await expect(page.locator('#dev-user')).toHaveValue('');
    await page.locator('#dev-user').fill(ID.emp);
  }
  await page.getByRole('button', { name: /^Continue as/ }).click();
  await expect(page.locator('main h1').first()).toBeVisible();
}
const open = async (page: Page, path: string) => { await page.goto(base + path); await expect(page.locator('main h1').first()).toBeVisible(); };
const confirm = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
const body = (method: string, path: string) => { const w = stub.writes(method, path); expect(w).toHaveLength(1); return w[0].body; };
const done = (method: string, path: string) => expect.poll(() => stub.writes(method, path).length).toBe(1);

test('the administrator signs in as SYSTEM_ADMIN', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  expect(body('POST', '/v1/auth/dev-login')).toMatchObject({ roles: ['SYSTEM_ADMIN'] });
  await open(page, '/admin/users');
  await page.getByRole('tab', { name: 'Permission matrix' }).click();
  await expect(page.getByText('crew-calling.execute')).toBeVisible();
});

test('employee profile: text fields survive an edit, and the history is shown', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, `/employees/${ID.emp}`);
  await page.getByRole('button', { name: /^Edit/ }).first().click();
  await page.locator('#f-name').fill('Avery Changed');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await done('PUT', `/api/employees/${ID.emp}`);
  expect(body('PUT', `/api/employees/${ID.emp}`)).toEqual({ name: 'Avery Changed', craft: 'Engineer', status: 'ACTIVE', homeTerminalId: ID.term, restrictions: 'NONE', contactPreferences: 'SMS,EMAIL' });
  expect(stub.sent.filter((x) => /seniority|qualifications/.test(x.path))).toEqual([]);
  await expect(page.getByRole('heading', { name: 'Avery Changed' })).toBeVisible();
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.getByText('Conductor').first()).toBeVisible();
});

test('an edit cannot overwrite profile data the backend did not send', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, `/employees/${ID.emp2}`);
  await page.getByRole('button', { name: /^Edit/ }).first().click();
  await page.locator('#f-name').fill('Blake Changed');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText(/did not send the current restrictions/)).toBeVisible();
  await expect(page.getByText('Home terminal is required')).toBeVisible();
  expect(stub.writes('PUT', `/api/employees/${ID.emp2}`)).toEqual([]);
});

test('master data is created and terminals are edited with contract fields only', async ({ page }) => {
  await signIn(page, 'ADMIN');
  const add = async (slug: string, label: string, fill: () => Promise<void>, path: string) => {
    await open(page, `/master/${slug}`);
    await page.getByRole('button', { name: `Add ${label}` }).click();
    await fill();
    await page.getByRole('button', { name: `Create ${label}` }).click();
    await done('POST', path);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  const text = (k: string, v: string) => page.locator(`#m-${k}`).fill(v);
  const pick = (k: string, v: string) => page.locator(`#m-${k}`).selectOption(v);
  await add('yards', 'yard', async () => { await text('code', 'NB-Y1'); await text('name', 'Main'); await pick('terminalId', ID.term); }, '/v1/yards');
  await add('trains', 'train', async () => { await text('number', '500'); await text('symbol', 'X-500'); await text('name', 'Test'); await pick('originTerminalId', ID.term); await pick('destinationTerminalId', ID.term2); }, '/v1/trains');
  await expect(page.getByText('North Bay → Cochrane').first()).toBeVisible();
  await add('jobs', 'job', async () => { await text('code', 'J-1'); await text('name', 'Job one'); await pick('craft', 'Engineer'); await pick('terminalId', ID.term); await page.getByLabel('Required qualifications').last().fill('LOCO_ENG, CROR'); }, '/v1/jobs');
  expect(body('POST', '/v1/jobs')).toMatchObject({ requiredQualifications: ['LOCO_ENG', 'CROR'] });
  await add('assignment-types', 'assignment type', async () => { await text('code', 'DH'); await text('name', 'Deadhead'); }, '/v1/assignment-types');
  await open(page, '/master/terminals');
  await page.locator('tbody tr').first().click();
  await text('name', 'North Bay Yard');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await done('PUT', `/v1/terminals/${ID.term}`);
  expect(body('PUT', `/v1/terminals/${ID.term}`)).toEqual({ code: 'NB', name: 'North Bay Yard' });
  // No update API: rows of the other lists must not open an edit form.
  await open(page, '/master/jobs');
  await page.locator('tbody tr').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a board is listed, configured, and members are added and removed', async ({ page }) => {
  await signIn(page, 'SCHEDULER');
  await open(page, '/boards');
  await page.getByRole('link', { name: /North Bay Spare/ }).click();
  await page.getByRole('button', { name: 'Configure' }).click();
  await page.locator('#b-order').selectOption('SENIORITY');
  await page.getByRole('button', { name: 'Save configuration' }).click();
  await done('PUT', `/v1/boards/${ID.board}`);
  expect(body('PUT', `/v1/boards/${ID.board}`)).toEqual({ name: 'North Bay Spare', terminalId: ID.term, ordering: 'SENIORITY' });
  await page.getByRole('button', { name: 'Add employee' }).click();
  await page.getByRole('option', { name: /Blake/ }).click();
  await confirm(page, 'Add to board');
  await done('PUT', `/v1/boards/${ID.board}/members/${ID.emp2}`);
  await page.getByRole('button', { name: 'Remove Avery Test' }).click();
  expect(stub.writes('DELETE', `/v1/boards/${ID.board}/members/${ID.emp}`)).toEqual([]);
  await confirm(page, 'Remove');
  await done('DELETE', `/v1/boards/${ID.board}/members/${ID.emp}`);
  await expect(page.getByRole('button', { name: 'Remove Avery Test' })).toHaveCount(0);
});

test('an assignment is created only after the backend confirms exactly those values', async ({ page }) => {
  await signIn(page, 'SCHEDULER');
  stub.override['POST /v1/assignments/validate'] = { json: { message: 'ok' } };
  await open(page, '/scheduling');
  await page.getByRole('button', { name: 'New assignment' }).click();
  const create = page.getByRole('button', { name: 'Create assignment' });
  await expect(create).toBeDisabled();
  await page.locator('#a-job').selectOption(ID.job);
  await page.locator('#a-train').selectOption(ID.train);
  await page.locator('#a-board').selectOption(ID.board);
  await page.locator('#a-emp').selectOption(ID.emp);
  await expect(page.getByText(/gave no verdict/)).toBeVisible();
  await expect(create).toBeDisabled();
  stub.override['POST /v1/assignments/validate'] = { json: { valid: false, conflicts: ['Insufficient rest'] } };
  await page.locator('#a-kind').selectOption('RELIEF');
  await expect(page.getByText('Insufficient rest')).toBeVisible();
  await expect(create).toBeDisabled();
  stub.override['POST /v1/assignments/validate'] = { status: 503 };
  await page.locator('#a-kind').selectOption('EXTRA');
  await expect(page.getByText(/Validation unavailable/)).toBeVisible();
  await expect(create).toBeDisabled();
  delete stub.override['POST /v1/assignments/validate'];
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(create).toBeEnabled();
  // Changing anything takes the permission to save away until it is checked again.
  await page.locator('#a-kind').selectOption('REGULAR');
  await expect(create).toBeDisabled();
  await expect(create).toBeEnabled();
  await create.dblclick();
  await done('POST', '/v1/assignments');
  expect(body('POST', '/v1/assignments')).toEqual(stub.writes('POST', '/v1/assignments/validate').at(-1)!.body);
});

test('an assignment shows looked-up names, is read-only, and can be cancelled', async ({ page }) => {
  await signIn(page, 'SCHEDULER');
  await open(page, '/scheduling');
  await page.getByRole('tab', { name: 'Timelines' }).click();
  await page.getByRole('button', { name: '3 days' }).click();
  await page.getByRole('button', { name: /414/ }).click();
  await expect(page.getByText('The backend cannot change an assignment yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel assignment' }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Cancel assignment' }).click();
  await done('POST', `/v1/assignments/${ID.asg}/cancel`);
});

test('a rule is drafted, simulated, approved and scheduled by date', async ({ page }) => {
  await signIn(page, 'ADMIN');
  await open(page, '/rules/new');
  await page.locator('#r-type').fill('MAX_DUTY');
  await page.locator('#r-out').selectOption('BLOCK');
  await page.getByRole('button', { name: 'Add maximum hours' }).click();
  await page.getByLabel('Threshold').fill('12');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await done('POST', '/v1/rules');
  expect(body('POST', '/v1/rules')).toMatchObject({ type: 'MAX_DUTY', scope: 'GLOBAL', condition: { maxHours: 12 }, outcome: 'BLOCK' });
  await expect(page).toHaveURL(/\/rules\/rules-\d+/);
  const id = page.url().split('/').pop()!;
  await page.getByRole('tab', { name: 'Simulation' }).click();
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.getByText('past events match this rule')).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await confirm(page, 'Approve rule');
  await done('POST', `/v1/rules/${id}/approve`);
  await page.getByRole('button', { name: 'Schedule activation' }).click();
  await confirm(page, 'Schedule');
  await done('POST', `/v1/rules/${id}/schedule`);
  expect((body('POST', `/v1/rules/${id}/schedule`) as { effectiveFrom: string }).effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText('Scheduled').first()).toBeVisible();
});

test('a call starts once with one key, and a retry reuses that key', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await open(page, `/vacancies/${ID.vac}`);
  await page.getByRole('button', { name: 'Start call' }).click();
  stub.override['POST /v1/calls'] = { status: 503 };
  const go = page.getByRole('dialog').getByRole('button', { name: /^Start .* call$/ });
  await go.dblclick();
  await done('POST', '/v1/calls');
  await expect(page.getByText(/temporarily unavailable/).first()).toBeVisible();
  delete stub.override['POST /v1/calls'];
  await go.click();
  await expect.poll(() => stub.writes('POST', '/v1/calls').length).toBe(2);
  const [first, second] = stub.writes('POST', '/v1/calls');
  expect(first.key).toBeTruthy();
  expect(second.key).toBe(first.key);
  expect(first.body).toEqual({ vacancyId: ID.vac, mode: 'AUTO' });
});

test('an override request shows the override ID', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await open(page, `/calling/${ID.call}`);
  await page.getByRole('button', { name: 'Request override' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('select').first().selectOption({ index: 1 });
  for (const field of await dialog.locator('select').all()) if (!(await field.inputValue())) await field.selectOption({ index: 1 });
  await dialog.locator('textarea').fill('Urgent train coverage needed');
  await dialog.getByRole('button', { name: /request|submit/i }).last().click();
  await done('POST', `/v1/calls/${ID.call}/override`);
  await expect(page.getByText(/o-9/)).toBeVisible();
});

test('a supervisor approves a pending override from the list', async ({ page }) => {
  await signIn(page, 'SUPERVISOR');
  await open(page, '/calling');
  await page.getByRole('tab', { name: /Override requests/ }).click();
  await page.getByRole('button', { name: 'Approve override for Blake Test' }).click();
  await confirm(page, 'Approve override');
  await done('POST', `/v1/calls/overrides/${ID.over}/approve`);
  await expect(page.getByText('No override requests')).toBeVisible();
});

test('a vacancy is escalated and cancelled without a body', async ({ page }) => {
  await signIn(page, 'DISPATCHER');
  await open(page, `/vacancies/${ID.vac}`);
  await page.getByRole('button', { name: 'Escalate' }).click();
  await confirm(page, 'Escalate');
  await done('POST', `/v1/vacancies/${ID.vac}/escalate`);
  await expect(page.getByText('Escalated').first()).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await confirm(page, 'Cancel vacancy');
  await done('POST', `/v1/vacancies/${ID.vac}/cancel`);
  await expect(page.getByText('Cancelled').first()).toBeVisible();
});

test('leave is decided and then appears in the history with the employee name', async ({ page }) => {
  await signIn(page, 'SUPERVISOR');
  await open(page, '/leave');
  await page.getByRole('button', { name: 'Approve' }).click();
  await confirm(page, 'Approve');
  await done('POST', `/v1/leave-requests/${ID.leave}/decision`);
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('tbody').getByText('Avery Test').first()).toBeVisible();
});

test('an employee sees their records, changes channels and cancels a request', async ({ page }) => {
  await signIn(page, 'EMPLOYEE');
  await expect(page).toHaveURL(/\/me$/);
  await open(page, '/me/qualifications');
  await expect(page.getByText('AIR_BRAKE')).toBeVisible();
  await expect(page.getByText('expiry not provided').first()).toBeVisible();
  await open(page, '/me/duty-rest');
  await expect(page.getByText('ELIGIBLE')).toBeVisible();
  await expect(page.getByText('Not provided', { exact: true })).toBeVisible();
  await open(page, '/me/profile');
  await page.getByRole('checkbox', { name: /voice/i }).click();
  await page.getByRole('button', { name: 'Save contact preferences' }).click();
  await done('PUT', '/v1/me/contact-preferences');
  expect(body('PUT', '/v1/me/contact-preferences')).toEqual({ contactPreferences: 'SMS,EMAIL,VOICE' });
  await open(page, '/me/leave');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await confirm(page, 'Cancel request');
  await done('POST', `/v1/me/leave-requests/${ID.leave}/cancel`);
  await expect(page.getByText('Cancelled').first()).toBeVisible();
});

for (const [status, text] of [[403, /permission|not allowed|access/i], [404, /not found|no longer|could not be found/i], [429, /too many requests/i], [500, /server|problem|went wrong|try again/i], [503, /temporarily unavailable/i]] as const) {
  test(`HTTP ${status} on a list is explained, never shown as empty`, async ({ page }) => {
    await signIn(page, 'ADMIN');
    stub.override['GET /v1/boards'] = { status, json: { message: 'java.lang.IllegalStateException at com.example' } };
    await open(page, '/boards');
    await expect(page.locator('main').getByText(text).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('No boards match')).toHaveCount(0);
    if (status >= 500) await expect(page.getByText(/IllegalStateException/)).toHaveCount(0);
  });
}

for (const role of Object.keys(ROLE_LABEL) as Role[]) {
  test(`${role}: every screen in the menu opens and calls only contract endpoints`, async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, role);
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link').first()).toBeVisible();
    const paths = [...new Set(await nav.getByRole('link').evaluateAll((l) => l.map((a) => a.getAttribute('href')!)))];
    expect(paths.length).toBeGreaterThan(4);
    for (const path of paths) {
      await page.evaluate((to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);
      await expect(page.locator('main h1').first()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Access denied' })).toHaveCount(0);
      await page.waitForTimeout(250);
    }
  });
}

// Exercise the new actions through the live components and a local contract stub.
test('updated collection validates time intervals and submits typed manual attendance', async ({ page }) => {
  stub.override['GET /v1/attendance'] = { json: [] };
  await signIn(page, 'ADMIN');
  await open(page, '/attendance');
  await page.getByRole('button', { name: 'Record Attendance (Manual)' }).click();
  const form = page.getByRole('dialog');
  await form.locator('[name=employeeId]').selectOption(ID.emp);
  for (const [name, value] of Object.entries({ workDate: '2028-02-03', clockInAt: '2028-02-03T08:00', clockOutAt: '2028-02-03T07:00', miles: '120', status: 'PRESENT', notes: 'Test shift' })) {
    await form.locator('[name='+name+']').fill(value);
  }
  await confirm(page, 'Confirm');
  await expect(form.getByRole('alert')).toBeVisible();
  expect(stub.writes('POST','/v1/attendance/manual')).toHaveLength(0);
  await form.locator('[name=clockOutAt]').fill('2028-02-03T16:00');
  await confirm(page, 'Confirm');
  await done('POST','/v1/attendance/manual');
  expect(body('POST','/v1/attendance/manual')).toMatchObject({ employeeId: ID.emp, miles:120, notes:'Test shift' });
});

test('updated collection uses the returned correction ID and sends only the decision note', async ({ page }) => {
  stub.override['GET /v1/time-corrections'] = { json: [{id:'corr-test',employeeId:ID.emp,status:'PENDING'}] };
  await signIn(page,'ADMIN');
  await open(page,'/attendance?tab=corrections');
  await page.getByRole('button',{name:'Approve Time Correction'}).click();
  await page.getByRole('dialog').locator('[name=note]').fill('Checked');
  await confirm(page,'Confirm');
  await done('POST','/v1/time-corrections/corr-test/approve');
  expect(body('POST','/v1/time-corrections/corr-test/approve')).toEqual({note:'Checked'});
});

test('updated collection renders the audit verification verdict', async ({page})=>{
  stub.override['GET /v1/audit/verify-chain']={json:{valid:false,checkedCount:42}};
  await signIn(page,'ADMIN');
  await open(page,'/admin/audit');
  await page.getByRole('button',{name:'Verify Audit Hash Chain'}).click();
  await confirm(page,'Confirm');
  await expect(page.getByText('false',{exact:true}).first()).toBeVisible();
});
