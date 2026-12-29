import { useApiItem, useApiList, useApiMutation, useCreatedRecords } from '@/lib/api/hooks';
import type { Call, CallAttempt, OverrideRequest } from '@/types/domain';

export function normalizeCall(raw: Partial<Call> & Record<string, unknown>): Call {
  return {
    id: String(raw.id ?? ''),
    vacancyId: String(raw.vacancyId ?? ''),
    mode: raw.mode ?? 'UNKNOWN',
    status: raw.status ?? 'UNKNOWN',
    startedAt: String(raw.startedAt ?? raw.createdAt ?? ''),
    startedBy: raw.startedBy,
    vacancyLabel: raw.vacancyLabel,
    escalated: raw.escalated,
    attempts: ((Array.isArray(raw.attempts) ? raw.attempts : []) as Partial<CallAttempt>[]).map((a, i) => ({
      id: String(a.id ?? i),
      sequence: a.sequence ?? i + 1,
      employeeId: String(a.employeeId ?? ''),
      employeeName: a.employeeName ?? String(a.employeeId ?? ''),
      channel: a.channel ?? 'UNKNOWN',
      startedAt: a.startedAt ?? '',
      deliveryStatus: a.deliveryStatus ?? 'UNKNOWN',
      outcome: a.outcome ?? null,
      respondedAt: a.respondedAt ?? null,
      note: a.note,
      recordedBy: a.recordedBy,
    })),
  };
}

export const useCalls = (refetchInterval?: number | false, enabled = true) => useApiList<Call>(['calls', 'list'], 'calls.list', { map: normalizeCall, refetchInterval, enabled });
export const useCall = (id?: string | null, refetchInterval?: number | false) => useApiItem<Call>(['calls', 'detail', id], 'calls.get', { params: { id: id ?? '' }, map: normalizeCall, enabled: !!id, refetchInterval });
export const useOverrides = (status?: string) => useApiList<OverrideRequest>(['calls', 'overrides', status ?? ''], 'calls.overrides', { query: { status } });
/** Calls started in this session: the backend cannot list calls, so this is how a page finds the current one. */
export const useSessionCalls = () => useCreatedRecords('call', normalizeCall);
const inv = [['calls'], ['vacancies'], ['approvals'], ['dashboard']];
export const useStartCall = () => useApiMutation<Call>('calls.start', { invalidate: inv, remember: 'call', success: 'Crew call started' });
export const useRecordOutcome = () => useApiMutation<Call>('calls.recordOutcome', { invalidate: inv, success: 'Outcome recorded' });
export const useRequestOverride = () => useApiMutation<OverrideRequest>('calls.requestOverride', { invalidate: inv, success: (o) => `Override requested. Give this ID to your supervisor: ${o?.id ?? 'not returned by the backend'}` });
export const useApproveOverride = () => useApiMutation('calls.approveOverride', { invalidate: inv, success: 'Override approved' });
export const useCancelCall = () => useApiMutation('calls.cancel', { invalidate: inv, success: 'Call cancelled' });
export const useAdvanceCall = () => useApiMutation('calls.advance', { invalidate: inv, success: 'Next candidate will be contacted' });
