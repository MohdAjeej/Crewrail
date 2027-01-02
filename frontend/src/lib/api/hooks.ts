import { useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from 'sonner';
import { asArray, endpointAvailable, request, type RequestOptions } from './client';
import type { EndpointId } from './endpoints';

type Q = RequestOptions['query'];
type Params = RequestOptions['params'];

interface ListOpts<T> {
  query?: Q;
  params?: Params;
  map?: (raw: never, index: number) => T;
  enabled?: boolean;
  refetchInterval?: number | false;
  staleTime?: number;
}

/** GET returning a list. Tolerates `T[]`, `{items}`, `{content}` (Spring Page) shapes. */
export function useApiList<T>(key: QueryKey, id: EndpointId, opts: ListOpts<T> = {}) {
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      request<unknown>(id, { signal, query: opts.query, params: opts.params }).then((d) => {
        const arr = asArray<never>(d);
        return (opts.map ? arr.map(opts.map) : arr) as T[];
      }),
    enabled: opts.enabled,
    refetchInterval: opts.refetchInterval,
    staleTime: opts.staleTime,
  });
}

interface ItemOpts<T> {
  query?: Q;
  params?: Params;
  map?: (raw: never) => T;
  enabled?: boolean;
  refetchInterval?: number | false;
}
export function useApiItem<T>(key: QueryKey, id: EndpointId, opts: ItemOpts<T> = {}) {
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => request<never>(id, { signal, query: opts.query, params: opts.params }).then((d) => (opts.map ? opts.map(d) : (d as T))),
    enabled: opts.enabled,
    refetchInterval: opts.refetchInterval,
  });
}

/** null when the backend sent nothing usable; a missing number is never shown as 0. */
export function numberOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Records returned by this session's own writes. The backend has no "get by ID" or list API for
 * several resources, so its create/publish responses are kept in the query cache (memory only,
 * cleared at sign-out).
 */
export type RecordKind = 'board' | 'vacancy' | 'rule' | 'call' | 'bid-cycle' | 'vacation-run' | 'time-record' | 'leave-request' | 'leave-decision';
type Raw = Record<string, unknown>;
const createdKey = (kind: RecordKind) => ['created', kind];

export function rememberRecord(qc: QueryClient, kind: RecordKind, response: unknown, params?: Params) {
  const r: Raw = response && typeof response === 'object' && !Array.isArray(response) ? (response as Raw) : {};
  const id = String(r.id ?? params?.id ?? '');
  if (!id) return;
  qc.setQueryDefaults(createdKey(kind), { gcTime: Infinity, staleTime: Infinity });
  qc.setQueryData<Raw[]>(createdKey(kind), (old = []) => [{ ...old.find((x) => x.id === id), ...r, id }, ...old.filter((x) => x.id !== id)]);
}

export function useCreatedRecords<T = Raw>(kind: RecordKind, map?: (raw: never) => T): T[] {
  const { data } = useQuery<Raw[]>({ queryKey: createdKey(kind), queryFn: () => [], enabled: false, staleTime: Infinity, gcTime: Infinity });
  return (data ?? []).map((r) => (map ? map(r as never) : (r as T)));
}

interface RecordOpts<T> {
  kind: RecordKind;
  map: (raw: never) => T;
  /** Contract endpoint whose list may contain the record. */
  list?: { id: EndpointId; query?: Q; map: (raw: never) => T };
  /** Called when nothing is known about the ID. Default: a record holding only its ID, so ID-based actions still work. */
  missing?: () => never;
}

/** One record by ID, for resources whose "get" endpoint may not exist in the backend. */
export function useRecord<T>(key: QueryKey, getId: EndpointId, id: string | undefined, opts: RecordOpts<T>) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: key,
    enabled: !!id,
    queryFn: async ({ signal }) => {
      if (endpointAvailable(getId)) return opts.map(await request<never>(getId, { signal, params: { id: id! } }));
      if (opts.list) {
        const rows = asArray<Raw>(await request<unknown>(opts.list.id, { signal, query: opts.list.query }));
        const hit = rows.find((r) => String(r.id) === id);
        if (hit) return opts.list.map(hit as never);
      }
      const own = qc.getQueryData<Raw[]>(createdKey(opts.kind))?.find((r) => r.id === id);
      if (own) return opts.map(own as never);
      if (opts.missing) return opts.missing();
      return opts.map({ id } as never);
    },
  });
}

export interface MutationVars {
  params?: Params;
  body?: unknown;
  query?: Q;
  idempotencyKey?: string;
}

/** Writes in flight, by endpoint and payload. */
const inFlight = new Map<string, Promise<unknown>>();
export const clearPendingWrites = () => inFlight.clear();

/**
 * Runs `send` unless the identical write is already in flight, in which case the caller joins
 * that request. A double click therefore results in one request and one set of side effects.
 */
export function sendOnce<T>(id: string, vars: unknown, send: () => Promise<T>): Promise<T> {
  const key = `${id}:${JSON.stringify(vars)}`;
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;
  const p = send().finally(() => {
    if (inFlight.get(key) === p) inFlight.delete(key);
  });
  inFlight.set(key, p);
  return p;
}

/** Mutation by endpoint id with cache invalidation, duplicate-submit protection and success toast. */
export function useApiMutation<TRes = unknown>(id: EndpointId, opts: { invalidate?: QueryKey[]; remember?: RecordKind; /** Part of the reply to keep; replies that only confirm must not overwrite what is known. */ rememberAs?: (r: TRes, v: MutationVars) => object; success?: string | ((r: TRes) => string); onSuccess?: (r: TRes, v: MutationVars) => void } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: MutationVars) =>
      sendOnce(id, [v.params, v.query, v.body], async () => {
        const r = await request<TRes>(id, v);
        if (opts.remember) rememberRecord(qc, opts.remember, opts.rememberAs ? Object.fromEntries(Object.entries(opts.rememberAs(r, v)).filter(([, x]) => x !== undefined)) : r, v.params);
        opts.invalidate?.forEach((k) => void qc.invalidateQueries({ queryKey: k }));
        if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(r) : opts.success);
        opts.onSuccess?.(r, v);
        return r;
      }),
  });
}
