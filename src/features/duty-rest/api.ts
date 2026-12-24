import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { DutyProjection, DutyRestStatus } from '@/types/domain';

export function normalizeDutyRest(raw: Partial<DutyRestStatus> & Record<string, unknown>): DutyRestStatus {
  return {
    employeeId: String(raw.employeeId ?? ''),
    employeeName: raw.employeeName,
    state: raw.state ?? 'RESTED',
    windows: Array.isArray(raw.windows) ? raw.windows : [],
    currentDutyMinutes: Number(raw.currentDutyMinutes ?? 0),
    completedRestMinutes: Number(raw.completedRestMinutes ?? 0),
    requiredRestMinutes: Number(raw.requiredRestMinutes ?? 0),
    remainingDutyMinutes: Number(raw.remainingDutyMinutes ?? 0),
    timeToLimitMinutes: raw.timeToLimitMinutes ?? null,
    projectedAvailableAt: raw.projectedAvailableAt ?? null,
    ruleVersion: String(raw.ruleVersion ?? 'not provided'),
    explanation: String(raw.explanation ?? ''),
    evaluatedAt: String(raw.evaluatedAt ?? new Date().toISOString()),
    timeline: raw.timeline,
  };
}

export const useDutyOverview = (f: { terminalId?: string; state?: string } = {}, refetchInterval?: number | false) =>
  useApiList<DutyRestStatus>(['duty-rest', 'overview', f], 'dutyRest.overview', { query: f, map: normalizeDutyRest, refetchInterval });
export const useDutyStatus = (id?: string) => useApiItem<DutyRestStatus>(['duty-rest', id], 'dutyRest.status', { params: { id: id ?? '' }, map: normalizeDutyRest, enabled: !!id, refetchInterval: 60_000 });
export const useDutyProjection = (id: string, start: string, minutes: number, enabled: boolean) =>
  useApiItem<DutyProjection>(['duty-rest', id, 'projection', start, minutes], 'dutyRest.projection', { params: { id }, query: { start, minutes }, enabled });
export const useRecordTime = () => useApiMutation('dutyRest.recordTime', { invalidate: [['duty-rest']], success: 'Time record submitted' });
