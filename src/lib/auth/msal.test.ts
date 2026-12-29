import type * as Msal from '@azure/msal-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pca = vi.hoisted(() => ({
  created: 0,
  initialize: vi.fn(),
  handleRedirectPromise: vi.fn(),
  loginRedirect: vi.fn(),
  logoutRedirect: vi.fn(),
  acquireTokenSilent: vi.fn(),
  acquireTokenRedirect: vi.fn(),
  getActiveAccount: vi.fn(),
  setActiveAccount: vi.fn(),
  addEventCallback: vi.fn(),
}));

vi.mock('@/lib/env', () => ({
  entraConfigured: true,
  env: { entra: { clientId: 'client', tenantId: 'tenant', redirectUri: 'https://crewrail.example.test/login', apiScope: 'api://crewrail-api/.default' } },
}));
vi.mock('@azure/msal-browser', async (original) => ({
  ...(await original<typeof Msal>()),
  PublicClientApplication: class { constructor() { pca.created++; Object.assign(this, pca); } },
}));

const load = async () => ({
  ...(await import('./msal')),
  ...(await import('./interaction')),
  ...(await import('@azure/msal-browser')),
});
const never = () => new Promise<void>(() => {});

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  pca.created = 0;
  pca.initialize.mockResolvedValue(undefined);
  pca.handleRedirectPromise.mockResolvedValue(null);
  pca.loginRedirect.mockResolvedValue(undefined);
  pca.getActiveAccount.mockReturnValue({ homeAccountId: 'a' });
});

describe('MSAL startup', () => {
  it('creates one client and processes the redirect once, before any sign-in', async () => {
    let finish!: (v: null) => void;
    pca.handleRedirectPromise.mockReturnValue(new Promise((r) => { finish = r; }));
    pca.loginRedirect.mockImplementation(never);
    const m = await load();
    void m.startMsal();
    void m.msalLogin();
    void m.msalLogin();
    await vi.waitFor(() => expect(pca.handleRedirectPromise).toHaveBeenCalled());
    expect(m.useEntraInteraction.getState().busy).toBe(true);
    expect(pca.loginRedirect).not.toHaveBeenCalled();
    finish(null);
    await vi.waitFor(() => expect(pca.loginRedirect).toHaveBeenCalled());
    await Promise.resolve();
    expect(pca.created).toBe(1);
    expect(pca.initialize).toHaveBeenCalledTimes(1);
    expect(pca.handleRedirectPromise).toHaveBeenCalledTimes(1);
    expect(pca.loginRedirect).toHaveBeenCalledTimes(1);
  });

  it('can be retried after initialisation fails, with the same client', async () => {
    pca.initialize.mockRejectedValueOnce(new Error('offline'));
    const m = await load();
    await expect(m.startMsal()).rejects.toThrow('offline');
    expect(m.useEntraInteraction.getState().busy).toBe(false);
    await m.startMsal();
    expect(pca.created).toBe(1);
  });

  it('reports a rejected response but still allows a new sign-in', async () => {
    const m = await load();
    pca.handleRedirectPromise.mockRejectedValue(new m.AuthError('no_token_request_cache_error', ''));
    await expect(m.msalHandleRedirect()).rejects.toThrow('no longer valid');
    expect(m.useEntraInteraction.getState().busy).toBe(false);
    await m.msalLogin();
    expect(pca.loginRedirect).toHaveBeenCalledTimes(1);
  });
});

describe('MSAL tokens', () => {
  it('shares one silent request and one redirect between concurrent callers', async () => {
    const m = await load();
    pca.acquireTokenSilent.mockRejectedValue(new m.InteractionRequiredAuthError('interaction_required', ''));
    pca.acquireTokenRedirect.mockImplementation(never);
    for (let i = 0; i < 5; i++) void m.msalAccessToken();
    await vi.waitFor(() => expect(pca.acquireTokenRedirect).toHaveBeenCalled());
    expect(pca.acquireTokenSilent).toHaveBeenCalledTimes(1);
    expect(pca.acquireTokenRedirect).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when the network is down', async () => {
    const m = await load();
    pca.acquireTokenSilent.mockRejectedValue(new m.AuthError('no_network_connectivity', ''));
    await expect(m.msalAccessToken()).rejects.toMatchObject({ kind: 'network' });
  });
});
