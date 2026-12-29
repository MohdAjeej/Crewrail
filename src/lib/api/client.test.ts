import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '@/lib/env';
import { buildPath, endpointAvailable, http, request, setAuthBridge } from './client';
import { endpoints, type EndpointId } from './endpoints';
import { ApiError } from './errors';

let last: InternalAxiosRequestConfig | null = null;
const respond = (status: number, data: unknown = {}, headers: Record<string, string> = {}) => {
  http.defaults.adapter = async (config) => {
    last = config;
    const response = { data, status, statusText: '', headers, config };
    if (status >= 400) throw new AxiosError('failed', undefined, config, null, response);
    return response;
  };
};
beforeEach(() => {
  last = null;
  respond(200, { ok: true });
  setAuthBridge({ getAccessToken: async () => 'tok', usesRealIdentity: () => false, onUnauthorized: () => {}, onForbidden: () => {} });
});
afterEach(() => vi.restoreAllMocks());

describe('API client', () => {
  it('sends the bearer token and a request id, and no X-Actor-Id', async () => {
    await request('terminals.list');
    expect(last?.headers.get('Authorization')).toBe('Bearer tok');
    expect(last?.headers.get('X-Request-Id')).toBeTruthy();
    expect(last?.headers.has('X-Actor-Id')).toBe(false);
  });

  it('uses the exact contract path, with no added prefix', async () => {
    await request('employees.list');
    expect(last?.url).toBe('/api/employees');
    await request('terminals.list');
    expect(last?.url).toBe('/v1/terminals');
  });

  it('never attaches a token to development sign-in', async () => {
    await request('auth.devLogin', { body: {} });
    expect(last?.headers.has('Authorization')).toBe(false);
  });

  it('sends nothing for functions the backend does not have', async () => {
    const missing = (Object.keys(endpoints) as EndpointId[]).filter((id) => !endpointAvailable(id));
    expect(missing.length).toBeGreaterThan(0);
    for (const id of missing) await expect(request(id, { params: { id: 'x' } })).rejects.toMatchObject({ kind: 'not_implemented' });
    expect(last).toBeNull();
  });

  it('refuses to send a Microsoft identity over plain HTTP', async () => {
    const original = env.insecureApiHop;
    (env as { insecureApiHop: string | null }).insecureApiHop = 'http://backend.example.test:8090';
    try {
      setAuthBridge({ usesRealIdentity: () => true });
      await expect(request('employees.list')).rejects.toMatchObject({ kind: 'insecure' });
      expect(last).toBeNull();
      setAuthBridge({ usesRealIdentity: () => false });
      await request('employees.list');
      expect(last).not.toBeNull();
    } finally {
      (env as { insecureApiHop: string | null }).insecureApiHop = original;
    }
  });

  it('adds an Idempotency-Key to idempotent endpoints and honours a caller key', async () => {
    await request('calls.start', { body: { vacancyId: 'V1', mode: 'AUTO' } });
    expect(last?.headers.get('Idempotency-Key')).toMatch(/[0-9a-f-]{36}/);
    await request('calls.start', { body: {}, idempotencyKey: 'fixed-key' });
    expect(last?.headers.get('Idempotency-Key')).toBe('fixed-key');
    await request('terminals.list');
    expect(last?.headers.get('Idempotency-Key')).toBeFalsy();
  });

  it('expires the session on 401 and reports 403', async () => {
    const onUnauthorized = vi.fn();
    const onForbidden = vi.fn();
    setAuthBridge({ onUnauthorized, onForbidden });
    respond(401);
    await expect(request('employees.list')).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(onUnauthorized).toHaveBeenCalledOnce();
    respond(403);
    await expect(request('employees.list')).rejects.toMatchObject({ kind: 'forbidden' });
    expect(onForbidden).toHaveBeenCalledWith('employees.list');
  });

  it('builds paths with encoded params and rejects missing ones', () => {
    expect(buildPath('vacancies.eligibleCrew', { id: 'V 1/2' })).toBe('/v1/vacancies/V%201%2F2/eligible-crew');
    expect(() => buildPath('vacancies.eligibleCrew', {})).toThrow(/Missing path parameter/);
  });

  it('blocks writes while offline without hitting the network', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await expect(request('calls.start', { body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(last).toBeNull();
    await expect(request('terminals.list')).resolves.toEqual({ ok: true });
  });
});
