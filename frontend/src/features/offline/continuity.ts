import { dutyOverviewQuery } from '@/features/duty-rest/api';
import { normalizeEmployee } from '@/features/employees/api';
import { normalizeLeave } from '@/features/leave/api';
import { normalizeRule } from '@/features/rules/api';
import { conditionText } from '@/features/rules/utils';
import { normalizeVacancy } from '@/features/vacancies/api';
import { asArray, request } from '@/lib/api/client';
import type { EndpointId } from '@/lib/api/endpoints';
import type { Permission } from '@/lib/auth/permissions';
import { queryClient } from '@/lib/api/query';
import { format } from 'date-fns';
import type { DutyRestStatus, Employee, LeaveRequest, Rule, Terminal, Vacancy } from '@/types/domain';

export type Cell = string | number | null;
export interface DataSet { key: string; label: string; permissions: Permission[]; columns: { key: string; label: string }[]; load: () => Promise<Record<string, Cell>[]> }

const list = async <T,>(id: EndpointId, map: (raw: never) => T, query?: Record<string, string>) => asArray<never>(await request<unknown>(id, { query })).map(map);
const c = (key: string, label: string) => ({ key, label });

export const employeeRow = (e: Employee) => ({ id: e.id, number: e.number, name: e.name, craft: e.craft, seniorityDate: e.seniorityDate, seniorityRank: e.seniorityRank ?? null, qualifications: e.qualifications.join('; '), status: e.status });
export const vacancyRow = (v: Vacancy) => ({ id: v.id, job: v.trainNumber ?? v.jobName ?? v.jobId, board: v.boardName ?? v.boardId, startAt: v.startAt, expectedMinutes: v.expectedMinutes, requiredQualifications: v.requiredQualifications.join('; '), status: v.status });
export const dutyRow = (d: DutyRestStatus) => ({ employeeId: d.employeeId, employee: d.employeeName ?? '', state: d.loadError ? 'NOT CHECKED' : d.state, remainingDutyMinutes: d.remainingDutyMinutes ?? null, requiredRestMinutes: d.requiredRestMinutes ?? null, availableAt: d.projectedAvailableAt ?? null, windows: d.windows.map((w) => `${w.window}: ${w.usedMinutes}/${w.limitMinutes} min`).join('; '), evaluatedAt: d.evaluatedAt });

/** What can be exported today. Contact details are left out on purpose. */
export const DATA_SETS: DataSet[] = [
  { key: 'employees', label: 'Employees and qualifications', permissions: ['employees:read'], columns: [c('id', 'ID'), c('number', 'Number'), c('name', 'Name'), c('craft', 'Classification'), c('seniorityDate', 'Seniority date'), c('seniorityRank', 'Seniority rank'), c('qualifications', 'Qualifications'), c('status', 'Status')], load: () => list('employees.list', (r) => employeeRow(normalizeEmployee(r))) },
  { key: 'open-vacancies', label: 'Open vacancies', permissions: ['vacancies:read'], columns: [c('id', 'Vacancy'), c('job', 'Job / train'), c('board', 'Board'), c('startAt', 'Start (UTC)'), c('expectedMinutes', 'Expected minutes'), c('requiredQualifications', 'Required qualifications'), c('status', 'Status')], load: () => list('vacancies.listOpen', (r) => vacancyRow(normalizeVacancy({ ...(r as object), status: (r as Partial<Vacancy>).status ?? 'OPEN' }))) },
  { key: 'duty-rest', label: 'Duty and rest status', permissions: ['dutyrest:read', 'employees:read'], columns: [c('employeeId', 'Employee ID'), c('employee', 'Employee'), c('state', 'State'), c('remainingDutyMinutes', 'Duty left (min)'), c('requiredRestMinutes', 'Rest required (min)'), c('availableAt', 'Available at (UTC)'), c('windows', 'Used / limit'), c('evaluatedAt', 'Evaluated (UTC)')], load: async () => (await queryClient.fetchQuery({ ...dutyOverviewQuery, staleTime: 0 })).map(dutyRow) },
  { key: 'terminals', label: 'Terminals', permissions: ['masterdata:read'], columns: [c('id', 'ID'), c('code', 'Code'), c('name', 'Name'), c('timezone', 'Time zone')], load: () => list('terminals.list', (r: Partial<Terminal> & Record<string, unknown>) => ({ id: String(r.id ?? ''), code: String(r.code ?? ''), name: String(r.name ?? ''), timezone: String(r.timezone ?? r.timeZone ?? '') })) },
  { key: 'rules-in-force', label: 'Rules in force today', permissions: ['rules:read'], columns: [c('id', 'ID'), c('type', 'Type'), c('scope', 'Scope'), c('condition', 'Condition'), c('outcome', 'Outcome'), c('effectiveFrom', 'From'), c('effectiveTo', 'To')], load: () => list('rules.active', (raw) => { const r: Rule = normalizeRule(raw); return { id: r.id, type: r.type, scope: r.scope, condition: conditionText(r), outcome: r.outcome, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo ?? null }; }, { date: format(new Date(), 'yyyy-MM-dd') }) },
  { key: 'pending-leave', label: 'Pending leave requests', permissions: ['leave:read'], columns: [c('id', 'ID'), c('employee', 'Employee'), c('type', 'Type'), c('from', 'From (UTC)'), c('to', 'To (UTC)'), c('status', 'Status')], load: () => list('leave.pending', (raw) => { const l: LeaveRequest = normalizeLeave(raw); return { id: l.id, employee: l.employeeName ?? l.employeeId, type: l.type, from: l.from, to: l.to, status: l.status === 'UNKNOWN' ? 'PENDING' : l.status }; }) },
];

export interface Loaded { set: DataSet; rows: Record<string, Cell>[]; error?: string }
/** Loads every chosen set. A set that fails is reported, never exported as if it were empty. */
export async function loadSets(sets: DataSet[]): Promise<Loaded[]> {
  return Promise.all(sets.map(async (set) => {
    try { return { set, rows: await set.load() }; } catch (e) { return { set, rows: [], error: e instanceof Error ? e.message : 'Could not be loaded' }; }
  }));
}

/** One sheet per set, after a cover sheet saying when it was made and what is missing. */
export async function workbook(loaded: Loaded[], madeAt: string): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const bold = (value: string) => ({ value, fontWeight: 'bold' as const });
  const value = (v: Cell) => ({ value: typeof v === 'number' ? v : String(v ?? '') });
  const cover = [[bold('CrewRail continuity export'), value('')], [value('Made (UTC)'), value(madeAt)], [bold('Data'), bold('Rows')], ...loaded.map((l) => [value(l.set.label), value(l.error ? `NOT INCLUDED: ${l.error}` : l.rows.length)])];
  return writeXlsxFile([
    { sheet: 'About', data: cover, columns: [{ width: 34 }, { width: 60 }] },
    ...loaded.filter((l) => !l.error).map((l) => ({ sheet: l.set.label.slice(0, 31), data: [l.set.columns.map((x) => bold(x.label)), ...l.rows.map((r) => l.set.columns.map((x) => value(r[x.key] ?? null)))], columns: l.set.columns.map(() => ({ width: 22 })), stickyRowsCount: 1 })),
  ]).toBlob();
}
