import { numberOrNull, useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { DutyProjection, DutyRestStatus } from '@/types/domain';

/** Compliance is calculated by the backend only. Missing values stay unknown; they are never read as rested or zero. */
export function normalizeDutyRest(raw: Partial<DutyRestStatus> & Record<string, unknown>): DutyRestStatus {
  return {
    employeeId: String(raw.employeeId ?? ''),
    employeeName: raw.employeeName,
    state: raw.state ?? 'UNKNOWN',
    windows: Array.isArray(raw.windows) ? raw.windows.filter((w) =>
      w != null && ['24H', '7D', '28D'].includes(w.window) &&
      Number.isFinite(w.usedMinutes) && w.usedMinutes >= 0 &&
      Number.isFinite(w.limitMinutes) && w.limitMinutes > 0 &&
      raw.windows?.filter((item) => item?.window === w.window).length === 1
    ) : [],
    currentDutyMinutes: numberOrNull(raw.currentDutyMinutes),
    completedRestMinutes: numberOrNull(raw.completedRestMinutes),
    requiredRestMinutes: numberOrNull(raw.requiredRestMinutes),
    remainingDutyMinutes: numberOrNull(raw.remainingDutyMinutes),
    timeToLimitMinutes: numberOrNull(raw.timeToLimitMinutes),
    projectedAvailableAt: raw.projectedAvailableAt ?? null,
    ruleVersion: String(raw.ruleVersion ?? 'not provided'),
    explanation: String(raw.explanation ?? ''),
    evaluatedAt: raw.evaluatedAt ?? null,
    timeline: raw.timeline,
  };
}

export function normalizeProjection(raw: Partial<DutyProjection> & Record<string, unknown>): DutyProjection {
  return {
    start: String(raw.start ?? ''),
    minutes: Number(raw.minutes ?? 0),
    allowed: typeof raw.allowed === 'boolean' ? raw.allowed : null,
    projectedState: raw.projectedState ?? 'UNKNOWN',
    projectedEnd: String(raw.projectedEnd ?? ''),
    violations: Array.isArray(raw.violations) ? raw.violations : [],
    ruleVersion: String(raw.ruleVersion ?? 'not provided'),
    explanation: String(raw.explanation ?? ''),
  };
}

export const useDutyOverview = (f: { terminalId?: string; state?: string } = {}, refetchInterval?: number | false) =>
  useApiList<DutyRestStatus>(['duty-rest', 'overview', f], 'dutyRest.overview', { query: f, map: normalizeDutyRest, refetchInterval });
export const useDutyStatus = (id?: string) => useApiItem<DutyRestStatus>(['duty-rest', id], 'dutyRest.status', { params: { id: id ?? '' }, map: normalizeDutyRest, enabled: !!id, refetchInterval: 60_000 });
export const useDutyProjection = (id: string, start: string, minutes: number, enabled: boolean) =>
  useApiItem<DutyProjection>(['duty-rest', id, 'projection', start, minutes], 'dutyRest.projection', { params: { id }, query: { start, minutes }, map: normalizeProjection, enabled });
export const useRecordTime = () => useApiMutation('dutyRest.recordTime', { invalidate: [['duty-rest'], ['boards'], ['vacancies'], ['dashboard']], success: 'Time record submitted' });
