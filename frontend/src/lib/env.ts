/**
 * live – every request goes to the backend; functionality without a backend API is disabled.
 * mock – every request is answered by Mock Service Worker. For automated tests only.
 */
export type ApiMode = 'live' | 'mock';

const raw = import.meta.env;

/**
 * Compile-time gates. Vite inlines import.meta.env.*, so in a build made with the default
 * "production" mode both are the literal `false` and the guarded code is dropped from the bundle.
 */
export const MOCKS_ALLOWED = import.meta.env.MODE !== 'production' && (import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCKS === 'true');
export const DEV_LOGIN_ENABLED = import.meta.env.DEV && import.meta.env.MODE !== 'production' && import.meta.env.VITE_ENABLE_DEV_LOGIN === 'true';

/** Same rules as the constants above, as a pure function so they can be tested for every mode. */
export function resolveGates(e: { MODE: string; DEV: boolean; VITE_ENABLE_MOCKS?: string; VITE_ENABLE_DEV_LOGIN?: string; VITE_API_MODE?: string }) {
  const production = e.MODE === 'production';
  const mocksAllowed = !production && (e.DEV || e.VITE_ENABLE_MOCKS === 'true');
  const apiMode: ApiMode = mocksAllowed && e.VITE_API_MODE?.toLowerCase() === 'mock' ? 'mock' : 'live';
  return { mocksAllowed, devLogin: e.DEV && !production && e.VITE_ENABLE_DEV_LOGIN === 'true', apiMode };
}

/** Optional RFP modules (section 2.2). Each is off unless the build names it in VITE_OPTIONAL_MODULES. */
export const OPTIONAL_MODULES = ['motor-coach', 'rail-safety', 'regulatory', 'training', 'workforce-groups', 'analytics'] as const;
export type OptionalModule = (typeof OPTIONAL_MODULES)[number];
export function parseModules(value?: string): OptionalModule[] {
  const named = new Set((value ?? '').split(',').map((v) => v.trim().toLowerCase()));
  return OPTIONAL_MODULES.filter((m) => named.has(m));
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const isInsecureUrl = (value: string) => {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' && !LOCAL_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
};

/**
 * Returns the first plain-HTTP, non-localhost address API traffic would cross, or null when the
 * path is safe. With an empty base URL traffic goes to the page origin and, on the Vite dev
 * server, onward to the proxy target — so both hops are checked.
 */
export function findInsecureHop(o: { apiBaseUrl: string; origin: string; proxyTarget?: string; devServer: boolean }): string | null {
  const hops = o.apiBaseUrl ? [o.apiBaseUrl] : [o.origin, ...(o.devServer && o.proxyTarget ? [o.proxyTarget] : [])];
  return hops.find(isInsecureUrl) ?? null;
}

/**
 * Returns the origin Microsoft would send the user back to when it is not the one they are on, or
 * null when they match. MSAL keeps the pending sign-in in this origin's sessionStorage, so a
 * sign-in that returns to another origin can never complete.
 */
export function findRedirectMismatch(redirectUri: string, pageOrigin: string): string | null {
  try {
    const target = new URL(redirectUri).origin;
    return target === pageOrigin ? null : target;
  } catch {
    return redirectUri;
  }
}

const origin = typeof window !== 'undefined' ? window.location.origin : '';
const apiBaseUrl = (raw.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export const env = {
  apiBaseUrl,
  apiMode: resolveGates(raw).apiMode,
  /** Non-null when API traffic would cross plain HTTP to another host. */
  insecureApiHop: findInsecureHop({ apiBaseUrl, origin, proxyTarget: raw.VITE_DEV_PROXY_TARGET, devServer: raw.DEV }),
  entra: {
    clientId: raw.VITE_ENTRA_CLIENT_ID ?? '',
    tenantId: raw.VITE_ENTRA_TENANT_ID ?? '',
    redirectUri: raw.VITE_ENTRA_REDIRECT_URI || `${origin}/auth/callback`,
    apiScope: raw.VITE_ENTRA_API_SCOPE ?? '',
  },
  timezone: raw.VITE_DEFAULT_TIMEZONE || 'America/Toronto',
  offlineSnapshots: raw.VITE_OFFLINE_SNAPSHOTS === 'true',
  eventsUrl: raw.VITE_EVENTS_URL ?? '',
  optionalModules: parseModules(raw.VITE_OPTIONAL_MODULES),
  isDev: raw.DEV,
  appVersion: '0.1.0',
} as const;

export const entraConfigured = Boolean(env.entra.clientId && env.entra.tenantId);

export const moduleEnabled = (m: string) => (env.optionalModules as readonly string[]).includes(m);
