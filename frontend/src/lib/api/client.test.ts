import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '@/lib/env';
import { buildPath, endpointAvailable, http, request, setAuthBridge } from './client';
import { endpoints, type EndpointId } from './endpoints';
import { ApiError } from './errors';
import collection from '../../../docs/crewrail.postman_collection.json';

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
  const requests = collection.item.flatMap(group => group.item.map(item => item.request));
  const shape = (path: string) => path.replace(/\{\{\w+\}\}|:\w+/g, '{}');
  it.each(requests.map((r, i) => [i + 1, r] as const))('matches Postman request #%i using an isolated Axios adapter', async (_, r) => {
    const url = typeof r.url === 'string' ? r.url : (r.url as { raw: string }).raw;
    const [path, search] = url.replace('{{baseUrl}}', '').split('?');
    const id = (Object.keys(endpoints) as EndpointId[]).find(k =>
      endpoints[k].method === r.method && shape(endpoints[k].path) === shape(path));
    if (!id) throw new Error('Missing endpoint for ' + path);
    const params = Object.fromEntries(Array.from(endpoints[id].path.matchAll(/:(\w+)/g), (match, i) => [match[1], 'test/' + i]));
    const query = Object.fromEntries(new URLSearchParams(search));
    const body = 'body' in r && r.body ? JSON.parse(r.body.raw) : undefined;
    await request(id, { params, query, body });
    let index = 0;
    expect(last?.url).toBe(path.replace(/\{\{\w+\}\}/g, () => 'test%2F' + index++));
    expect(last?.method).toBe(r.method.toLowerCase());
    expect(last?.params).toEqual(query);
    if (body !== undefined) expect(JSON.parse(last?.data)).toEqual(body);
    const anonymous = 'auth' in r && r.auth?.type === 'noauth';
    expect(last?.headers.get('Authorization')).toBe(anonymous ? undefined : 'Bearer tok');
    expect(last?.headers.has('Idempotency-Key')).toBe('header' in r && !!r.header?.some(h => h.key === 'Idempotency-Key'));
  });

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
