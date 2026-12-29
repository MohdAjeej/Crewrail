import { endpointAvailable } from '@/lib/api/client';
import { numberOrNull, useApiItem, useApiList, useApiMutation, useCreatedRecords } from '@/lib/api/hooks';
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
export const usePendingLeave = () => useApiList<LeaveRequest>(['leave', 'pending'], 'leave.pending', { map: normalizePendingLeave });
export const useLeaveHistory = () => useApiList<LeaveRequest>(['leave', 'history'], 'leave.history', { map: normalizeLeave });
export const useLeaveCalendar = (f: { from: string; to: string; terminalId?: string }) => useApiList<LeaveRequest>(['leave', 'calendar', f], 'leave.calendar', { query: f, map: normalizeLeave });
export const useAvailabilitySummary = (f: { from: string; to: string; terminalId?: string }) =>
  useApiList<{ date: string; available: number; onLeave: number; bookedOff: number; limit: number }>(['leave', 'availability', f], 'leave.availability', { query: f });
export const useDecideLeave = () => useApiMutation<LeaveRequest>('leave.decide', { invalidate: [['leave'], ['approvals'], ['dashboard']], success: 'Leave decision recorded' });

export interface VacationSettings {
  entitlements: { yearsService: number; weeks: number }[];
  periods: { name: string; start: string; end: string; maxConcurrent: number }[];
  autoAllocate: boolean;
  preferenceDeadline?: string;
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
export const usePublishRun = () => useApiMutation<VacationRun>('vacation.publishRun', { invalidate: [['vacation', 'runs'], ['dashboard']], remember: 'vacation-run', success: 'Vacation allocation published' });
export const useReverseRun = () => useApiMutation('vacation.reverse', { invalidate: [['vacation', 'runs']], success: 'Preview reversed' });
export const useManualAllocate = () => useApiMutation('vacation.allocate', { invalidate: [['vacation', 'runs']], success: 'Manual allocation saved' });
