import { differenceInCalendarDays, format } from 'date-fns';
import { auditPage } from '@/features/admin/api';
import { dutyLevel } from '@/features/common/alerts';
import { dutyOverviewQuery } from '@/features/duty-rest/api';
import { notRated } from '@/features/duty-rest/summary';
import { normalizeEmployee } from '@/features/employees/api';
import { withName } from '@/features/employees/names';
import { normalizeLeave } from '@/features/leave/api';
import { normalizeCandidate, normalizeVacancy } from '@/features/vacancies/api';
import { asArray, request } from '@/lib/api/client';
import { mapPool } from '@/lib/api/pool';
import { queryClient } from '@/lib/api/query';
import { hasPermission, useAuthStore } from '@/lib/auth/store';
import { fmtDayTime } from '@/lib/format';
import { DEFAULT_ALERTS, type AlertSettings } from '@/stores/alerts';
import type { AuditEvent, DutyRestStatus, Employee, LeaveRequest, Vacancy } from '@/types/domain';
import type { ReportQuery, ReportResult } from './api';
import { liveDataset } from './liveDatasets';

export type ReportRow = Record<string, string | number | null>;
const ABSENT = 'Not provided';
const text = (v: unknown) => (v == null || v === '' || v === 'UNKNOWN' ? ABSENT : String(v));
const hours = (minutes?: number | null) => (minutes == null ? null : Math.round((minutes / 60) * 100) / 100);
const HOUR = 3_600_000;

// ─── Turning records into rows ────────────────────────────────────
export const employeeRows = (list: Employee[]): ReportRow[] => list.map((e) => ({ number: e.number, name: e.name, craft: text(e.craft), terminal: text(e.homeTerminalName), status: text(e.status), availability: text(e.availability), seniorityDate: e.seniorityDate || null, seniorityRank: e.seniorityRank ?? null, qualifications: e.qualifications.length }));
export const seniorityRows = (list: Employee[]): ReportRow[] => list.map((e) => ({ employee: e.name, craft: text(e.craft), terminal: text(e.homeTerminalName), seniorityDate: e.seniorityDate || null, rank: e.seniorityRank ?? null }));
export const vacancyRows = (list: Vacancy[]): ReportRow[] => list.map((v) => ({ id: v.id, job: v.jobName ?? v.jobId, terminal: text(v.terminalName), position: text(v.position), priority: text(v.priority), status: text(v.status), startAt: v.startAt || null, hours: hours(v.expectedMinutes), qualifications: v.requiredQualifications.join('; ') || 'None' }));
export const leaveRows = (list: LeaveRequest[]): ReportRow[] => list.map((l) => ({ employee: l.employeeName || l.employeeId, type: text(l.type), from: l.from || null, to: l.to || null, status: text(l.status), days: l.from && l.to ? differenceInCalendarDays(new Date(l.to), new Date(l.from)) + 1 : null }));
export const dutyRows = (list: DutyRestStatus[]): ReportRow[] => list.map((r) => {
  const used = (w: string) => hours(r.windows.find((x) => x.window === w)?.usedMinutes);
  const shares = r.windows.map((w) => (w.usedMinutes / w.limitMinutes) * 100);
  return { employee: r.employeeName ?? r.employeeId, terminal: ABSENT, state: r.loadError ? 'Not checked' : text(r.state), used24h: used('24H'), used7d: used('7D'), used28d: used('28D'), highestPercent: shares.length ? Math.round(Math.max(...shares)) : null, hoursToLimit: hours(r.timeToLimitMinutes), ruleVersion: text(r.ruleVersion), evaluatedAt: r.evaluatedAt, explanation: r.loadError ?? r.explanation ?? '' };
});

/** One row per request; the history has the later state. */
export const mergeLeave = (pending: LeaveRequest[], history: LeaveRequest[]) => [...new Map([...pending, ...history].map((l) => [l.id, l])).values()];

