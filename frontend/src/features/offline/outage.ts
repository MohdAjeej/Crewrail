import { uuid } from '@/lib/utils';
import type { OutageDraft } from '@/lib/offline/snapshots';
import type { TimeRow } from '@/features/attendance/timeImport';

export const newOutage = (actorId: string): OutageDraft => ({ id: uuid(), actorId, startedAt: new Date().toISOString(), terminal: '', summary: '', manualCalls: [], dutyTimes: [], steps: [], updatedAt: new Date().toISOString() });

/** Problems that stop the log from being submitted or closed. */
export function outageProblems(d: OutageDraft): string[] {
  const out: string[] = [];
  if (!d.terminal.trim()) out.push('Enter the terminal');
  if (d.summary.trim().length < 10) out.push('Describe the outage in at least 10 characters');
  if (!d.startedAt) out.push('Enter when the outage started');
  if (d.endedAt && d.startedAt && d.endedAt <= d.startedAt) out.push('The outage must end after it started');
  if (d.manualCalls.some((c) => !c.employee.trim() || !c.vacancy.trim() || !c.at)) out.push('Complete or remove unfinished calls');
  if ((d.dutyTimes ?? []).some((t) => !t.employee.trim() || !t.onDuty || !t.offDuty)) out.push('Complete or remove unfinished duty times');
  return out;
}

/** What still has to be entered in CrewRail before the log can be closed. */
export function openItems(d: OutageDraft) {
  return { calls: d.manualCalls.filter((c) => !c.entered).length, times: (d.dutyTimes ?? []).filter((t) => t.state !== 'saved').length };
}

/** The log as rows, for the archive file. */
export function outageRows(d: OutageDraft, checked: TimeRow[] = []) {
  const base = { outage: d.id, started: d.startedAt, ended: d.endedAt ?? '', terminal: d.terminal };
  return [
    { ...base, entry: 'Summary', employee: '', subject: d.summary, from: d.startedAt, to: d.endedAt ?? '', result: '' },
    ...d.manualCalls.map((c) => ({ ...base, entry: 'Phone call', employee: c.employee, subject: c.vacancy, from: c.at, to: '', result: `${c.outcome}${c.entered ? ', entered in CrewRail' : ', not entered yet'}` })),
    ...(d.dutyTimes ?? []).map((t, i) => ({ ...base, entry: 'Duty time', employee: checked[i]?.employeeName ?? t.employee, subject: '', from: t.onDuty, to: t.offDuty, result: t.state === 'saved' ? 'Sent to CrewRail' : t.state === 'unknown' ? 'Sent, no clear answer' : 'Not sent yet' })),
  ];
}
