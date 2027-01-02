import { useMemo } from 'react';
import { useEmployeeLookup, withName } from '@/features/employees/names';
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
    assignedEmployeeId: raw.assignedEmployeeId ?? null,
    attemptsProvided: Array.isArray(raw.attempts),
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
/** GET /v1/calls/overrides is defined as "pending requests", so a row without a status is pending. */
export function normalizeOverride(raw: Partial<OverrideRequest> & Record<string, unknown>): OverrideRequest {
  return {
    id: String(raw.overrideId ?? raw.id ?? ''),
    callId: String(raw.callId ?? ''),
    employeeId: String(raw.employeeId ?? ''),
    employeeName: raw.employeeName ?? String(raw.employeeId ?? ''),
    reasonCode: String(raw.reasonCode ?? 'Not provided'),
    note: String(raw.note ?? ''),
    status: raw.status ?? 'PENDING',
    requestedBy: String(raw.requestedBy ?? ''),
    requestedAt: String(raw.requestedAt ?? raw.createdAt ?? ''),
    hardStop: raw.hardStop,
  };
}
/** The list takes no filter, so the status is applied here. */
export function useOverrides(status?: string) {
  const q = useApiList<OverrideRequest>(['calls', 'overrides'], 'calls.overrides', { map: normalizeOverride, refetchInterval: 30_000 });
  const names = useEmployeeLookup(!!q.data?.some((o) => o.employeeName === o.employeeId));
  const data = useMemo(() => q.data?.filter((o) => !status || o.status === status).map((o) => withName(o, names)), [q.data, names, status]);
  return { ...q, data } as typeof q;
}
/** Calls started in this session: the backend cannot list calls, so this is how a page finds the current one. */
export const useSessionCalls = () => useCreatedRecords('call', normalizeCall);
const inv = [['calls'], ['vacancies'], ['approvals'], ['dashboard'], ['boards'], ['schedule'], ['me', 'schedule']];
export const useStartCall = () => useApiMutation<Call>('calls.start', { invalidate: inv, remember: 'call', success: 'Crew call started' });
export const useRecordOutcome = () => useApiMutation<Call>('calls.recordOutcome', { invalidate: inv, success: 'Outcome recorded' });
/** Some versions answer with the call instead of the request; its ID must not be passed off as the override ID. */
export const overrideMessage = (o: unknown) => {
  const r = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>;
  const isCall = 'mode' in r || 'vacancyId' in r;
  const id = r.overrideId ?? (isCall ? undefined : r.id);
  return id ? `Override requested. Give this ID to your supervisor: ${String(id)}` : 'Override requested. The backend returned no override ID; tell your supervisor which call and employee it concerns.';
};
export const useRequestOverride = () => useApiMutation<OverrideRequest>('calls.requestOverride', { invalidate: inv, success: overrideMessage });
export const useApproveOverride = () => useApiMutation('calls.approveOverride', { invalidate: inv, success: 'Override approved' });
export const useCancelCall = () => useApiMutation('calls.cancel', { invalidate: inv, success: 'Call cancelled' });
export const useAdvanceCall = () => useApiMutation('calls.advance', { invalidate: inv, success: 'Next candidate will be contacted' });
