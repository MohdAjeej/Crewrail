import { useMemo } from 'react';
import { request } from '@/lib/api/client';
import { assignmentPayload, type AssignmentBody } from '@/lib/api/payloads';
import { useEmployeeLookup, withName } from '@/features/employees/names';
import { useJobs, useTrains } from '@/features/master-data/api';
import { useApiList, useApiMutation } from '@/lib/api/hooks';
import type { Assignment, ScheduleTemplate, ScheduleValidation } from '@/types/domain';

const KINDS = ['REGULAR', 'TEMPORARY', 'RELIEF', 'DEADHEAD', 'EXTRA'];
const STATUSES = ['PLANNED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

/** The contract's record is { employeeId, jobId, trainId, boardId, kind, startAt, endAt }. Names are looked up by useAssignments. */
export function normalizeAssignment(raw: Partial<Assignment> & Record<string, unknown>): Assignment {
  return {
    ...raw,
    id: String(raw.id ?? ''),
    employeeId: text(raw.employeeId) ?? null,
    employeeName: text(raw.employeeName) ?? null,
    jobId: String(raw.jobId ?? ''),
    jobName: text(raw.jobName) ?? String(raw.jobId ?? ''),
    position: text(raw.position) ?? '',
    kind: (KINDS.includes(String(raw.kind)) ? raw.kind : 'UNKNOWN') as Assignment['kind'],
    status: (STATUSES.includes(String(raw.status)) ? raw.status : 'UNKNOWN') as Assignment['status'],
    start: text(raw.startAt) ?? text(raw.start) ?? '',
    end: text(raw.endAt) ?? text(raw.end) ?? '',
    warnings: Array.isArray(raw.warnings) ? raw.warnings.map(String) : [],
  };
}

const messages = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === 'object' && x ? String((x as { message?: unknown; reason?: unknown }).message ?? (x as { reason?: unknown }).reason ?? JSON.stringify(x)) : String(x)));
/** Only an explicit verdict counts. A reply that does not say "valid" is not a pass. */
export function normalizeValidation(raw: unknown): ScheduleValidation {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  return {
    valid: typeof r.valid === 'boolean' ? r.valid : null,
    conflicts: messages(r.conflicts ?? r.errors ?? r.violations),
    warnings: messages(r.warnings),
    ruleVersion: text(r.ruleVersion),
  };
}
export const passed = (v: ScheduleValidation | null) => v?.valid === true && !v.conflicts.length;

/** Words to show for an assignment; parts the backend left out are skipped. */
export const assignmentLabel = (a: Assignment, ...rest: (string | null | undefined)[]) => [a.trainNumber ?? a.jobName, a.position, ...rest].filter(Boolean).join(' · ');

/** The list takes no filter, so dates, terminal and employee are applied here. `untimed` counts records without usable times. */
export function useAssignments(f: { from: string; to: string; terminalId?: string; employeeId?: string }) {
  const q = useApiList<Assignment>(['schedule', 'list'], 'schedule.list', { map: normalizeAssignment });
  const jobs = useJobs();
  const trains = useTrains();
  const names = useEmployeeLookup(!!q.data?.some((a) => a.employeeId && !a.employeeName));
  const { from, to, terminalId, employeeId } = f;
  const { data, untimed } = useMemo(() => {
    const job = new Map(jobs.data?.map((j) => [j.id, j]));
    const train = new Map(trains.data?.map((t) => [t.id, t]));
    const all = q.data?.map((a): Assignment => {
      const j = job.get(a.jobId ?? '');
      const trainId = a.trainId ?? j?.trainId;
      return withName({ ...a, employeeName: a.employeeName ?? a.employeeId, jobName: a.jobName === a.jobId ? j?.name ?? a.jobName : a.jobName, trainNumber: a.trainNumber ?? (trainId ? train.get(trainId)?.number : undefined), terminalId: a.terminalId ?? (j?.terminalId || undefined) }, names);
    });
    const timed = all?.filter((a) => Number.isFinite(Date.parse(a.start)) && Number.isFinite(Date.parse(a.end)));
    const lo = Date.parse(from), hi = Date.parse(to);
    return {
      untimed: (all?.length ?? 0) - (timed?.length ?? 0),
      // A record whose terminal is unknown stays in, so a filter never hides it silently.
      data: timed?.filter((a) => Date.parse(a.end) > lo && Date.parse(a.start) < hi && (!terminalId || !a.terminalId || a.terminalId === terminalId) && (!employeeId || a.employeeId === employeeId)),
    };
  }, [q.data, jobs.data, trains.data, names, from, to, terminalId, employeeId]);
  return { ...q, data, untimed } as typeof q & { untimed: number };
}
export const useTemplates = () => useApiList<ScheduleTemplate>(['schedule-templates'], 'schedule.templates');
/** `id` is sent only when checking a change to an existing assignment, which the backend's contract does not offer yet. */
export const validateAssignment = (a: AssignmentBody, id?: string) => request<unknown>('schedule.validate', { body: { ...assignmentPayload(a), ...(id ? { id } : {}) } }).then(normalizeValidation);
export const useCreateAssignment = () => useApiMutation<Assignment>('schedule.create', { invalidate: [['schedule'], ['dashboard'], ['me', 'schedule'], ['vacancies'], ['duty-rest']], success: 'Assignment created' });
export const useUpdateAssignment = () => useApiMutation<Assignment>('schedule.update', { invalidate: [['schedule']], success: 'Assignment updated' });
export const useCancelAssignment = () => useApiMutation('schedule.cancel', { invalidate: [['schedule'], ['dashboard'], ['me', 'schedule'], ['vacancies'], ['duty-rest']], success: 'Assignment cancelled' });
export const useReplacementRequest = () => useApiMutation<{ id: string }>('schedule.replacement', { invalidate: [['schedule'], ['vacancies']], success: (v) => `Replacement vacancy ${v.id} created` });
export const useCreateTemplate = () => useApiMutation('schedule.createTemplate', { invalidate: [['schedule-templates']], success: 'Template saved' });
export const useApplyTemplate = () => useApiMutation<{ created: number; conflicts: string[] }>('schedule.applyTemplate', { invalidate: [['schedule']] });
