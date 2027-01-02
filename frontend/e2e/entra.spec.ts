import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { ViteDevServer } from 'vite';

/**
 * Microsoft sign-in with the real MSAL library and React StrictMode. Microsoft and the backend are
 * simulated by request interception, so no tenant or account is needed and nothing leaves the machine.
 * Uses its own dev server because the shared one runs in mock mode without Entra settings.
 */
const CLIENT = '11111111-1111-1111-1111-111111111111';
const TENANT = '22222222-2222-2222-2222-222222222222';
const SCOPE = 'api://crewrail-api/.default';
const HOMES = { ADMIN: '/admin/dashboard', DISPATCHER: '/dispatcher/dashboard', SCHEDULER: '/scheduler/dashboard', SUPERVISOR: '/supervisor/dashboard', MANAGER: '/manager/dashboard', EMPLOYEE: '/me' };

// Each parallel worker gets its own server, port and dependency cache.
const PORT = 5199 + Number(process.env.TEST_PARALLEL_INDEX ?? 0);
test.describe.configure({ mode: 'parallel' });

let server: ViteDevServer;
let base = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  Object.assign(process.env, {
    VITE_API_MODE: 'live', VITE_API_BASE_URL: '', VITE_DEV_PROXY_TARGET: 'http://localhost:9', VITE_ENABLE_DEV_LOGIN: 'false',
    VITE_ENTRA_CLIENT_ID: CLIENT, VITE_ENTRA_TENANT_ID: TENANT, VITE_ENTRA_API_SCOPE: SCOPE, VITE_ENTRA_REDIRECT_URI: `http://localhost:${PORT}/login`,
  });
  const { createServer } = await import('vite');
  server = await createServer({
    configLoader: 'runner', mode: 'e2e', logLevel: 'error', cacheDir: `node_modules/.vite-entra-e2e-${PORT}`,
    server: { host: 'localhost', port: PORT, strictPort: true, open: false },
  });
  await server.listen();
  base = `http://localhost:${(server.httpServer!.address() as AddressInfo).port}`;
  // The first visit compiles the app, and the dev server may reload the page while it does.
  const context = await browser.newContext();
  await fakeMicrosoft(context);
  const page = await context.newPage();
  await page.goto(`${base}/login`, { timeout: 60_000 });
  await expect(button(page)).toBeEnabled({ timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  await button(page).click();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible({ timeout: 30_000 });
  await context.close();
});
test.afterAll(async () => { await server?.close(); });

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');

interface Fake { role: keyof typeof HOMES; authorize: number; token: number; logout: number; me: number; hold: boolean; holdProfile: boolean; deny: boolean; interactionRequired: boolean }

