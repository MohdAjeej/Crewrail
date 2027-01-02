import { toast } from 'sonner';
import type { RoleKey } from '@/types/domain';
import { request, setAuthBridge } from '@/lib/api/client';
import { ApiError, toApiError } from '@/lib/api/errors';
import { clearIdempotencyKeys } from '@/lib/api/idempotency';
import { clearPendingWrites } from '@/lib/api/hooks';
import { queryClient } from '@/lib/api/query';
import { endpoints } from '@/lib/api/endpoints';
import { DEV_LOGIN_ENABLED, entraConfigured, env, findRedirectMismatch } from '@/lib/env';
import { useAuthStore, permissionsForRoles, type SessionUser } from './store';
import { useEntraInteraction } from './interaction';
import { ROLES, resolvePermissions } from './permissions';
import { parsePermissions, parseProfile } from './profile';

/** Asked only when /me left the permissions out. If this fails too, the role table decides what is shown; the backend still authorises every request. */
async function loadPermissions(): Promise<string[] | undefined> {
  try {
    return parsePermissions(await request<unknown>('auth.permissions'));
  } catch (e) {
    if (toApiError(e).kind === 'unauthorized') throw e;
    return undefined;
  }
}

/** Loads the signed-in user from the backend, the only source of roles. */
async function loadProfile(provider: SessionUser['provider']): Promise<SessionUser> {
  const p = parseProfile(await request<unknown>('auth.me'));
  if (!p.roles.length) {
    throw new ApiError(
      p.unknownRoles.length ? `The backend returned roles CrewRail does not recognise: ${p.unknownRoles.join(', ')}.` : 'NO_ROLE',
      { kind: 'forbidden', endpoint: 'auth.me' },
    );
  }
  const granted = p.permissions?.length ? p.permissions : await loadPermissions();
  const prev = useAuthStore.getState().user;
  const activeRole = prev && prev.userId === p.userId && p.roles.includes(prev.activeRole) ? prev.activeRole : p.roles[0];
  const permissions = resolvePermissions(granted, activeRole);
  return {
    userId: p.userId,
    name: p.name,
    email: p.username,
    roles: p.roles,
    activeRole,
    permissions: permissions ?? permissionsForRoles([activeRole]),
    permissionsSource: permissions ? 'backend' : 'role-table',
    granted,
    terminals: p.terminals,
    employeeId: p.employeeId,
    provider,
    signedInAt: prev?.signedInAt ?? new Date().toISOString(),
  };
}

function failSignIn(e: unknown): null {
  const err = toApiError(e);
  queryClient.clear();
  useAuthStore.getState().signOutLocal();
  useAuthStore.getState().setError(err.kind === 'unauthorized' ? 'The backend did not accept this sign-in.' : err.message);
  return null;
}

/** Development sign-in: POST /v1/auth/dev-login, then GET /v1/auth/me with the returned token. */
export async function devSignIn(role: RoleKey, username: string, name: string): Promise<SessionUser | null> {
  if (!DEV_LOGIN_ENABLED) throw new Error('Development sign-in is disabled in this environment');
  const store = useAuthStore.getState();
  queryClient.clear();
  store.signOutLocal();
  store.setAuthenticating('dev');
  try {
    const res = await request<{ accessToken?: unknown }>('auth.devLogin', { body: { username, name, roles: [role === 'ADMIN' ? 'SYSTEM_ADMIN' : role] } });
    if (typeof res?.accessToken !== 'string' || !res.accessToken) throw new ApiError('The backend did not return an access token.', { kind: 'unknown', endpoint: 'auth.devLogin' });
    store.setToken(res.accessToken);
    const user = await loadProfile('dev');
    store.setUser(user);
    return user;
  } catch (e) {
    return failSignIn(e);
  }
}

/** True when the page was opened by a Microsoft redirect carrying a sign-in response. */
export function hasEntraResponse(hash = window.location.hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  return p.has('state') && (p.has('code') || p.has('error'));
}

/**
 * True when the page was refreshed while a Microsoft sign-in was being completed. The response is
 * already gone from the URL, but the account is in the MSAL cache. Only an unfinished sign-in is
 * stored as anonymous with a provider; failing or signing out clears the provider.
 */
export function entraSignInInterrupted() {
  const { status, provider } = useAuthStore.getState();
  return status === 'anonymous' && provider === 'entra';
}

let entraInFlight: Promise<SessionUser | null> | null = null;

/** Finishes the Microsoft redirect. Safe to call twice: React StrictMode runs effects twice. */
export function completeEntraSignIn(): Promise<SessionUser | null> {
  entraInFlight ??= runEntraSignIn().finally(() => { entraInFlight = null; });
  return entraInFlight;
}

