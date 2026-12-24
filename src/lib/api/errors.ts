import { AxiosError } from 'axios';

export type ApiErrorKind = 'network' | 'timeout' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'validation' | 'server' | 'not_implemented' | 'cancelled' | 'unknown';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly fieldErrors?: Record<string, string>;
  readonly requestId?: string;
  readonly endpoint?: string;

  constructor(message: string, opts: { kind: ApiErrorKind; status?: number; fieldErrors?: Record<string, string>; requestId?: string; endpoint?: string }) {
    super(message);
    this.name = 'ApiError';
    this.kind = opts.kind;
    this.status = opts.status;
    this.fieldErrors = opts.fieldErrors;
    this.requestId = opts.requestId;
    this.endpoint = opts.endpoint;
  }

  get retryable() {
    return this.kind === 'network' || this.kind === 'timeout' || this.kind === 'server';
  }
}

const friendly: Record<ApiErrorKind, string> = {
  network: 'Cannot reach the CrewRail service. Check your connection.',
  timeout: 'The server took too long to respond.',
  unauthorized: 'Your session has expired. Please sign in again.',
  forbidden: 'You do not have permission to perform this action.',
  not_found: 'The requested record was not found.',
  conflict: 'This record was changed by someone else. Refresh and try again.',
  validation: 'Some information is invalid. Please review the highlighted fields.',
  server: 'The server encountered an error. Please try again.',
  not_implemented: 'This backend endpoint is not available yet.',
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

export function toApiError(err: unknown, endpoint?: string): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof AxiosError) {
    if (err.code === 'ERR_CANCELED') return new ApiError(friendly.cancelled, { kind: 'cancelled', endpoint });
    if (err.code === 'ECONNABORTED') return new ApiError(friendly.timeout, { kind: 'timeout', endpoint });
    const status = err.response?.status;
    const body = (err.response?.data ?? {}) as ProblemBody;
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
      : status === 501 ? 'not_implemented'
      : status >= 500 ? 'server'
      : 'unknown';
    const serverMsg = typeof body === 'object' ? body.detail || body.message || body.title || body.error : undefined;
    return new ApiError(serverMsg && kind !== 'server' ? serverMsg : friendly[kind], { kind, status, fieldErrors, requestId, endpoint });
  }
  if (err instanceof Error) return new ApiError(err.message, { kind: 'unknown', endpoint });
  return new ApiError(friendly.unknown, { kind: 'unknown', endpoint });
}

export function errorMessage(err: unknown) {
  return toApiError(err).message;
}
