import { AxiosError } from 'axios';

export type ApiErrorKind = 'network' | 'timeout' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'validation' | 'server' | 'not_implemented' | 'rate_limited' | 'insecure' | 'cancelled' | 'unknown';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly fieldErrors?: Record<string, string>;
  readonly requestId?: string;
  readonly endpoint?: string;
  /** Seconds to wait, from a 429 Retry-After header. */
  readonly retryAfter?: number;

  constructor(message: string, opts: { kind: ApiErrorKind; status?: number; fieldErrors?: Record<string, string>; requestId?: string; endpoint?: string; retryAfter?: number }) {
    super(message);
    this.name = 'ApiError';
    this.kind = opts.kind;
    this.status = opts.status;
    this.fieldErrors = opts.fieldErrors;
    this.requestId = opts.requestId;
    this.endpoint = opts.endpoint;
    this.retryAfter = opts.retryAfter;
  }

  get retryable() {
    return this.kind === 'network' || this.kind === 'timeout' || this.kind === 'server';
  }
}

const friendly: Record<ApiErrorKind, string> = {
  network: 'Cannot reach the CrewRail service. It may be down, blocked by the network, or not configured to accept requests from this site (CORS).',
  timeout: 'The server took too long to respond.',
  unauthorized: 'Your session has expired. Please sign in again.',
  forbidden: 'You do not have permission to perform this action.',
  not_found: 'The requested record was not found.',
  conflict: 'This record was changed by someone else. Refresh and try again.',
  validation: 'Some information is invalid. Please review the highlighted fields.',
  server: 'The server encountered an error. Please try again.',
  not_implemented: 'The backend does not provide this function yet.',
  rate_limited: 'Too many requests. Please wait before trying again.',
  insecure: 'This connection is not secure, so the request was not sent.',
  cancelled: 'Request cancelled.',
  unknown: 'Something went wrong.',
};

interface ProblemBody {
  message?: string;
  title?: string;
  detail?: string;
  error?: string;
  errors?: Record<string, string | string[]> | { field: string; message: string }[];
}

/** Error bodies arrive as text when the request asked for text (CSV downloads). */
function parseBody(data: unknown): ProblemBody {
  if (typeof data === 'string') {
    try {
      const parsed: unknown = JSON.parse(data);
      return parsed && typeof parsed === 'object' ? (parsed as ProblemBody) : {};
    } catch {
      return {};
    }
  }
  return (data ?? {}) as ProblemBody;
}

/** Retry-After is either a number of seconds or an HTTP date. */
export function parseRetryAfter(value: unknown, now = Date.now()): number | undefined {
  if (value == null || value === '') return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds > 0 ? Math.ceil(seconds) : undefined;
  const at = Date.parse(String(value));
  return Number.isNaN(at) || at <= now ? undefined : Math.ceil((at - now) / 1000);
}

export function toApiError(err: unknown, endpoint?: string): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof AxiosError) {
    if (err.code === 'ERR_CANCELED') return new ApiError(friendly.cancelled, { kind: 'cancelled', endpoint });
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') return new ApiError(friendly.timeout, { kind: 'timeout', endpoint });
    const status = err.response?.status;
    const body = parseBody(err.response?.data);
    const requestId = (err.response?.headers?.['x-request-id'] as string | undefined) ?? undefined;
    if (!status) return new ApiError(friendly.network, { kind: 'network', endpoint });
    let fieldErrors: Record<string, string> | undefined;
    if (Array.isArray(body.errors)) fieldErrors = Object.fromEntries(body.errors.map((e) => [e.field, e.message]));
    else if (body.errors && typeof body.errors === 'object')
      fieldErrors = Object.fromEntries(Object.entries(body.errors).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : String(v)]));
    const kind: ApiErrorKind =
      status === 401 ? 'unauthorized'
      : status === 403 ? 'forbidden'
      : status === 404 ? 'not_found'
      : status === 409 || status === 412 ? 'conflict'
      : status === 400 || status === 422 ? 'validation'
      : status === 429 ? 'rate_limited'
      : status === 501 ? 'not_implemented'
      : status >= 500 ? 'server'
      : 'unknown';
    const outage = status === 502 || status === 503 ? 'The CrewRail service is temporarily unavailable. Please try again shortly.' : status === 504 ? friendly.timeout : undefined;
    const serverMsg = typeof body === 'object' ? body.detail || body.message || body.title || body.error : undefined;
    const retryAfter = kind === 'rate_limited' ? parseRetryAfter(err.response?.headers?.['retry-after']) : undefined;
    const message = kind === 'rate_limited' && retryAfter ? `Too many requests. Try again in ${retryAfter} seconds.` : outage ? outage : serverMsg && kind !== 'server' ? String(serverMsg) : friendly[kind];
    return new ApiError(message, { kind, status, fieldErrors, requestId, endpoint, retryAfter });
  }
  if (err instanceof Error) return new ApiError(err.message, { kind: 'unknown', endpoint });
  return new ApiError(friendly.unknown, { kind: 'unknown', endpoint });
}

export function errorMessage(err: unknown) {
  return toApiError(err).message;
}
