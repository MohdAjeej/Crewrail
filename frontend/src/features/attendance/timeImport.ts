import { TZ, localInputToIso } from '@/lib/format';
import { validLocalTime } from '@/lib/formValidation';

export const TIME_COLUMNS = ['employee', 'onDuty', 'offDuty'] as const;

export interface TimeRow {
  row: number;
  employee: string;
  employeeId?: string;
  employeeName?: string;
  onDuty?: string;
  offDuty?: string;
  errors: string[];
}
interface KnownEmployee { id: string; number: string; name: string }

/** Reads "2027-01-31 07:30" (local railway time) or a full ISO time with an offset. */
export function parseTime(text: string): string | null {
  const v = text.trim();
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(v)) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
  }
  const local = v.replace(' ', 'T').slice(0, 16);
  return /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:00)?$/.test(v) && validLocalTime(local) ? localInputToIso(local) : null;
}

/** Checks a file of on/off-duty times. Only format and consistency are checked; duty limits are the backend's. */
export function checkTimeRows(records: Record<string, string>[], employees: KnownEmployee[], now = Date.now()): TimeRow[] {
  const byKey = new Map<string, KnownEmployee[]>();
  for (const e of employees) for (const k of new Set([e.id, e.number].filter(Boolean).map((x) => x.toLowerCase()))) byKey.set(k, [...(byKey.get(k) ?? []), e]);
  const rows = records.map<TimeRow>((r, i) => {
    const errors: string[] = [];
    const employee = (r.employee ?? r.employeeNumber ?? r.employeeId ?? '').trim();
    const hits = byKey.get(employee.toLowerCase()) ?? [];
    if (!employee) errors.push('Employee is missing');
    else if (!hits.length) errors.push('Employee not found');
    else if (hits.length > 1) errors.push('More than one employee has this ID or number');
    const onDuty = parseTime(r.onDuty ?? '') ?? undefined;
    const offDuty = parseTime(r.offDuty ?? '') ?? undefined;
    if (!onDuty) errors.push(`On-duty time is not valid; use YYYY-MM-DD HH:MM (${TZ})`);
    if (!offDuty) errors.push(`Off-duty time is not valid; use YYYY-MM-DD HH:MM (${TZ})`);
    if (onDuty && offDuty && offDuty <= onDuty) errors.push('Off duty must be after on duty');
    if (offDuty && Date.parse(offDuty) > now + 5 * 60_000) errors.push('Off-duty time is in the future');
    const one = hits.length === 1 ? hits[0] : undefined;
    return { row: i + 2, employee, employeeId: one?.id, employeeName: one?.name, onDuty, offDuty, errors };
  });
  const byEmployee = new Map<string, TimeRow[]>();
  for (const r of rows) if (r.employeeId && r.onDuty && r.offDuty && r.offDuty > r.onDuty) byEmployee.set(r.employeeId, [...(byEmployee.get(r.employeeId) ?? []), r]);
  for (const list of byEmployee.values()) {
    const sorted = [...list].sort((a, b) => a.onDuty!.localeCompare(b.onDuty!));
    let last = sorted[0];
    for (const r of sorted.slice(1)) {
      if (r.onDuty! < last.offDuty!) for (const [x, y] of [[r, last], [last, r]]) x.errors.push(`Overlaps row ${y.row}`);
      if (r.offDuty! > last.offDuty!) last = r;
    }
  }
  return rows;
}
