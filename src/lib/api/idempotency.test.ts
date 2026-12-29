import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, type ApiErrorKind } from './errors';
import { clearIdempotencyKeys, withIdempotencyKey } from './idempotency';
import { sendOnce } from './hooks';

const fail = (kind: ApiErrorKind) => async () => { throw new ApiError('x', { kind }); };
const keyOf = (payload: unknown) => withIdempotencyKey('calls.start', payload, async (k) => k);
async function failWith(payload: unknown, kind: ApiErrorKind) {
  let used = '';
  await withIdempotencyKey('calls.start', payload, (k) => { used = k; return fail(kind)(); }).catch(() => undefined);
  return used;
}
beforeEach(clearIdempotencyKeys);

describe('idempotency keys', () => {
  it('gives each new operation its own key, even with the same payload', async () => {
    expect(await keyOf({ vacancyId: 'V1' })).not.toBe(await keyOf({ vacancyId: 'V1' }));
  });
  it.each<ApiErrorKind>(['network', 'timeout', 'server', 'conflict'])('reuses the key when retrying after %s', async (kind) => {
    const first = await failWith({ vacancyId: 'V1' }, kind);
    expect(await keyOf({ vacancyId: 'V1' })).toBe(first);
  });
  it('uses a new key when the payload changes or the backend rejected the request', async () => {
    const first = await failWith({ vacancyId: 'V1' }, 'network');
    expect(await keyOf({ vacancyId: 'V2' })).not.toBe(first);
    const rejected = await failWith({ vacancyId: 'V3' }, 'validation');
    expect(await keyOf({ vacancyId: 'V3' })).not.toBe(rejected);
  });
});

describe('sendOnce', () => {
  it('turns a double submit into one request, then allows the next one', async () => {
    let sent = 0;
    const send = async () => { sent += 1; await Promise.resolve(); return sent; };
    await Promise.all([sendOnce('a', { x: 1 }, send), sendOnce('a', { x: 1 }, send)]);
    expect(sent).toBe(1);
    await sendOnce('a', { x: 1 }, send);
    expect(sent).toBe(2);
  });
});
