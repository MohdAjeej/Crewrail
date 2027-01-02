import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { ApiError, parseRetryAfter, toApiError } from './errors';

const axiosErr = (status: number | undefined, data: unknown = {}, code?: string) => {
  const e = new AxiosError('x', code);
  if (status) e.response = { status, data, headers: { 'x-request-id': 'req-1' }, statusText: '', config: { headers: new AxiosHeaders() } };
  return e;
};

describe('toApiError', () => {
  it.each([
    [401, 'unauthorized'], [403, 'forbidden'], [404, 'not_found'], [409, 'conflict'], [412, 'conflict'],
    [400, 'validation'], [422, 'validation'], [501, 'not_implemented'], [429, 'rate_limited'], [500, 'server'], [503, 'server'],
  ])('maps HTTP %s to %s', (status, kind) => {
    expect(toApiError(axiosErr(status)).kind).toBe(kind);
  });

  it('treats a missing response as a network error', () => {
    expect(toApiError(axiosErr(undefined)).kind).toBe('network');
  });

  it('explains how long to wait after 429', () => {
    const e = axiosErr(429);
    e.response!.headers = { 'retry-after': '30' };
    expect(toApiError(e)).toMatchObject({ retryAfter: 30, message: 'Too many requests. Try again in 30 seconds.' });
    expect(parseRetryAfter('Thu, 01 Jan 2026 00:01:00 GMT', Date.parse('2026-01-01T00:00:00Z'))).toBe(60);
    expect(parseRetryAfter('soon')).toBeUndefined();
  });

  it('maps timeouts and cancellations', () => {
    expect(toApiError(axiosErr(undefined, {}, 'ECONNABORTED')).kind).toBe('timeout');
    expect(toApiError(axiosErr(undefined, {}, 'ERR_CANCELED')).kind).toBe('cancelled');
  });

  it('surfaces backend messages and field errors for business errors', () => {
    const e = toApiError(axiosErr(422, { message: 'Invalid rank', errors: [{ field: 'rank', message: 'Must be ≥ 1' }] }));
    expect(e.message).toBe('Invalid rank');
    expect(e.fieldErrors).toEqual({ rank: 'Must be ≥ 1' });
    expect(e.requestId).toBe('req-1');
  });

  it('accepts Spring-style error maps', () => {
    expect(toApiError(axiosErr(400, { errors: { name: ['required', 'too short'] } })).fieldErrors).toEqual({ name: 'required, too short' });
  });

  it('does not leak raw server messages for 5xx', () => {
    expect(toApiError(axiosErr(500, { message: 'NullPointerException at com.ontc…' })).message).not.toMatch(/NullPointer/);
  });

  it('says a gateway failure is temporary, and calls 504 a timeout', () => {
    for (const s of [502, 503]) expect(toApiError(axiosErr(s, '<html>nginx</html>')).message).toMatch(/temporarily unavailable/);
    expect(toApiError(axiosErr(504)).message).toMatch(/too long|time/i);
  });

  it('passes ApiError through unchanged', () => {
    const a = new ApiError('x', { kind: 'conflict' });
    expect(toApiError(a)).toBe(a);
  });
});
