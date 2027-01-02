import { numberOrNull } from '@/lib/api/hooks';

export interface DutyDay { id: string; date: string; dutyMinutes: number | null; restMinutes: number | null; state: string; ruleVersion?: string; note?: string | null }

/** The collection has no example of a history row. Both daily summaries and single duty periods are read; the rest stays unknown. */
export function normalizeDutyDay(r: Record<string, unknown>, i: number): DutyDay {
  const text = (...keys: string[]) => keys.map((k) => r[k]).find((v): v is string => typeof v === 'string' && v !== '');
  const on = text('onDuty', 'startAt', 'dutyStart'), off = text('offDuty', 'endAt', 'dutyEnd');
  const length = on && off ? (Date.parse(off) - Date.parse(on)) / 60_000 : NaN;
  const date = (text('date', 'workDate') ?? on ?? text('recordedAt', 'occurredAt', 'evaluatedAt') ?? '').slice(0, 10);
  return {
    id: text('id') ?? `${date}-${i}`,
    date,
    dutyMinutes: numberOrNull(r.dutyMinutes ?? r.minutesWorked ?? r.minutes) ?? (length > 0 ? Math.round(length) : null),
    restMinutes: numberOrNull(r.restMinutes),
    state: text('state', 'status', 'decision') ?? 'UNKNOWN',
    ruleVersion: text('ruleVersion'),
    note: text('note', 'reason', 'explanation') ?? null,
  };
}
