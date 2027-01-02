import { windowLabel } from '@/features/duty-rest/windows';
import { fmtDayTime, fmtMinutes } from '@/lib/format';
import type { AlertSettings } from '@/stores/alerts';
import type { AppNotification, DutyRestStatus, LeaveRequest, ScheduleItem, Vacancy } from '@/types/domain';

export type DutyLevel = 'HARD_STOP' | 'WARNING' | 'NEAR';

/** Why an employee needs attention: the backend's own state first, then the user's alert thresholds. */
export function dutyLevel(d: DutyRestStatus, s: Pick<AlertSettings, 'limitPercent' | 'limitMinutes'>): { level: DutyLevel; reason: string } | null {
  if (d.state === 'HARD_STOP') return { level: 'HARD_STOP', reason: d.explanation || 'A duty or rest limit has been reached.' };
  if (d.eligible === false) return { level: 'WARNING', reason: d.explanation || (d.restMinutesRemaining ? `Not eligible for duty: ${fmtMinutes(d.restMinutesRemaining)} of rest still to take.` : 'The backend reports this employee is not eligible for duty.') };
  if (d.state === 'WARNING') return { level: 'WARNING', reason: d.explanation || 'The backend reports a duty or rest warning.' };
  const near = d.windows.filter((w) => (w.usedMinutes / w.limitMinutes) * 100 >= s.limitPercent).sort((a, b) => b.usedMinutes / b.limitMinutes - a.usedMinutes / a.limitMinutes)[0];
  if (near) return { level: 'NEAR', reason: `${fmtMinutes(near.usedMinutes)} of ${fmtMinutes(near.limitMinutes)} used in ${windowLabel(near.window)}.` };
  if (d.timeToLimitMinutes != null && d.timeToLimitMinutes <= s.limitMinutes) return { level: 'NEAR', reason: `${fmtMinutes(d.timeToLimitMinutes)} left before the duty limit.` };
  return null;
}

interface Sources { duty?: DutyRestStatus[]; vacancies?: Vacancy[]; leave?: LeaveRequest[]; schedule?: ScheduleItem[] }
const RANK = { CRITICAL: 0, WARNING: 1, INFO: 2 };
const HOUR = 3_600_000;

/** In-app alerts derived from live data, most serious first. IDs change when the situation gets worse, so it is announced again. */
export function buildAlerts(src: Sources, s: AlertSettings, read: string[], now: number): AppNotification[] {
  const out: Omit<AppNotification, 'read'>[] = [];
  const at = new Date(now).toISOString();
  if (s.duty) for (const d of src.duty ?? []) {
    const hit = dutyLevel(d, s);
    if (hit) out.push({ id: `duty:${d.employeeId}:${hit.level}`, kind: 'COMPLIANCE', severity: hit.level === 'HARD_STOP' ? 'CRITICAL' : 'WARNING', title: `${d.employeeName ?? d.employeeId}: ${hit.level === 'HARD_STOP' ? 'hard stop' : hit.level === 'WARNING' ? 'duty warning' : 'close to a duty limit'}`, body: hit.reason, at: d.evaluatedAt ?? at, href: `/duty-rest/${encodeURIComponent(d.employeeId)}` });
  }
  if (s.vacancies) for (const v of src.vacancies ?? []) {
    const start = Date.parse(v.startAt);
    if (!Number.isFinite(start) || start - now > s.vacancyHours * HOUR || ['FILLED', 'CANCELLED'].includes(v.status)) continue;
    const late = start <= now;
    out.push({ id: `vacancy:${v.id}:${late ? 'late' : 'soon'}`, kind: 'VACANCY', severity: late ? 'CRITICAL' : 'WARNING', title: `${v.trainNumber ?? v.jobName ?? `Job ${v.jobId}`}: ${late ? 'past its start and still open' : 'starts soon and is still open'}`, body: `Start ${fmtDayTime(v.startAt)}`, at, href: `/vacancies/${encodeURIComponent(v.id)}` });
  }
  if (s.leave) for (const l of src.leave ?? []) {
    out.push({ id: `leave:${l.id}`, kind: 'APPROVAL', severity: 'INFO', title: `${l.employeeName}: leave request to decide`, body: `${fmtDayTime(l.from)} to ${fmtDayTime(l.to)}`, at: l.submittedAt ?? at, href: '/leave' });
  }
  if (s.shifts) for (const i of src.schedule ?? []) {
    const start = Date.parse(i.start);
    if (!Number.isFinite(start) || start <= now || start - now > s.shiftHours * HOUR || i.status === 'CANCELLED') continue;
    out.push({ id: `shift:${i.id}:${i.start}`, kind: 'NOTICE', severity: 'INFO', title: `Upcoming: ${i.title}`, body: `Starts ${fmtDayTime(i.start)}`, at, href: '/me/schedule' });
  }
  return out.map((n) => ({ ...n, read: read.includes(n.id) })).sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}
