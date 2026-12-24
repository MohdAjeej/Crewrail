import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { asArray, request } from '@/lib/api/client';
import type { ActivityItem, AppNotification } from '@/types/domain';
import { useAuthStore } from '@/lib/auth/store';

export interface SearchResult {
  type: string;
  id: string;
  label: string;
  sublabel?: string;
  href: string;
}

export function useGlobalSearch(q: string) {
  return useQuery({
    queryKey: ['search', q],
    queryFn: ({ signal }) => request<{ results: SearchResult[] }>('search.global', { query: { q, limit: 20 }, signal }).then((r) => r.results ?? []),
    enabled: q.trim().length >= 2,
    staleTime: 15_000,
  });
}

export function useNotifications() {
  const authed = useAuthStore((s) => s.status === 'authenticated');
  return useQuery({
    queryKey: ['notifications'],
    queryFn: ({ signal }) => request<AppNotification[]>('notifications.list', { signal }).then(asArray<AppNotification>),
    enabled: authed,
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[] | 'ALL') => request('notifications.markRead', { body: { ids } }),
    onMutate: async (ids) => {
      qc.setQueryData<AppNotification[]>(['notifications'], (old) => old?.map((n) => (ids === 'ALL' || ids.includes(n.id) ? { ...n, read: true } : n)));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    meta: { silent: true },
  });
}

export function useActivity(terminalId?: string) {
  return useQuery({
    queryKey: ['activity', terminalId],
    queryFn: ({ signal }) => request<ActivityItem[]>('activity.list', { query: { terminalId, limit: 20 }, signal }).then(asArray<ActivityItem>),
    refetchInterval: 30_000,
  });
}
