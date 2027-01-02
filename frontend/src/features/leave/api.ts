import { endpointAvailable } from '@/lib/api/client';
import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useEmployeeLookup, withName } from '@/features/employees/names';
import type { CriterionSetting } from './allocation';
import { numberOrNull, rememberRecord, useApiItem, useApiList, useApiMutation, useCreatedRecords } from '@/lib/api/hooks';
import type { LeaveRequest, VacationAllocation, VacationRun } from '@/types/domain';

export const normalizeLeave = (r: Partial<LeaveRequest> & Record<string, unknown>): LeaveRequest => ({
  id: String(r.id ?? ''),
  employeeId: String(r.employeeId ?? ''),
  employeeName: r.employeeName ?? String(r.employeeId ?? ''),
  type: r.type ?? 'UNKNOWN',
  from: String(r.from ?? ''),
  to: String(r.to ?? ''),
  status: r.status ?? 'UNKNOWN',
  note: r.note,
  submittedAt: r.submittedAt,
  decidedBy: r.decidedBy ?? null,
  decisionNote: r.decisionNote ?? null,
});

/** GET /v1/leave-requests is defined as "pending requests", so a row without a status is pending. */
const normalizePendingLeave = (r: Partial<LeaveRequest> & Record<string, unknown>) => normalizeLeave({ ...r, status: r.status ?? 'PENDING' });
export function usePendingLeave(enabled = true) {
  const q = useApiList<LeaveRequest>(['leave', 'pending'], 'leave.pending', { map: normalizePendingLeave, enabled });
  const names = useEmployeeLookup(!!q.data?.some((l) => l.employeeName === l.employeeId));
  const data = useMemo(() => q.data?.map((l) => withName(l, names)), [q.data, names]);
  return { ...q, data } as typeof q;
}
export function useLeaveHistory(enabled = true) {
  const q = useApiList<LeaveRequest>(['leave', 'history'], 'leave.history', { map: normalizeLeave, enabled });
  const names = useEmployeeLookup(!!q.data?.some((l) => l.employeeName === l.employeeId));
  const data = useMemo(() => q.data?.map((l) => withName(l, names)), [q.data, names]);
  return { ...q, data } as typeof q;
}
export const useLeaveCalendar = (f: { from: string; to: string; terminalId?: string }, enabled = true) => useApiList<LeaveRequest>(['leave', 'calendar', f], 'leave.calendar', { query: f, map: normalizeLeave, enabled });
export const useAvailabilitySummary = (f: { from: string; to: string; terminalId?: string }) =>
  useApiList<{ date: string; available: number; onLeave: number; bookedOff: number; limit: number }>(['leave', 'availability', f], 'leave.availability', { query: f });
export function useDecideLeave() {
  const qc = useQueryClient();
  return useApiMutation<LeaveRequest>('leave.decide', {
    invalidate: [['leave'], ['approvals'], ['dashboard']],
    success: 'Leave decision recorded',
    onSuccess: (r, v) => {
      // The request as listed wins: the reply may carry the approver and the time of the decision in its place.
      // Kept for the session too, so the decision shows even before the history has it.
      const id = String(v.params?.id ?? '');
      const pending = qc.getQueryData<LeaveRequest[]>(['leave', 'pending'])?.find((l) => l.id === id);
      const { approved, note } = (v.body ?? {}) as { approved?: boolean; note?: string };
      rememberRecord(qc, 'leave-decision', { ...(r && typeof r === 'object' ? r : {}), ...pending, id, status: r?.status && r.status !== 'PENDING' ? r.status : approved ? 'APPROVED' : 'DENIED', decisionNote: r?.decisionNote ?? note ?? null });
    },
  });
}
/** Requests decided in this session. */
export function useSessionDecisions() {
  const rows = useCreatedRecords<LeaveRequest>('leave-decision', normalizeLeave);
  const names = useEmployeeLookup(rows.some((l) => l.employeeName === l.employeeId));
  return rows.map((l) => withName(l, names));
}
export const LEAVE_HISTORY_AVAILABLE = endpointAvailable('leave.history');

export interface VacationSettings {
  entitlements: { yearsService: number; weeks: number }[];
  periods: { name: string; start: string; end: string; maxConcurrent: number }[];
  autoAllocate: boolean;
  preferenceDeadline?: string;
  /** False stops all automatic allocation runs. Absent when the backend does not say. */
  allocationEnabled?: boolean;
  criteria?: CriterionSetting[];
}
export const normalizeRun = (r: Partial<VacationRun> & Record<string, unknown>): VacationRun => ({
  id: String(r.id ?? ''),
  craft: String(r.craft ?? ''),
  terminalId: String(r.terminalId ?? ''),
  year: numberOrNull(r.year),
  status: r.status ?? 'UNKNOWN',
  createdAt: r.createdAt,
  allocations: (Array.isArray(r.allocations) ? r.allocations : []).map((a: Partial<VacationAllocation>) => ({
    employeeId: String(a.employeeId ?? ''),
    employeeName: a.employeeName ?? String(a.employeeId ?? ''),
    seniorityRank: numberOrNull(a.seniorityRank),
    weeks: Array.isArray(a.weeks) ? a.weeks : [],
    preferenceHonouredPct: numberOrNull(a.preferenceHonouredPct),
    note: a.note,
  })),
  conflicts: Array.isArray(r.conflicts) ? r.conflicts : [],
});
/** False when the backend cannot list runs; the page then works from runs created in this session or a typed ID. */
export const RUN_LIST_AVAILABLE = endpointAvailable('vacation.runs');
export const useSessionRuns = () => useCreatedRecords('vacation-run', normalizeRun);
export const useVacationRuns = () => useApiList<VacationRun>(['vacation', 'runs'], 'vacation.runs', { map: normalizeRun });
export const useVacationSettings = () => useApiItem<VacationSettings>(['vacation', 'settings'], 'vacation.settings');
export const useVacationPreferences = () =>
  useApiList<{ employeeId: string; employeeName: string; seniorityRank: number; craft: string; submitted: boolean; choices: { choice: number; start: string }[] }>(['vacation', 'preferences'], 'vacation.preferences');
export const useSaveVacationSettings = () => useApiMutation('vacation.updateSettings', { invalidate: [['vacation', 'settings']], success: 'Vacation settings saved' });
export const usePreviewRun = () => useApiMutation<VacationRun>('vacation.previewRun', { invalidate: [['vacation', 'runs']], remember: 'vacation-run', success: 'Allocation preview generated' });
export const usePublishRun = () => useApiMutation<VacationRun>('vacation.publishRun', { invalidate: [['vacation', 'runs'], ['dashboard']], remember: 'vacation-run', rememberAs: (r) => (r?.allocations ? r : { id: r?.id, status: r?.status }), success: 'Vacation allocation published' });
export const useReverseRun = () => useApiMutation('vacation.reverse', { invalidate: [['vacation', 'runs']], success: 'Preview reversed' });
export const useManualAllocate = () => useApiMutation('vacation.allocate', { invalidate: [['vacation', 'runs']], success: 'Manual allocation saved' });