async function runEntraSignIn(): Promise<SessionUser | null> {
  const store = useAuthStore.getState();
  store.setAuthenticating('entra');
  try {
    if (!env.entra.apiScope) throw new Error('Microsoft sign-in is not configured for the CrewRail API (VITE_ENTRA_API_SCOPE is empty).');
    const { msalHandleRedirect } = await import('./msal');
    const account = await msalHandleRedirect();
    if (!account) throw new Error('Sign-in was not completed.');
    // Roles come from the backend. ID-token claims are never used, and the ID token is never sent.
    const user = await loadProfile('entra');
    store.setUser(user);
    return user;
  } catch (e) {
    return failSignIn(e);
  }
}

/** Gets MSAL ready before the user can click, clearing any lock left by an earlier sign-in or sign-out. */
export async function prepareEntraSignIn() {
  if (!entraConfigured) return;
  try {
    await (await import('./msal')).startMsal();
  } catch {
    // Clicking the button tries again and reports the error.
    useEntraInteraction.setState({ busy: false });
  }
}

export async function entraSignIn() {
  if (env.insecureApiHop) throw new Error(`Microsoft sign-in needs an HTTPS backend, but this environment uses ${env.insecureApiHop}.`);
  const returnsTo = findRedirectMismatch(env.entra.redirectUri, window.location.origin);
  if (returnsTo) throw new Error(`Microsoft sign-in is set up for ${returnsTo}, but this page is ${window.location.origin}. Open CrewRail at that address, or change VITE_ENTRA_REDIRECT_URI.`);
  const { msalLogin } = await import('./msal');
  await msalLogin();
}

/**
 * Re-checks a restored session with the backend after a page reload, so a changed or revoked role
 * takes effect. If the backend is unreachable the session is kept: every request is still
 * authorised by the backend, and each screen reports the outage.
 */
export function revalidateSession(): Promise<void> {
  revalidating ??= runRevalidation().finally(() => { revalidating = null; });
  return revalidating;
}
let revalidating: Promise<void> | null = null;

async function runRevalidation() {
  const { status, user } = useAuthStore.getState();
  if (status !== 'authenticated' || !user) return;
  try {
    const fresh = await loadProfile(user.provider);
    // The user may have signed out or switched account while this was loading.
    const now = useAuthStore.getState();
    if (now.status === 'authenticated' && now.user?.signedInAt === user.signedInAt) useAuthStore.getState().refreshUser(fresh);
  } catch (e) {
    const err = toApiError(e);
    if (err.kind === 'forbidden') failSignIn(err);
  }
}

/** Safe to call twice: React StrictMode runs the sign-out page's effect twice. */
export function signOut(): Promise<void> {
  signingOut ??= runSignOut().finally(() => { signingOut = null; });
  return signingOut;
}
let signingOut: Promise<void> | null = null;

async function runSignOut() {
  const provider = useAuthStore.getState().user?.provider;
  await queryClient.cancelQueries();
  clearIdempotencyKeys();
  clearPendingWrites();
  queryClient.clear();
  await import('@/lib/offline/snapshots').then((m) => m.clearOfflineData()).catch(() => undefined);
  // Ready MSAL first: clearing the session shows the sign-in page, whose button must already be disabled.
  const msal = provider === 'entra' ? await import('./msal').then(async (m) => { await m.startMsal(); return m; }).catch(() => null) : null;
  useAuthStore.getState().signOutLocal();
  if (msal) await msal.msalLogout();
  else if (provider === 'entra') useAuthStore.getState().setError('You are signed out of CrewRail, but Microsoft sign-out could not be completed. Close this browser window.');
}

export function homeFor(role: RoleKey) {
  return ROLES[role].home;
}

let wired = false;
export function wireAuthBridge() {
  if (wired) return;
  wired = true;
  setAuthBridge({
    getAccessToken: async () => {
      const s = useAuthStore.getState();
      if (s.provider !== 'entra') return s.token;
      const { msalAccessToken } = await import('./msal');
      return msalAccessToken();
    },
    usesRealIdentity: () => useAuthStore.getState().provider === 'entra',
    onUnauthorized: () => {
      const s = useAuthStore.getState();
      if (s.status === 'authenticated') s.expire();
    },
    onForbidden: (id) => {
      if (id === 'auth.me' || id === 'auth.permissions') return;
      toast.error('Access denied by the server', { description: `${endpoints[id as keyof typeof endpoints]?.summary ?? id} requires additional permission.` });
    },
  });
}
