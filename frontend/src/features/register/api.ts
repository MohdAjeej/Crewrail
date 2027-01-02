import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { asArray, endpointAvailable, request } from '@/lib/api/client';
import { useApiList, useApiMutation } from '@/lib/api/hooks';
import { normalizeRecord } from './model';
import type { Option, RegisterConfig, RegisterField, RegisterKey, RegisterRecord } from './types';

export const useRegister = (key: RegisterKey, query?: Record<string, string>) =>
  useApiList<RegisterRecord>(['register', key, query ?? {}], `${key}.list`, { query, map: normalizeRecord });

const touched = (c: RegisterConfig) => [['register', c.key], ['source'], ...(c.invalidates ?? [])];
export const useCreateRecord = (c: RegisterConfig) => useApiMutation<RegisterRecord>(`${c.key}.create`, { invalidate: touched(c), success: `${c.singular} saved` });
export const useUpdateRecord = (c: RegisterConfig) => useApiMutation<RegisterRecord>(`${c.key}.update`, { invalidate: touched(c), success: `${c.singular} updated` });
export const useTransition = (c: RegisterConfig) => useApiMutation<RegisterRecord>(`${c.key}.transition`, { invalidate: touched(c), success: `${c.singular} updated` });

/** Dropdown options for every field that refers to other records. */
export function useFieldOptions(fields: RegisterField[]): Record<string, Option[]> {
  const sourced = useMemo(() => fields.filter((f) => f.source), [fields]);
  const results = useQueries({
    queries: sourced.map((f) => ({
      queryKey: ['source', f.source, f.key],
      queryFn: ({ signal }: { signal: AbortSignal }) => request<unknown>(f.source!, { signal }).then((d) => asArray<Record<string, unknown>>(d)),
      enabled: endpointAvailable(f.source!),
      staleTime: 60_000,
    })),
  });
  return Object.fromEntries(fields.map((f) => {
    const i = sourced.indexOf(f);
    if (i < 0) return [f.key, f.options ?? []];
    return [f.key, (results[i].data ?? []).filter((r) => f.sourceFilter?.(r) ?? true).map((r) => {
      const value = String(r[f.optionValue ?? 'id'] ?? '');
      return { value, label: f.optionLabel?.(r) || String(r.name ?? r.title ?? value) };
    })];
  }));
}
