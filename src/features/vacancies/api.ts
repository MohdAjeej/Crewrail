import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { AuditEvent, EligibleCandidate, Vacancy } from '@/types/domain';

export function normalizeVacancy(raw: Partial<Vacancy> & Record<string, unknown>): Vacancy {
  return {
    id: String(raw.id ?? ''),
    jobId: String(raw.jobId ?? ''),
    boardId: String(raw.boardId ?? ''),
    startAt: String(raw.startAt ?? ''),
    expectedMinutes: Number(raw.expectedMinutes ?? 0),
    requiredQualifications: Array.isArray(raw.requiredQualifications) ? raw.requiredQualifications : [],
    jobName: raw.jobName,
    trainNumber: raw.trainNumber,
    boardName: raw.boardName,
    terminalId: raw.terminalId,
    terminalName: raw.terminalName,
    position: raw.position,
    status: raw.status ?? 'OPEN',
    priority: raw.priority ?? 'NORMAL',
    reason: raw.reason,
    createdAt: raw.createdAt,
    filledBy: raw.filledBy ?? null,
    activeCallId: raw.activeCallId ?? null,
    escalationLevel: raw.escalationLevel ?? 0,
  };
}

/** Eligibility is decided by the backend; this adapter only tolerates field-name variations. */
export function normalizeCandidate(raw: Partial<EligibleCandidate> & Record<string, unknown>, i: number): EligibleCandidate {
  const reasons = (raw.exclusionReasons ?? raw.reasons ?? []) as string[];
  return {
    employeeId: String(raw.employeeId ?? raw.id ?? ''),
    name: String(raw.name ?? raw.employeeName ?? raw.employeeId ?? ''),
    number: raw.number,
    rank: Number(raw.rank ?? i + 1),
    eligible: raw.eligible ?? reasons.length === 0,
    recommended: Boolean(raw.recommended ?? false),
    availability: raw.availability ?? 'AVAILABLE',
    restStatus: raw.restStatus ?? 'RESTED',
    qualificationStatus: raw.qualificationStatus ?? 'VALID',
    seniorityRank: Number(raw.seniorityRank ?? 0),
    boardPosition: raw.boardPosition,
    availableAt: raw.availableAt ?? null,
    exclusionReasons: reasons,
    explanation: raw.explanation,
  };
}

export const useOpenVacancies = (refetchInterval?: number | false, enabled = true) => useApiList<Vacancy>(['vacancies', 'open'], 'vacancies.listOpen', { map: normalizeVacancy, refetchInterval, enabled });
export const useAllVacancies = () => useApiList<Vacancy>(['vacancies', 'all'], 'vacancies.all', { map: normalizeVacancy });
export const useVacancy = (id?: string) => useApiItem<Vacancy>(['vacancies', 'detail', id], 'vacancies.get', { params: { id: id ?? '' }, map: normalizeVacancy, enabled: !!id });
export const useEligibleCrew = (id?: string | null) => useApiList<EligibleCandidate>(['vacancies', 'eligible', id], 'vacancies.eligibleCrew', { params: { id: id ?? '' }, map: normalizeCandidate, enabled: !!id });
export const useVacancyHistory = (id: string) => useApiList<AuditEvent>(['vacancies', 'history', id], 'vacancies.history', { params: { id } });
export const useCreateVacancy = () => useApiMutation<Vacancy>('vacancies.create', { invalidate: [['vacancies']], success: (v) => `Vacancy ${v.id ?? ''} created` });
export const useCancelVacancy = () => useApiMutation('vacancies.cancel', { invalidate: [['vacancies']], success: 'Vacancy cancelled' });
export const useEscalateVacancy = () => useApiMutation('vacancies.escalate', { invalidate: [['vacancies']], success: 'Vacancy escalated' });