export interface Eligibility { vacancy: Vacancy; eligible: number | null; notStated: number }
export const staffingRows = (list: Eligibility[]): ReportRow[] => list.map(({ vacancy: v, eligible, notStated }) => ({
  vacancy: v.trainNumber ?? v.jobName ?? `Job ${v.jobId}`, day: v.startAt ? format(new Date(v.startAt), 'yyyy-MM-dd') : null, startAt: v.startAt || null, eligible, notStated,
  cover: eligible == null ? 'Could not be checked' : eligible > 0 ? 'Eligible crew available' : notStated > 0 ? 'Eligibility not stated' : 'No eligible crew',
}));

export function exceptionRows(src: { duty: DutyRestStatus[]; vacancies: Vacancy[]; eligibility: Eligibility[]; overrides: AuditEvent[] }, settings: AlertSettings, now: number): ReportRow[] {
  const at = new Date(now).toISOString();
  const rows: ReportRow[] = [];
  for (const d of src.duty) {
    const subject = d.employeeName ?? d.employeeId;
    if (d.loadError) { rows.push({ severity: 'Warning', kind: 'Duty status could not be checked', subject, detail: d.loadError, raisedAt: at }); continue; }
    const hit = dutyLevel(d, settings);
    if (hit) rows.push({ severity: hit.level === 'HARD_STOP' ? 'Critical' : 'Warning', kind: hit.level === 'HARD_STOP' ? 'Hard stop' : hit.level === 'WARNING' ? 'Duty warning' : 'Close to a duty limit', subject, detail: hit.reason, raisedAt: d.evaluatedAt ?? at });
  }
  for (const v of src.vacancies) {
    const left = Date.parse(v.startAt) - now;
    if (left > settings.vacancyHours * HOUR || !Number.isFinite(left)) continue;
    rows.push({ severity: left <= 0 ? 'Critical' : 'Warning', kind: left <= 0 ? 'Vacancy past its start' : 'Vacancy starts soon', subject: v.trainNumber ?? v.jobName ?? `Job ${v.jobId}`, detail: `Start ${fmtDayTime(v.startAt)}`, raisedAt: at });
  }
  for (const { vacancy: v, eligible, notStated } of src.eligibility)
    if (eligible === 0 && !notStated) rows.push({ severity: 'Critical', kind: 'No eligible crew', subject: v.trainNumber ?? v.jobName ?? `Job ${v.jobId}`, detail: `The backend finds nobody eligible. Start ${fmtDayTime(v.startAt)}`, raisedAt: at });
  for (const o of src.overrides) rows.push({ severity: 'Info', kind: 'Override', subject: String(o.employee ?? o.entityId ?? ABSENT), detail: [String(o.eventType).replace(/_/g, ' ').toLowerCase(), o.reason, o.actor && `by ${o.actor}`].filter(Boolean).join(' · '), raisedAt: o.at ?? null });
  return rows;
}

// ─── Filtering, grouping and totals ───────────────────────────────
function matches(value: string | number | null, op: string, wanted: string) {
  const v = value ?? '';
  if (op === 'contains') return String(v).toLowerCase().includes(wanted.toLowerCase());
  if (op === 'eq' || op === 'neq') return (String(v).toLowerCase() === wanted.toLowerCase()) === (op === 'eq');
  if (value == null || value === '') return false;
  let a: number, b: number;
  if (typeof v === 'number') [a, b] = [v, Number(wanted)];
  else if (/^\d{4}-\d{2}-\d{2}/.test(String(v)) && /^\d{4}-\d{2}-\d{2}/.test(wanted)) {
    const wholeDay = /^\d{4}-\d{2}-\d{2}$/;
    // A date without a time is read as local midnight, as people mean it.
    const ms = (x: string) => Date.parse(wholeDay.test(x) ? `${x}T00:00:00` : x);
    [a, b] = [ms(String(v)), ms(wanted)];
  } else [a, b] = [String(v).localeCompare(wanted, undefined, { numeric: true }), 0];
  return op === 'gt' ? a > b : op === 'gte' ? a >= b : op === 'lt' ? a < b : a <= b;
}