async function fakeMicrosoft(context: BrowserContext): Promise<Fake> {
  const f: Fake = { role: 'ADMIN', authorize: 0, token: 0, logout: 0, me: 0, hold: false, holdProfile: false, deny: false, interactionRequired: false };
  let nonce = '';
  await context.route('https://login.microsoftonline.com/**', async (route) => {
    const url = new URL(route.request().url());
    const q = url.searchParams;
    const authority = `https://login.microsoftonline.com/${TENANT}`;
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/openid-configuration'))
      return route.fulfill({ headers: cors, json: { issuer: `${authority}/v2.0`, authorization_endpoint: `${authority}/oauth2/v2.0/authorize`, token_endpoint: `${authority}/oauth2/v2.0/token`, end_session_endpoint: `${authority}/oauth2/v2.0/logout`, jwks_uri: `${authority}/discovery/v2.0/keys` } });
    if (url.pathname.endsWith('/authorize')) {
      f.authorize++;
      nonce = q.get('nonce') ?? '';
      if (f.hold) return route.fulfill({ contentType: 'text/html', body: '<h1>Microsoft page</h1>' });
      const answer: Record<string, string> = f.deny ? { error: 'access_denied', error_description: 'AADSTS65004: declined' } : { code: 'code' };
      const to = `${q.get('redirect_uri')}#${new URLSearchParams({ ...answer, state: q.get('state') ?? '' })}`;
      return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(to)})</script>` });
    }
    if (url.pathname.endsWith('/token')) {
      f.token++;
      if (f.interactionRequired && route.request().postData()?.includes('grant_type=refresh_token'))
        return route.fulfill({ status: 400, headers: cors, json: { error: 'interaction_required', error_description: 'AADSTS50076: MFA required' } });
      const now = Math.floor(Date.now() / 1000);
      const claims = { aud: CLIENT, iss: `${authority}/v2.0`, iat: now, nbf: now, exp: now + 3600, nonce, oid: 'oid', sub: 'sub', tid: TENANT, name: 'Test User', preferred_username: 't@example.test', ver: '2.0' };
      return route.fulfill({ headers: cors, json: { token_type: 'Bearer', scope: `openid profile email ${SCOPE}`, expires_in: 3600, ext_expires_in: 3600, access_token: `at-${f.token}`, refresh_token: 'rt', id_token: `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64(claims)}.sig`, client_info: b64({ uid: 'oid', utid: TENANT }) } });
    }
    if (url.pathname.endsWith('/logout')) {
      f.logout++;
      const to = `${q.get('post_logout_redirect_uri')}?state=${encodeURIComponent(q.get('state') ?? '')}`;
      return route.fulfill({ contentType: 'text/html', body: f.hold ? '<h1>Microsoft page</h1>' : `<script>location.replace(${JSON.stringify(to)})</script>` });
    }
    return route.fulfill({ status: 404, headers: cors, json: {} });
  });
  await context.route(/^http:\/\/localhost:\d+\/(v1|api)\//, (route) => {
    if (!new URL(route.request().url()).pathname.endsWith('/auth/me')) return route.fulfill({ json: [] });
    f.me++;
    if (f.holdProfile) return;
    if (!route.request().headers().authorization?.startsWith('Bearer at-')) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { userId: 'u1', username: 't@example.test', name: 'Test User', roles: [f.role] } });
  });
  return f;
}

const button = (page: Page) => page.getByRole('button', { name: 'Sign in with Microsoft' });
const lock = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes('interaction.status')).length);

async function signIn(page: Page, home: string) {
  await button(page).click();
  await expect(page).toHaveURL(base + home, { timeout: 15_000 });
}

for (const [role, home] of Object.entries(HOMES) as [keyof typeof HOMES, string][]) {
  test(`${role} signs in once and opens their own workspace`, async ({ page, context }) => {
    const f = await fakeMicrosoft(context);
    f.role = role;
    await page.goto(`${base}/login`);
    await signIn(page, home);
    expect(f.authorize).toBe(1);
    expect(f.token).toBe(1);
    expect(await lock(page)).toBe(0);
  });
}

test('signs out once, then signs in again', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  await page.goto(`${base}/login`);
  await signIn(page, HOMES.ADMIN);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.waitForURL(/\/login\?state=/);
  expect(f.logout).toBe(1);
  await signIn(page, HOMES.ADMIN);
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  expect(f.authorize).toBe(2);
});

test('restores the session on refresh without contacting Microsoft', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  await page.goto(`${base}/login`);
  await signIn(page, HOMES.ADMIN);
  const me = f.me;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  await expect.poll(() => f.me).toBeGreaterThan(me);
  await page.goto(`${base}/employees`);
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  expect(f.authorize).toBe(1);
  expect(f.token).toBe(1);
});

test('finishes signing in when refreshed part-way', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  f.holdProfile = true;
  await page.goto(`${base}/login`);
  await button(page).click();
  await expect.poll(() => f.me).toBe(1);
  f.holdProfile = false;
  await page.reload();
  await expect(page).toHaveURL(base + HOMES.ADMIN, { timeout: 15_000 });
  expect(f.authorize).toBe(1);
});

test('recovers from a sign-in abandoned at Microsoft', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  f.hold = true;
  await page.goto(`${base}/login`);
  await button(page).click();
  await expect(page.getByText('Microsoft page')).toBeVisible();
  f.hold = false;
  await page.goto(`${base}/login`);
  await signIn(page, HOMES.ADMIN);
});

test('recovers when the user presses Back at Microsoft', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  f.hold = true;
  await page.goto(`${base}/login`);
  await button(page).click();
  await expect(page.getByText('Microsoft page')).toBeVisible();
  f.hold = false;
  await page.goBack();
  await signIn(page, HOMES.ADMIN);
});

test('repeated clicks send one request', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  await page.goto(`${base}/login`);
  await expect(button(page)).toBeEnabled();
  await button(page).evaluate((b: HTMLButtonElement) => { b.click(); b.click(); b.click(); });
  await expect(page).toHaveURL(base + HOMES.ADMIN, { timeout: 15_000 });
  expect(f.authorize).toBe(1);
});

test('explains a cancelled sign-in and allows another', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  f.deny = true;
  await page.goto(`${base}/login`);
  await button(page).click();
  await expect(page.getByRole('alert')).toContainText('AADSTS65004');
  f.deny = false;
  await signIn(page, HOMES.ADMIN);
});

test('requests that all need a new sign-in cause one redirect', async ({ page, context }) => {
  const f = await fakeMicrosoft(context);
  await page.goto(`${base}/login`);
  await signIn(page, HOMES.ADMIN);
  // Drop the access token and make Microsoft refuse to renew it, as after an MFA policy change.
  await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes('accesstoken')).forEach((k) => sessionStorage.removeItem(k)));
  Object.assign(f, { interactionRequired: true, hold: true });
  const before = f.token;
  await page.reload();
  await expect(page.getByText('Microsoft page')).toBeVisible();
  expect(f.authorize).toBe(2);
  expect(f.token - before).toBe(1);
  // Completing it returns to the workspace, not to the sign-in page.
  Object.assign(f, { interactionRequired: false, hold: false });
  await page.goto(`${base}/login`);
  await expect(page).toHaveURL(base + HOMES.ADMIN, { timeout: 15_000 });
});

test('live mode asks only for endpoints the backend has, and says so on the other screens', async ({ context, page }) => {
  test.setTimeout(150_000);
  const source = readFileSync('src/lib/api/endpoints.ts', 'utf8');
  const known = Array.from(source.matchAll(/ep\('[^']+', '(\w+)', '([^']+)', A,/g), (m) => new RegExp(`^${m[1]} ${m[2].replace(/:\w+/g, '[^/]+')}$`));
  expect(known.length).toBeGreaterThan(40);
  await fakeMicrosoft(context);
  const unknown: string[] = [];
  const crashes: string[] = [];
  page.on('pageerror', (e) => crashes.push(`${page.url()} ${e.message}`));
  page.on('request', (r) => {
    const url = new URL(r.url());
    const call = `${r.method()} ${url.pathname}`;
    if (/^\/(v1|api)\//.test(url.pathname) && !known.some((k) => k.test(call))) unknown.push(call);
  });
  await page.goto(`${base}/login`);
  await signIn(page, HOMES.ADMIN);
  for (const path of ['/operations', '/operations/trains', '/duty-rest', '/duty-rest/exceptions', '/rules', '/leave', '/vacation', '/admin/notifications', '/admin/privacy', '/integrations', '/service', '/data-exports', '/reports/forecast', '/motor-coach', '/safety', '/regulatory', '/training', '/workforce-groups', '/analytics', '/analytics/scenarios']) {
    await page.evaluate((to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.waitForTimeout(400);
  }
  expect(unknown).toEqual([]);
  expect(crashes).toEqual([]);
  await expect(page.getByText(/not available yet|does not provide/i).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add scenario' })).toBeDisabled();
});
