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
  const reasons = Array.isArray(given) ? (given as string[]) : [];
  return {
    employeeId: String(raw.employeeId ?? raw.id ?? ''),
    name: String(raw.name ?? raw.employeeName ?? raw.employeeId ?? ''),
    number: raw.number,
    rank: Number(raw.rank ?? i + 1),
    eligible: typeof raw.eligible === 'boolean' ? raw.eligible : null,
    recommended: raw.recommended === true,
    availability: raw.availability ?? 'UNKNOWN',
    restStatus: raw.restStatus ?? 'UNKNOWN',
    qualificationStatus: raw.qualificationStatus ?? 'UNKNOWN',
    seniorityRank: numberOrNull(raw.seniorityRank),
    boardPosition: raw.boardPosition,
    availableAt: raw.availableAt ?? null,
    exclusionReasons: reasons,
    explanation: raw.explanation,
  };
}

/** GET /v1/vacancies is defined as "open vacancies", so a row without a status is open. */
const normalizeOpenVacancy = (raw: Partial<Vacancy> & Record<string, unknown>) => normalizeVacancy({ ...raw, status: raw.status ?? 'OPEN' });

/** The backend lists open vacancies only; there is no API for filled or cancelled ones. */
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
      throw new ApiError('This vacancy is not in the open list. It may have been filled or cancelled, and the backend has no API for reading a closed vacancy.', { kind: 'not_found', endpoint: 'vacancies.listOpen' });
    },
  });
export const useEligibleCrew = (id?: string | null) => useApiList<EligibleCandidate>(['vacancies', 'eligible', id], 'vacancies.eligibleCrew', { params: { id: id ?? '' }, map: normalizeCandidate, enabled: !!id });
export const useVacancyHistory = (id: string) => useApiList<AuditEvent>(['vacancies', 'history', id], 'vacancies.history', { params: { id } });
export const useCreateVacancy = () => useApiMutation<Vacancy>('vacancies.create', { invalidate: [['vacancies'], ['dashboard']], remember: 'vacancy', success: (v) => `Vacancy ${v.id ?? ''} created` });
export const useCancelVacancy = () => useApiMutation('vacancies.cancel', { invalidate: [['vacancies']], success: 'Vacancy cancelled' });
export const useEscalateVacancy = () => useApiMutation('vacancies.escalate', { invalidate: [['vacancies']], success: 'Vacancy escalated' });
