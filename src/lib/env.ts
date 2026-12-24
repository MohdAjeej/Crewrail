export type ApiMode = 'live' | 'hybrid' | 'mock';
export type AuthMode = 'dev' | 'msal';

const raw = import.meta.env;

/**
 * Mock fixtures are dev-only. A production build can only include them when explicitly
 * opted in with VITE_ENABLE_MOCKS=true (e.g. a clearly labelled demo/staging build);
 * otherwise the API mode is forced to "live" and the mocks bundle is tree-shaken away.
 */
export const MOCKS_ALLOWED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCKS === 'true';

function apiMode(): ApiMode {
  if (!MOCKS_ALLOWED) return 'live';
  const v = (raw.VITE_API_MODE ?? 'hybrid').toLowerCase();
  return v === 'live' || v === 'mock' ? v : 'hybrid';
}

export const env = {
  apiBaseUrl: (raw.VITE_API_BASE_URL ?? '').replace(/\/$/, ''),
  apiMode: apiMode(),
  // Production builds default to Microsoft Entra ID; the dev role picker must be opted into explicitly.
  authMode: (raw.VITE_AUTH_MODE === 'msal' || (!import.meta.env.DEV && raw.VITE_AUTH_MODE !== 'dev') ? 'msal' : 'dev') as AuthMode,
  entra: {
    clientId: raw.VITE_ENTRA_CLIENT_ID ?? '',
    tenantId: raw.VITE_ENTRA_TENANT_ID ?? '',
    redirectUri: raw.VITE_ENTRA_REDIRECT_URI || `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/callback`,
    apiScope: raw.VITE_ENTRA_API_SCOPE ?? '',
  },
  timezone: raw.VITE_DEFAULT_TIMEZONE || 'America/Toronto',
  offlineSnapshots: raw.VITE_OFFLINE_SNAPSHOTS === 'true',
  eventsUrl: raw.VITE_EVENTS_URL ?? '',
  isDev: raw.DEV,
  appVersion: '0.1.0',
} as const;

export const entraConfigured = Boolean(env.entra.clientId && env.entra.tenantId);
