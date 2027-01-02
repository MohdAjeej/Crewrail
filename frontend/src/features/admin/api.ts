import { useInfiniteQuery } from '@tanstack/react-query';
import { asArray, request } from '@/lib/api/client';
import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { AppUser, AuditEvent, LegalHold, NotificationLog, NotificationTemplate, OrgSettings, PrivacyRequest, RetentionPolicy, RoleDef } from '@/types/domain';

export const useUsers = () => useApiList<AppUser>(['admin', 'users'], 'admin.users');
export const useRoles = () => useApiList<RoleDef>(['admin', 'roles'], 'admin.roles');
export interface RoleGrant { role: string; permissions: string[] }
/** Reads GET /v1/auth/roles, given either as { ROLE: [keys] } or as a list of { role, permissions }. */
export function parseRoleGrants(raw: unknown): RoleGrant[] {
  const keys = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const inner = raw && typeof raw === 'object' && !Array.isArray(raw) && 'roles' in raw ? (raw as { roles: unknown }).roles : raw;
  if (Array.isArray(inner)) return inner.map((r): RoleGrant => (typeof r === 'string' ? { role: r, permissions: [] } : { role: String(r?.role ?? r?.name ?? r?.key ?? ''), permissions: keys(r?.permissions) })).filter((r) => r.role);
  if (!inner || typeof inner !== 'object') return [];
  return Object.entries(inner).map(([role, v]) => ({ role, permissions: keys(Array.isArray(v) ? v : (v as { permissions?: unknown } | null)?.permissions) }));
}
export const useRoleGrants = () => useApiItem<RoleGrant[]>(['auth', 'roles'], 'auth.roles', { map: parseRoleGrants });
export const useUpdateUser = () => useApiMutation('admin.updateUser', { invalidate: [['admin']], success: 'User updated' });
export const useInviteUser = () => useApiMutation('admin.inviteUser', { invalidate: [['admin']], success: 'User provisioned — they can sign in with Microsoft' });
export const useUpdateRole = () => useApiMutation('admin.updateRole', { invalidate: [['admin', 'roles']], success: 'Role permissions saved' });
export const useOrgSettings = () => useApiItem<OrgSettings>(['admin', 'settings'], 'admin.settings');
export const useSaveSettings = () => useApiMutation('admin.updateSettings', { invalidate: [['admin', 'settings']], success: 'Organization settings saved' });
export const useTemplates = () => useApiList<NotificationTemplate>(['admin', 'templates'], 'admin.templates');
export const useSaveTemplate = () => useApiMutation('admin.updateTemplate', { invalidate: [['admin', 'templates']], success: 'Template saved' });
export const usePreviewTemplate = () => useApiMutation<{ subject?: string; body: string }>('admin.previewTemplate');
export const useNotificationLog = () => useApiList<NotificationLog>(['admin', 'notification-log'], 'admin.notificationLog');
export const useRetryNotification = () => useApiMutation('admin.retryNotification', { invalidate: [['admin', 'notification-log']], success: 'Retry queued' });
/** The deployed record is { id, occurredAt, actorId, employeeId, eventType, details }; anything else sits inside details. */
export function normalizeAudit(event: AuditEvent & { occurredAt?: string; actorId?: string; employeeId?: string }) {
  const inner = (event.details && typeof event.details === 'object' && !Array.isArray(event.details) ? event.details : {}) as Partial<AuditEvent>;
  const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  return {
    ...event,
    entityType: event.entityType ?? text(inner.entityType),
    entityId: event.entityId ?? text(inner.entityId),
    reason: event.reason ?? text(inner.reason),
    previousValue: event.previousValue ?? inner.previousValue,
    newValue: event.newValue ?? inner.newValue,
    at: event.at ?? event.occurredAt,
    actor: event.actor ?? event.actorId,
    employee: event.employee ?? event.employeeId,
  };
}

export function auditPage(data: unknown, current: number) {
  const page = data as { number?: number; totalPages?: number; page?: { number?: number; totalPages?: number } } | null;
  const meta = page?.page ?? page;
  const next = meta?.number === current && typeof meta.totalPages === 'number' && current + 1 < meta.totalPages
    ? current + 1 : undefined;
  return { rows: asArray<AuditEvent>(data).map(normalizeAudit), next };
}

export function useAudit(from: string, to: string, employeeId?: string) {
  const query = useInfiniteQuery({
    queryKey: employeeId ? ['audit', from, to, employeeId] : ['audit', from, to],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const data = await request<unknown>('audit.search', {
        signal, query: { from, to, ...(employeeId ? { employeeId } : {}), ...(pageParam ? { page: pageParam } : {}) },
      });
      return auditPage(data, pageParam);
    },
    getNextPageParam: (page) => page.next,
    select: (data) => [...new Map(data.pages.flatMap((page) => page.rows).map((event) => [event.id, event])).values()],
  });
  return query;
}
export const useRetention = () => useApiList<RetentionPolicy>(['privacy', 'retention'], 'privacy.retention');
export const useHolds = () => useApiList<LegalHold>(['privacy', 'holds'], 'privacy.holds');
export const useCreateHold = () => useApiMutation('privacy.createHold', { invalidate: [['privacy']], success: 'Legal hold placed' });
export const useReleaseHold = () => useApiMutation('privacy.releaseHold', { invalidate: [['privacy']], success: 'Legal hold released' });
export const useUpdateRetention = () => useApiMutation('privacy.updateRetention', { invalidate: [['privacy', 'retention']], success: 'Retention period saved' });
export const useCreatePrivacyRequest = () => useApiMutation('privacy.createRequest', { invalidate: [['privacy', 'requests']], success: 'Request logged' });
export const usePrivacyRequests = () => useApiList<PrivacyRequest>(['privacy', 'requests'], 'privacy.requests');
export const useUpdatePrivacyRequest = () => useApiMutation('privacy.updateRequest', { invalidate: [['privacy']], success: 'Request updated' });
