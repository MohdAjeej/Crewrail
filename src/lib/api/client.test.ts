import type { InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPath, http, request, setAuthBridge } from './client';
import { ApiError } from './errors';

let last: InternalAxiosRequestConfig | null = null;
beforeEach(() => {
  last = null;
  http.defaults.adapter = async (config) => { last = config; return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config }; };
  setAuthBridge({ getActorId: () => 'dispatcher-1', getAccessToken: async () => null });
});
afterEach(() => vi.restoreAllMocks());

describe('API client', () => {
  it('sends X-Actor-Id (Postman contract) and a request id', async () => {
    await request('terminals.list');
    expect(last?.headers.get('X-Actor-Id')).toBe('dispatcher-1');
    expect(last?.headers.get('X-Request-Id')).toBeTruthy();
  });

  it('sends a Bearer token when MSAL provides one', async () => {
    setAuthBridge({ getAccessToken: async () => 'tok' });
    await request('terminals.list');
    expect(last?.headers.get('Authorization')).toBe('Bearer tok');
  });

  it('adds an Idempotency-Key to idempotent endpoints and honours a caller key', async () => {
    await request('calls.start', { body: { vacancyId: 'V1', mode: 'AUTO' } });
    expect(last?.headers.get('Idempotency-Key')).toMatch(/[0-9a-f-]{36}/);
    await request('calls.start', { body: {}, idempotencyKey: 'fixed-key' });
    expect(last?.headers.get('Idempotency-Key')).toBe('fixed-key');
  });

  it('does not add an Idempotency-Key to plain reads', async () => {
    await request('terminals.list');
    expect(last?.headers.get('Idempotency-Key')).toBeFalsy();
  });

  it('builds paths with encoded params', () => {
    expect(buildPath('vacancies.eligibleCrew', { id: 'V 1/2' })).toBe('/v1/vacancies/V%201%2F2/eligible-crew');
  });

  it('blocks writes while offline without hitting the network', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await expect(request('calls.start', { body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(last).toBeNull();
    await expect(request('terminals.list')).resolves.toEqual({ ok: true });
  });
});
