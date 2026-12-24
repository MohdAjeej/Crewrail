import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { LeaveRequest, VacationRun } from '@/types/domain';

export const normalizeLeave = (r: Partial<LeaveRequest> & Record<string, unknown>): LeaveRequest => ({
  id: String(r.id ?? ''),
  employeeId: String(r.employeeId ?? ''),
  employeeName: r.employeeName ?? String(r.employeeId ?? ''),
  type: r.type ?? 'PERSONAL',
  from: String(r.from ?? ''),
  to: String(r.to ?? ''),
  status: r.status ?? 'PENDING',
  note: r.note,
  submittedAt: r.submittedAt,
  decidedBy: r.decidedBy ?? null,
  decisionNote: r.decisionNote ?? null,
});

export const usePendingLeave = () => useApiList<LeaveRequest>(['leave', 'pending'], 'leave.pending', { map: normalizeLeave });
export const useLeaveHistory = () => useApiList<LeaveRequest>(['leave', 'history'], 'leave.history', { map: normalizeLeave });
export const useLeaveCalendar = (f: { from: string; to: string; terminalId?: string }) => useApiList<LeaveRequest>(['leave', 'calendar', f], 'leave.calendar', { query: f, map: normalizeLeave });
export const useAvailabilitySummary = (f: { from: string; to: string; terminalId?: string }) =>
  useApiList<{ date: string; available: number; onLeave: number; bookedOff: number; limit: number }>(['leave', 'availability', f], 'leave.availability', { query: f });
export const useDecideLeave = () => useApiMutation<LeaveRequest>('leave.decide', { invalidate: [['leave'], ['approvals']], success: (l) => `Leave request ${l.status === 'APPROVED' ? 'approved' : 'decided'}` });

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
  year: Number(r.year ?? 0),
  status: r.status ?? 'PREVIEW',
  createdAt: r.createdAt,
  allocations: Array.isArray(r.allocations) ? r.allocations : [],
  conflicts: Array.isArray(r.conflicts) ? r.conflicts : [],
});
export const useVacationRuns = () => useApiList<VacationRun>(['vacation', 'runs'], 'vacation.runs', { map: normalizeRun });
export const useVacationSettings = () => useApiItem<VacationSettings>(['vacation', 'settings'], 'vacation.settings');
export const useVacationPreferences = () =>
  useApiList<{ employeeId: string; employeeName: string; seniorityRank: number; craft: string; submitted: boolean; choices: { choice: number; start: string }[] }>(['vacation', 'preferences'], 'vacation.preferences');
export const useSaveVacationSettings = () => useApiMutation('vacation.updateSettings', { invalidate: [['vacation', 'settings']], success: 'Vacation settings saved' });
export const usePreviewRun = () => useApiMutation<VacationRun>('vacation.previewRun', { invalidate: [['vacation', 'runs']], success: 'Allocation preview generated' });
export const usePublishRun = () => useApiMutation('vacation.publishRun', { invalidate: [['vacation', 'runs']], success: 'Vacation allocation published' });
export const useReverseRun = () => useApiMutation('vacation.reverse', { invalidate: [['vacation', 'runs']], success: 'Preview reversed' });
export const useManualAllocate = () => useApiMutation('vacation.allocate', { invalidate: [['vacation', 'runs']], success: 'Manual allocation saved' });
