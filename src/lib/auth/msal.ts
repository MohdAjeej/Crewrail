import type { AccountInfo, PublicClientApplication } from '@azure/msal-browser';
import { env, entraConfigured } from '@/lib/env';

/**
 * Microsoft Entra ID — SPA Authorization Code Flow with PKCE.
 * Public client only: no client secret exists or is ever bundled. MFA and conditional
 * access are enforced by Entra ID policies, not by CrewRail.
 * MSAL is loaded lazily so the dev bundle does not pay for it.
 */
let instance: PublicClientApplication | null = null;

const loginScopes = () => ['openid', 'profile', 'email', ...(env.entra.apiScope ? [env.entra.apiScope] : [])];

export async function getMsal() {
  if (!entraConfigured) return null;
  if (!instance) {
    const { PublicClientApplication } = await import('@azure/msal-browser');
    instance = new PublicClientApplication({
      auth: {
        clientId: env.entra.clientId,
        authority: `https://login.microsoftonline.com/${env.entra.tenantId}`,
        redirectUri: env.entra.redirectUri,
        postLogoutRedirectUri: `${window.location.origin}/login`,
      },
      cache: { cacheLocation: 'sessionStorage' },
    });
    await instance.initialize();
  }
  return instance;
}

export async function msalLogin() {
  const msal = await getMsal();
  if (!msal) throw new Error('Microsoft Entra ID is not configured');
  await msal.loginRedirect({ scopes: loginScopes(), prompt: 'select_account' });
}

export async function msalHandleRedirect(): Promise<AccountInfo | null> {
  const msal = await getMsal();
  if (!msal) return null;
  const result = await msal.handleRedirectPromise();
  const account = result?.account ?? msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null;
  if (account) msal.setActiveAccount(account);
  return account;
}

export async function msalAccessToken(): Promise<string | null> {
  const msal = await getMsal();
  const account = msal?.getActiveAccount();
  if (!msal || !account || !env.entra.apiScope) return null;
  try {
    const res = await msal.acquireTokenSilent({ scopes: [env.entra.apiScope], account });
    return res.accessToken;
  } catch (e) {
    const { InteractionRequiredAuthError } = await import('@azure/msal-browser');
    if (e instanceof InteractionRequiredAuthError) {
      await msal.acquireTokenRedirect({ scopes: [env.entra.apiScope], account });
    }
    return null;
  }
}

export async function msalLogout() {
  const msal = await getMsal();
  if (!msal) return;
  await msal.logoutRedirect({ account: msal.getActiveAccount() ?? undefined });
}
