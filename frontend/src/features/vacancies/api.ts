import { useMemo } from 'react';
import { useEmployeeLookup } from '@/features/employees/names';
import { endpointAvailable } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { numberOrNull, useApiList, useApiMutation, useRecord } from '@/lib/api/hooks';
import type { AuditEvent, EligibleCandidate, Vacancy } from '@/types/domain';

export function normalizeVacancy(raw: Partial<Vacancy> & Record<string, unknown>): Vacancy {
  return {
    id: String(raw.id ?? ''),
    jobId: String(raw.jobId ?? ''),
    boardId: String(raw.boardId ?? ''),
    startAt: String(raw.startAt ?? ''),
    expectedMinutes: numberOrNull(raw.expectedMinutes),
    requiredQualifications: Array.isArray(raw.requiredQualifications) ? raw.requiredQualifications : [],
    jobName: raw.jobName,
    trainNumber: raw.trainNumber,
    boardName: raw.boardName,
    terminalId: raw.terminalId,
    terminalName: raw.terminalName,
    position: raw.position,
    status: raw.status ?? 'UNKNOWN',
    priority: raw.priority ?? 'UNKNOWN',
    reason: raw.reason,
    createdAt: raw.createdAt,
    filledBy: raw.filledBy ?? null,
    activeCallId: raw.activeCallId ?? null,
    escalationLevel: raw.escalationLevel ?? 0,
  };
}

/** Eligibility is decided by the backend. If it does not state it, it stays unknown here. */
export function normalizeCandidate(raw: Partial<EligibleCandidate> & Record<string, unknown>, i: number): EligibleCandidate {
  const given = raw.exclusionReasons ?? raw.reasons;
  const said = typeof raw.reason === 'string' && raw.reason.trim() ? raw.reason : undefined;
  const reasons = Array.isArray(given) ? (given as string[]) : said && raw.eligible !== true ? [said] : [];
  return {
    employeeId: String(raw.employeeId ?? raw.id ?? ''),
    name: String(raw.name ?? raw.employeeName ?? raw.employeeId ?? ''),
    number: raw.number,
    rank: Number(raw.rank ?? raw.position ?? i + 1),
    eligible: typeof raw.eligible === 'boolean' ? raw.eligible : null,
    recommended: raw.recommended === true,
    availability: raw.availability ?? 'UNKNOWN',
    restStatus: raw.restStatus ?? 'UNKNOWN',
    qualificationStatus: raw.qualificationStatus ?? 'UNKNOWN',
    seniorityRank: numberOrNull(raw.seniorityRank),
    boardPosition: raw.boardPosition,
    availableAt: raw.availableAt ?? null,
    exclusionReasons: reasons,
    explanation: raw.explanation ?? (raw.eligible === true ? said : undefined),
  };
}

/** GET /v1/vacancies is defined as "open vacancies", so a row without a status is open. */
const normalizeOpenVacancy = (raw: Partial<Vacancy> & Record<string, unknown>) => normalizeVacancy({ ...raw, status: raw.status ?? 'OPEN' });

export const ALL_VACANCIES_AVAILABLE = endpointAvailable('vacancies.all');
export const useOpenVacancies = (refetchInterval?: number | false, enabled = true) => useApiList<Vacancy>(['vacancies', 'open'], 'vacancies.listOpen', { map: normalizeOpenVacancy, refetchInterval, enabled });
export const useAllVacancies = () =>
  useApiList<Vacancy>(['vacancies', ALL_VACANCIES_AVAILABLE ? 'all' : 'open'], ALL_VACANCIES_AVAILABLE ? 'vacancies.all' : 'vacancies.listOpen', { map: ALL_VACANCIES_AVAILABLE ? normalizeVacancy : normalizeOpenVacancy });
export const useVacancy = (id?: string) =>
  useRecord<Vacancy>(['vacancies', 'detail', id], 'vacancies.get', id, {
    kind: 'vacancy',
    map: normalizeVacancy,
    list: { id: 'vacancies.listOpen', map: normalizeOpenVacancy },
    missing: () => {
      throw new ApiError('This vacancy is not in the open list. It may have been filled or cancelled.', { kind: 'not_found', endpoint: 'vacancies.listOpen' });
    },
  });
/** Order, eligibility and reasons are the backend's. Seniority is filled in from the employee record when the candidate has none. */
export function useEligibleCrew(id?: string | null) {
  const q = useApiList<EligibleCandidate>(['vacancies', 'eligible', id], 'vacancies.eligibleCrew', { params: { id: id ?? '' }, map: normalizeCandidate, enabled: !!id });
  const names = useEmployeeLookup(!!q.data?.some((c) => c.seniorityRank == null));
  const data = useMemo(() => q.data?.map((c) => (c.seniorityRank == null ? { ...c, seniorityRank: names.get(c.employeeId)?.seniorityRank ?? null } : c)), [q.data, names]);
  return { ...q, data } as typeof q;
}
export const useVacancyHistory = (id: string) => useApiList<AuditEvent>(['vacancies', 'history', id], 'vacancies.history', { params: { id } });
export const useCreateVacancy = () => useApiMutation<Vacancy>('vacancies.create', { invalidate: [['vacancies'], ['dashboard']], remember: 'vacancy', success: (v) => `Vacancy ${v.id ?? ''} created` });
export const useCancelVacancy = () => useApiMutation('vacancies.cancel', { invalidate: [['vacancies'], ['calls'], ['dashboard']], success: 'Vacancy cancelled' });
export const useEscalateVacancy = () => useApiMutation('vacancies.escalate', { invalidate: [['vacancies'], ['dashboard']], success: 'Vacancy escalated' });
