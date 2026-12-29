import { AuthError, EventMessageUtils, InteractionRequiredAuthError, InteractionStatus, PublicClientApplication, type AccountInfo } from '@azure/msal-browser';
import { ApiError } from '@/lib/api/errors';
import { env, entraConfigured } from '@/lib/env';
import { useEntraInteraction } from './interaction';

/**
 * Microsoft Entra ID — SPA Authorization Code Flow with PKCE.
 * Public client only: no client secret exists or is ever bundled. MFA and conditional
 * access are enforced by Entra ID policies, not by CrewRail.
 * Import this module dynamically so pages that do not need MSAL do not pay for it.
 *
 * MSAL keeps an "interaction in progress" lock in sessionStorage while the browser is at Microsoft,
 * for sign-in and sign-out alike. Only handleRedirectPromise() releases it on return, so every entry
 * point below goes through startMsal(), which runs it once per page load whatever the URL holds.
 */
let instance: PublicClientApplication | null = null;
let started: Promise<Started> | null = null;
let status: InteractionStatus = InteractionStatus.Startup;
let interaction: Promise<void> | null = null;
let tokenRequest: Promise<string | null> | null = null;

interface Started {
  msal: PublicClientApplication;
  /** Why the Microsoft response in the URL was rejected, if it was. Does not prevent a new sign-in. */
  redirectError: Error | null;
}

function setStatus(next: InteractionStatus) {
  status = next;
  useEntraInteraction.setState({ busy: next !== InteractionStatus.None });
}

function getInstance() {
  if (!instance) {
    instance = new PublicClientApplication({
      auth: {
        clientId: env.entra.clientId,
        authority: `https://login.microsoftonline.com/${env.entra.tenantId}`,
        redirectUri: env.entra.redirectUri,
        postLogoutRedirectUri: `${window.location.origin}/login`,
      },
      cache: { cacheLocation: 'sessionStorage' },
    });
    instance.addEventCallback((message) => {
      const next = EventMessageUtils.getInteractionStatusFromEvent(message, status);
      if (next) setStatus(next);
    });
  }
  return instance;
}

/** Initialises MSAL and processes any redirect response, once per page load. */
export function startMsal(): Promise<Started> {
  if (!entraConfigured) return Promise.reject(new Error('Microsoft Entra ID is not configured'));
  started ??= start().catch((e) => {
    started = null; // Allow a retry; the button must not stay disabled.
    setStatus(InteractionStatus.None);
    throw entraError(e);
  });
  return started;
}

async function start(): Promise<Started> {
  const msal = getInstance();
  await msal.initialize();
  let redirectError: Error | null = null;
  try {
    const result = await msal.handleRedirectPromise({ navigateToLoginRequestUrl: false });
    if (result?.account) msal.setActiveAccount(result.account);
  } catch (e) {
    redirectError = entraError(e);
  }
  setStatus(InteractionStatus.None);
  return { msal, redirectError };
}

/** Starts a full-page redirect to Microsoft. Callers that arrive while one is starting share it. */
function interact(run: () => Promise<void>): Promise<void> {
  if (interaction) return interaction;
  if (status !== InteractionStatus.None) return Promise.reject(new Error(IN_PROGRESS));
  useEntraInteraction.setState({ busy: true });
  interaction = run().finally(() => {
    interaction = null;
    setStatus(InteractionStatus.None);
  });
  return interaction;
}

export async function msalLogin() {
  const { msal } = await startMsal();
  const scopes = ['openid', 'profile', 'email', ...(env.entra.apiScope ? [env.entra.apiScope] : [])];
  try {
    await interact(() => msal.loginRedirect({ scopes, prompt: 'select_account' }));
  } catch (e) {
    // The user pressed Back at Microsoft and the browser restored this page.
    if (e instanceof AuthError && e.errorCode === 'user_cancelled') return;
    throw entraError(e);
  }
}

/** The account from the redirect response, or the one already signed in to this tab. */
export async function msalHandleRedirect(): Promise<AccountInfo | null> {
  const { msal, redirectError } = await startMsal();
  if (redirectError) throw redirectError;
  return msal.getActiveAccount();
}

/** Access token for the CrewRail API scope. The ID token is never returned or sent. */
export function msalAccessToken(): Promise<string | null> {
  // A page issues many API requests at once; they share one token request.
  tokenRequest ??= acquireToken().finally(() => { tokenRequest = null; });
  return tokenRequest;
}

async function acquireToken(): Promise<string | null> {
  const { msal } = await startMsal();
  const account = msal.getActiveAccount();
  if (!account || !env.entra.apiScope) return null;
  const request = { scopes: [env.entra.apiScope], account };
  try {
    return (await msal.acquireTokenSilent(request)).accessToken;
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      await interact(() => msal.acquireTokenRedirect(request)).catch((err) => { throw entraError(err); });
    } else if (e instanceof AuthError && NETWORK_CODES.has(e.errorCode)) {
      // Being offline must not end the session, which is what sending no token would do.
      throw new ApiError(entraError(e).message, { kind: 'network' });
    }
    return null;
  }
}

export async function msalLogout() {
  const { msal } = await startMsal();
  // If Back restores this page from memory, MSAL still holds the sign-out lock. A reload clears it.
  window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload(); }, { once: true });
  try {
    await interact(() => msal.logoutRedirect({ account: msal.getActiveAccount() ?? undefined }));
  } catch {
    // MSAL does not release its lock when sign-out fails, so start again from a fresh page.
    window.location.replace('/login');
  }
}

const IN_PROGRESS = 'A Microsoft sign-in is already in progress. Wait a moment, or reload the page and try again.';
const NETWORK_CODES = new Set(['no_network_connectivity', 'network_error', 'post_request_failed', 'get_request_failed', 'endpoints_resolution_error']);
const STALE_CODES = new Set(['no_token_request_cache_error', 'state_mismatch', 'state_not_found', 'no_state_in_hash', 'unable_to_parse_state', 'unable_to_parse_token_request_cache_error']);

/** MSAL error text is written for developers; keep the code for support and explain the rest. */
export function entraError(e: unknown): Error {
  if (!(e instanceof AuthError)) return e instanceof Error ? e : new Error('Microsoft sign-in failed.');
  const code = e.errorCode;
  if (code === 'interaction_in_progress') return new Error(IN_PROGRESS);
  if (NETWORK_CODES.has(code)) return new Error('Cannot reach Microsoft Entra ID. Check your connection and try again.');
  if (code === 'timed_out') return new Error('Microsoft took too long to respond. Please try again.');
  if (STALE_CODES.has(code)) return new Error('This Microsoft sign-in is no longer valid. Please sign in again.');
  const aadsts = /AADSTS\d+/.exec(e.errorMessage ?? '')?.[0];
  if (code === 'access_denied') return new Error(`Microsoft sign-in was cancelled or access was denied${aadsts ? ` (${aadsts})` : ''}.`);
  return new Error(`Microsoft sign-in failed (${aadsts ?? code}). Please try again, or contact your administrator if it continues.`);
}
