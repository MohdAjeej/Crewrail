import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from 'sonner';
import { asArray, request, type RequestOptions } from './client';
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

export interface MutationVars {
  params?: Params;
  body?: unknown;
  query?: Q;
  idempotencyKey?: string;
}

/** Mutation by endpoint id with cache invalidation and success toast. */
export function useApiMutation<TRes = unknown>(id: EndpointId, opts: { invalidate?: QueryKey[]; success?: string | ((r: TRes) => string); onSuccess?: (r: TRes, v: MutationVars) => void } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: MutationVars) => request<TRes>(id, v),
    onSuccess: (r, v) => {
      opts.invalidate?.forEach((k) => qc.invalidateQueries({ queryKey: k }));
      if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(r) : opts.success);
      opts.onSuccess?.(r, v);
    },
  });
}
