import axios, { type AxiosRequestConfig } from 'axios';
import { env } from '@/lib/env';
import { uuid } from '@/lib/utils';
import { endpoints, type EndpointId } from './endpoints';
import { ApiError, toApiError } from './errors';

/** Hooks wired by the auth layer — keeps the HTTP client free of React/MSAL imports. */
interface AuthBridge {
  getAccessToken: () => Promise<string | null>;
  getActorId: () => string | null;
  onUnauthorized: () => void;
  onForbidden: (endpoint: string) => void;
}
let bridge: AuthBridge = {
  getAccessToken: async () => null,
  getActorId: () => null,
  onUnauthorized: () => {},
  onForbidden: () => {},
};
export function setAuthBridge(b: Partial<AuthBridge>) {
  bridge = { ...bridge, ...b };
}

export const http = axios.create({
  baseURL: env.apiBaseUrl || undefined,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use(async (config) => {
  const token = await bridge.getAccessToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  const actor = bridge.getActorId();
  // Backend (per Postman collection) identifies the acting user with X-Actor-Id.
  if (actor) config.headers.set('X-Actor-Id', actor);
  config.headers.set('X-Request-Id', uuid());
  return config;
});

export function isMocked(id: EndpointId) {
  if (env.apiMode === 'mock') return true;
  if (env.apiMode === 'live') return false;
  return endpoints[id].status === 'proposed';
}

export interface RequestOptions {
  params?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  responseType?: AxiosRequestConfig['responseType'];
}

export function buildPath(id: EndpointId, params?: Record<string, string | number>) {
  return endpoints[id].path.replace(/:([A-Za-z]+)/g, (_, key: string) => {
    const v = params?.[key];
    if (v === undefined || v === '') throw new Error(`Missing path parameter "${key}" for ${id}`);
    return encodeURIComponent(String(v));
  });
}

/** Typed request by endpoint id. All feature services go through this function. */
export async function request<T>(id: EndpointId, opts: RequestOptions = {}): Promise<T> {
  const def = endpoints[id];
  const url = buildPath(id, opts.params);
  // Operational changes require a live connection; never queue writes silently.
  if (def.method !== 'GET' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You are offline. Changes are disabled until the connection is restored.', { kind: 'network', endpoint: id });
  }
  const headers: Record<string, string> = { ...opts.headers };
  if ('idempotent' in def && def.idempotent) headers['Idempotency-Key'] = opts.idempotencyKey ?? uuid();
  const query = opts.query ? Object.fromEntries(Object.entries(opts.query).filter(([, v]) => v !== undefined && v !== null && v !== '')) : undefined;
  try {
    const res = await http.request<T>({
      method: def.method,
      url,
      params: query,
      data: opts.body,
      signal: opts.signal,
      headers,
      responseType: opts.responseType,
    });
    return res.data;
  } catch (e) {
    const err = toApiError(e, id);
    if (err.kind === 'unauthorized') bridge.onUnauthorized();
    if (err.kind === 'forbidden') bridge.onForbidden(id);
    throw err;
  }
}

/** Normalise backends that return either `T[]` or `{ items: T[] }` / `{ content: T[] }` (Spring Page). */
export function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const o = data as Record<string, unknown>;
    for (const k of ['items', 'content', 'data', 'results']) if (Array.isArray(o[k])) return o[k] as T[];
  }
  return [];
}
