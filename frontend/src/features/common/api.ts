import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { asArray, endpointAvailable, request } from '@/lib/api/client';
import type { ActivityItem, AppNotification } from '@/types/domain';
import { useAuthStore } from '@/lib/auth/store';
import { useLocalNotifications, useMarkLocalRead } from './localNotifications';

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

function useBackendNotifications() {
  const authed = useAuthStore((s) => s.status === 'authenticated');
  const q = useQuery({
    queryKey: ['notifications'],
    queryFn: ({ signal }) => request<AppNotification[]>('notifications.list', { signal }).then(raw => asArray<AppNotification & { subject?: string; createdAt?: string }>(raw).map(n => ({ ...n, title: n.title ?? n.subject ?? '', at: n.at ?? n.createdAt ?? '', href: n.href?.startsWith('/') && !n.href.startsWith('//') ? n.href : undefined }))),
    enabled: authed,
    refetchInterval: 60_000,
  });
  return { ...q, missing: [] as string[] };
}

function useMarkBackendRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => request('notifications.markRead', { body: { ids } }),
    onMutate: async (ids: string[]) => {
      qc.setQueryData<AppNotification[]>(['notifications'], (old) => old?.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    meta: { silent: true },
  });
}

/** The delivery log has no per-user read API. Keep personal alerts derived from live data until both operations exist. */
export const NOTIFICATION_FEED_AVAILABLE = endpointAvailable('notifications.list') && endpointAvailable('notifications.markRead');
export const useNotifications = NOTIFICATION_FEED_AVAILABLE ? useBackendNotifications : useLocalNotifications;
export const useMarkNotificationsRead = NOTIFICATION_FEED_AVAILABLE ? useMarkBackendRead : useMarkLocalRead;

export function useActivity(terminalId?: string) {
  return useQuery({
    queryKey: ['activity', terminalId],
    queryFn: ({ signal }) => request<ActivityItem[]>('activity.list', { query: { terminalId, limit: 20 }, signal }).then(asArray<ActivityItem>),
    refetchInterval: 30_000,
  });
}
