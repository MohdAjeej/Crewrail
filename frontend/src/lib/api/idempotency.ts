import { uuid } from '@/lib/utils';
import { ApiError, type ApiErrorKind } from './errors';

/** Keys of operations whose outcome is still unknown, by operation and exact payload. */
const unresolved = new Map<string, string>();

/** The backend answered and did not run the operation, so a later attempt is a new operation. */
const NOT_EXECUTED: ApiErrorKind[] = ['validation', 'unauthorized', 'forbidden', 'not_found', 'rate_limited', 'not_implemented', 'insecure'];

/**
 * Runs one operation with its own Idempotency-Key. The key is reused only when the identical
 * operation is retried after an outcome the client could not see (timeout, network, 5xx, 409),
 * even if the dialog was closed in between. Anything else gets a new key.
 */
export async function withIdempotencyKey<T>(operation: string, payload: unknown, send: (key: string) => Promise<T>): Promise<T> {
  const id = `${operation}:${JSON.stringify(payload)}`;
  const key = unresolved.get(id) ?? uuid();
  unresolved.set(id, key);
  try {
    const result = await send(key);
    // A previous session can finish after the next user has started a matching operation.
    if (unresolved.get(id) === key) unresolved.delete(id);
    return result;
  } catch (e) {
    if (unresolved.get(id) === key && e instanceof ApiError && NOT_EXECUTED.includes(e.kind)) unresolved.delete(id);
    throw e;
  }
}

export const clearIdempotencyKeys = () => unresolved.clear();