export function runOnRows(rows: ReportRow[], q: ReportQuery): ReportResult {
  const hit = rows.filter((r) => (q.filters ?? []).every((f) => matches(r[f.field] ?? null, f.op, f.value)));
  if (!q.groupBy) {
    const columns = q.columns?.length ? q.columns : Object.keys(rows[0] ?? {});
    return { columns, rows: hit.slice(0, q.limit ?? hit.length).map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? null]))), total: hit.length };
  }
  const groups = new Map<string, ReportRow[]>();
  for (const r of hit) { const k = String(r[q.groupBy] ?? ABSENT); groups.set(k, [...(groups.get(k) ?? []), r]); }
  const agg = q.aggregation ?? 'COUNT';
  const measure = agg === 'COUNT' ? 'count' : q.measure ?? 'count';
  const value = (list: ReportRow[]) => {
    if (measure === 'count') return list.length;
    const nums = list.map((r) => r[measure]).filter((x): x is number => typeof x === 'number');
    if (!nums.length) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    return Math.round((agg === 'SUM' ? sum : agg === 'AVG' ? sum / nums.length : agg === 'MIN' ? Math.min(...nums) : Math.max(...nums)) * 100) / 100;
  };
  const out = [...groups.entries()].map(([k, list]) => ({ [q.groupBy!]: k, [measure]: value(list) }));
  return { columns: [q.groupBy, measure], rows: out.sort((a, b) => Number(b[measure] ?? -1) - Number(a[measure] ?? -1)), total: out.length };
}

// ─── Loading ──────────────────────────────────────────────────────
const cached = <T,>(key: string, load: () => Promise<T>) => queryClient.fetchQuery({ queryKey: ['reports', 'source', key], queryFn: load, staleTime: 30_000 });
const employees = () => cached('employees', async () => asArray<object>(await request<unknown>('employees.list')).map(normalizeEmployee));
const vacancies = () => cached('vacancies', async () => asArray<never>(await request<unknown>('vacancies.listOpen')).map((v) => normalizeVacancy({ ...(v as object), status: (v as Partial<Vacancy>).status ?? 'OPEN' })));
const leave = () => cached('leave', async () => {
  const [pending, history] = await Promise.all([request<unknown>('leave.pending'), request<unknown>('leave.history')]);
  return mergeLeave(asArray<never>(pending).map((l) => normalizeLeave({ ...(l as object), status: (l as Partial<LeaveRequest>).status ?? 'PENDING' })), asArray<never>(history).map(normalizeLeave));
});
const duty = () => queryClient.fetchQuery(dutyOverviewQuery);

const MAX_CHECKED = 60;
/** Asks the backend who is eligible for each open vacancy, soonest first. */
const eligibility = () => cached('eligibility', async () => {
  const list = [...(await vacancies())].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const rows = await mapPool(list.slice(0, MAX_CHECKED), 5, async (vacancy): Promise<Eligibility> => {
    try {
      const crew = asArray<never>(await request<unknown>('vacancies.eligibleCrew', { params: { id: vacancy.id } })).map(normalizeCandidate);
      return { vacancy, eligible: crew.filter((c) => c.eligible === true).length, notStated: crew.filter((c) => c.eligible == null).length };
    } catch {
      return { vacancy, eligible: null, notStated: 0 };
    }
  });
  return { rows, skipped: Math.max(0, list.length - MAX_CHECKED) };
});

const MAX_AUDIT_PAGES = 20;
/** Every page of recorded overrides in the period. */
const overrides = (from: string, to: string) => cached(`overrides-${from}-${to}`, async () => {
  const events: AuditEvent[] = [];
  let next: number | undefined = 0;
  for (let i = 0; next !== undefined && i < MAX_AUDIT_PAGES; i++) {
    const data: unknown = await request<unknown>('audit.search', { query: { from: `${from}T00:00:00Z`, to: `${to}T23:59:59Z`, ...(next ? { page: next } : {}) } });
    const page = auditPage(data, next);
    events.push(...(page.rows as AuditEvent[]).filter((e) => /OVERRIDE/i.test(String(e.eventType))));
    next = page.next;
  }
  return { events, complete: next === undefined };
});

