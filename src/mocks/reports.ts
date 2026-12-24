import { differenceInCalendarDays, parseISO } from 'date-fns';
import { db, terminalName } from './db';

type Row = Record<string, string | number | null>;
interface Filter { field: string; op: string; value: string }
export interface ReportQuery {
  dataset: string;
  columns?: string[];
  filters?: Filter[];
  groupBy?: string | null;
  aggregation?: 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX' | null;
  measure?: string | null;
  limit?: number;
}

const h = (m: number) => Math.round((m / 60) * 10) / 10;

function rowsFor(dataset: string): Row[] {
  switch (dataset) {
    case 'employees':
      return db.employees.map((e) => ({ number: e.number, name: e.name, craft: e.craft, terminal: e.homeTerminalName ?? '', status: e.status, availability: e.availability, seniorityDate: e.seniorityDate, seniorityRank: e.seniorityRank, count: 1 }));
    case 'assignments':
      return db.assignments.map((a) => ({ job: a.jobName, train: a.trainNumber ?? '', terminal: a.terminalName ?? '', position: a.position, employee: a.employeeName ?? 'Uncovered', kind: a.kind, status: a.status, start: a.start, hours: h((new Date(a.end).getTime() - new Date(a.start).getTime()) / 60000), covered: a.employeeId ? 1 : 0, count: 1 }));
    case 'calls':
      return db.calls.flatMap((c) => {
        const v = db.vacancies.find((x) => x.id === c.vacancyId);
        return c.attempts.map((a) => ({ callId: c.id, vacancy: c.vacancyLabel ?? c.vacancyId, terminal: v?.terminalName ?? '', mode: c.mode, employee: a.employeeName, channel: a.channel, outcome: a.outcome ?? 'PENDING', startedAt: a.startedAt, responseMinutes: a.respondedAt ? Math.round((new Date(a.respondedAt).getTime() - new Date(a.startedAt).getTime()) / 60000) : null, count: 1 }));
      });
    case 'vacancies':
      return db.vacancies.map((v) => ({ id: v.id, job: v.jobName ?? v.jobId, terminal: v.terminalName ?? '', position: v.position ?? '', priority: v.priority, status: v.status, startAt: v.startAt, filledBy: v.filledBy ?? '', count: 1 }));
    case 'dutyRest':
      return [...db.dutyRest.values()].map((d) => ({ employee: d.employeeName ?? d.employeeId, terminal: db.employees.find((e) => e.id === d.employeeId)?.homeTerminalName ?? '', state: d.state, used24h: h(d.windows[0].usedMinutes), used7d: h(d.windows[1].usedMinutes), used28d: h(d.windows[2].usedMinutes), ruleVersion: d.ruleVersion, count: 1 }));
    case 'attendance':
      return db.attendance.map((a) => ({ employee: a.employeeName, date: a.date, status: a.status, source: a.source, hours: h(a.workedMinutes), approval: a.approval, count: 1 }));
    case 'overtime':
      return db.overtime.map((o) => ({ employee: o.employeeName, craft: db.employees.find((e) => e.id === o.employeeId)?.craft ?? '', date: o.date, hours: o.hours, reason: o.reason, approval: o.approval, count: 1 }));
    case 'mileage':
      return db.mileage.map((m) => ({ employee: m.employeeName, craft: db.employees.find((e) => e.id === m.employeeId)?.craft ?? '', date: m.date, train: m.trainNumber, miles: m.miles, count: 1 }));
    case 'leave':
      return db.leave.map((l) => ({ employee: l.employeeName ?? '', type: l.type, from: l.from, to: l.to, status: l.status, days: Math.max(1, differenceInCalendarDays(parseISO(l.to), parseISO(l.from))), count: 1 }));
    case 'qualifications':
      return db.qualificationRecords.map((q) => ({ employee: q.employeeName, qualification: q.sensitive ? 'Restricted qualification' : q.name, kind: q.kind, expiresOn: q.expiresOn ?? '', daysToExpiry: q.expiresOn ? differenceInCalendarDays(parseISO(q.expiresOn), new Date()) : null, verification: q.verification, count: 1 }));
    case 'seniority':
      return db.employees.map((e) => ({ employee: e.name, craft: e.craft, terminal: terminalName(e.homeTerminalId), seniorityDate: e.seniorityDate, rank: e.seniorityRank, count: 1 }));
    case 'bids':
      return db.bids.map((b) => ({ cycle: db.bidCycles.find((c) => c.id === b.cycleId)?.name ?? b.cycleId, employee: b.employeeName, seniorityRank: b.seniorityRank, choices: b.rankedJobIds.length, revisions: b.revisions, awarded: (db.awards.get(b.cycleId) ?? []).find((a) => a.employeeId === b.employeeId)?.jobName ?? '', count: 1 }));
    case 'overrides':
      return db.approvals.filter((a) => a.kind.includes('OVERRIDE')).map((a) => ({ kind: a.kind, employee: a.employee ?? '', reasonCode: a.reasonCode, status: a.status, submittedAt: a.submittedAt, count: 1 }));
    default:
      return [];
  }
}

/** Numeric compare when both sides are numbers, otherwise lexical (ISO dates sort lexically). */
function cmp(v: unknown, raw: string, num: number) {
  if (typeof v === 'number' && Number.isFinite(num)) return v - num;
  return String(v ?? '').localeCompare(raw);
}

function matches(row: Row, f: Filter) {
  const v = row[f.field];
  const num = Number(f.value);
  switch (f.op) {
    case 'eq': return String(v ?? '').toLowerCase() === f.value.toLowerCase();
    case 'neq': return String(v ?? '').toLowerCase() !== f.value.toLowerCase();
    case 'contains': return String(v ?? '').toLowerCase().includes(f.value.toLowerCase());
    case 'gt': return cmp(v, f.value, num) > 0;
    case 'gte': return cmp(v, f.value, num) >= 0;
    case 'lt': return v !== null && cmp(v, f.value, num) < 0;
    case 'lte': return v !== null && cmp(v, f.value, num) <= 0;
    default: return true;
  }
}

export function runReport(q: ReportQuery) {
  let rows = rowsFor(q.dataset);
  for (const f of q.filters ?? []) if (f.field && f.value !== '') rows = rows.filter((r) => matches(r, f));
  if (q.groupBy) {
    const agg = q.aggregation ?? 'COUNT';
    const measure = q.measure ?? 'count';
    const groups = new Map<string, number[]>();
    for (const r of rows) {
      const k = String(r[q.groupBy] ?? '—');
      const val = Number(r[measure] ?? 0);
      groups.set(k, [...(groups.get(k) ?? []), Number.isFinite(val) ? val : 0]);
    }
    const label = agg === 'COUNT' ? 'count' : `${agg.toLowerCase()}_${measure}`;
    const out = [...groups.entries()].map(([k, vals]) => {
      const value = agg === 'COUNT' ? vals.length : agg === 'SUM' ? vals.reduce((a, b) => a + b, 0) : agg === 'AVG' ? vals.reduce((a, b) => a + b, 0) / (vals.length || 1) : agg === 'MIN' ? Math.min(...vals) : Math.max(...vals);
      return { [q.groupBy!]: k, [label]: Math.round(value * 100) / 100 };
    });
    out.sort((a, b) => Number(b[label]) - Number(a[label]));
    return { columns: [q.groupBy, label], rows: out, total: out.length };
  }
  const cols = q.columns?.length ? q.columns : Object.keys(rows[0] ?? {});
  return { columns: cols, rows: rows.slice(0, q.limit ?? 500).map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? null]))), total: rows.length };
}