async function load(q: ReportQuery, settings: AlertSettings): Promise<{ rows: ReportRow[]; notes: string[] }> {
  const notes: string[] = [];
  const limits = liveDataset(q.dataset)?.limits;
  if (limits) notes.push(limits);
  switch (q.dataset) {
    case 'employees': return { rows: employeeRows(await employees()), notes };
    case 'seniority': return { rows: seniorityRows(await employees()), notes };
    case 'vacancies': return { rows: vacancyRows(await vacancies()), notes };
    case 'leave': {
      const rows = await leave();
      const names = new Map(rows.some((l) => l.employeeName === l.employeeId) && hasPermission(useAuthStore.getState().user, 'employees:read') ? (await employees()).map((e) => [e.id, e] as const) : []);
      return { rows: leaveRows(rows.map((l) => withName(l, names))), notes };
    }
    case 'dutyRest': {
      const rows = await duty();
      const failed = rows.filter((r) => r.loadError).length;
      if (failed) notes.push(`${failed} of ${rows.length} employees could not be checked. They are listed as not checked and are not counted as compliant.`);
      const unrated = rows.filter((r) => !r.loadError && notRated(r)).length;
      if (unrated) notes.push(`The backend sent no limits or compliance state for ${unrated} of ${rows.length} employees. They are not counted as compliant.`);
      return { rows: dutyRows(rows), notes };
    }
    case 'staffing': {
      const e = await eligibility();
      if (e.skipped) notes.push(`Only the ${MAX_CHECKED} soonest vacancies were checked; ${e.skipped} later ones are not shown.`);
      return { rows: staffingRows(e.rows), notes };
    }
    case 'exceptions': {
      const from = q.filters?.find((f) => f.field === 'raisedAt' && f.op === 'gte')?.value.slice(0, 10) ?? format(new Date(Date.now() - 30 * 24 * HOUR), 'yyyy-MM-dd');
      const to = q.filters?.find((f) => f.field === 'raisedAt' && f.op === 'lte')?.value.slice(0, 10) ?? format(new Date(), 'yyyy-MM-dd');
      const failed: string[] = [];
      let failure: unknown;
      const part = async <T,>(name: string, fallback: T, run: () => Promise<T>) => { try { return await run(); } catch (e) { failure = e; failed.push(name); return fallback; } };
      const audit = hasPermission(useAuthStore.getState().user, 'audit:read');
      const none = { rows: [] as Eligibility[], skipped: 0 };
      const [d, v, e, o] = await Promise.all([
        part<DutyRestStatus[]>('duty and rest', [], duty),
        part<Vacancy[]>('vacancies', [], vacancies),
        part('eligible crew', none, eligibility),
        audit ? part('recorded overrides', { events: [] as AuditEvent[], complete: true }, () => overrides(from, to)) : { events: [] as AuditEvent[], complete: true },
      ]);
      if (failed.length >= 3 && !d.length && !v.length) throw failure;
      if (failed.length) notes.push(`Not included because it could not be loaded: ${failed.join(', ')}.`);
      const unrated = d.filter((r) => !r.loadError && notRated(r)).length;
      if (unrated) notes.push(`Duty limits could not be judged for ${unrated} of ${d.length} employees: the backend sent no limits or compliance state.`);
      if (!o.complete) notes.push('The audit log for this period is very long; only part of the overrides is listed. Choose a shorter period.');
      if (!audit) notes.push('Recorded overrides are left out because you do not have permission to read the audit log.');
      const unchecked = e.rows.filter((x) => x.eligible == null).length + e.skipped;
      if (unchecked) notes.push(`Eligible crew was not checked for ${unchecked} vacancies.`);
      notes.push('Duty, rest and vacancies show the situation now; overrides are those recorded in the period.');
      return { rows: exceptionRows({ duty: d, vacancies: v, eligibility: e.rows, overrides: o.events }, settings, Date.now()), notes };
    }
    default: throw new Error('This report needs data the backend does not provide yet.');
  }
}

export async function runLiveReport(q: ReportQuery, settings: AlertSettings = DEFAULT_ALERTS): Promise<ReportResult> {
  const { rows, notes } = await load(q, settings);
  return { ...runOnRows(rows, q), notes };
}
