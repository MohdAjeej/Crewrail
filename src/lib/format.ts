import { formatInTimeZone } from 'date-fns-tz';
import { differenceInMinutes, formatDistanceToNowStrict, parseISO, isValid } from 'date-fns';
import { env } from './env';

/** Backend timestamps are ISO-8601 (UTC "Z"). Everything is displayed in an explicit operational time zone. */
export const TZ = env.timezone;
export const TZ_LABEL = (() => {
  try {
    return formatInTimeZone(new Date(), TZ, 'zzz');
  } catch {
    return TZ;
  }
})();

function toDate(v?: string | Date | null): Date | null {
  if (!v) return null;
  const d = typeof v === 'string' ? parseISO(v) : v;
  return isValid(d) ? d : null;
}

export function fmtDateTime(v?: string | Date | null, tz = TZ) {
  const d = toDate(v);
  return d ? formatInTimeZone(d, tz, 'MMM d, yyyy HH:mm') : '—';
}
export function fmtDate(v?: string | Date | null, tz = TZ) {
  const d = toDate(v);
  return d ? formatInTimeZone(d, tz, 'MMM d, yyyy') : '—';
}
export function fmtTime(v?: string | Date | null, tz = TZ) {
  const d = toDate(v);
  return d ? formatInTimeZone(d, tz, 'HH:mm') : '—';
}
export function fmtDayTime(v?: string | Date | null, tz = TZ) {
  const d = toDate(v);
  return d ? formatInTimeZone(d, tz, 'EEE d MMM, HH:mm') : '—';
}
export function fmtRelative(v?: string | Date | null) {
  const d = toDate(v);
  return d ? formatDistanceToNowStrict(d, { addSuffix: true }) : '—';
}
export function minutesUntil(v?: string | Date | null) {
  const d = toDate(v);
  return d ? differenceInMinutes(d, new Date()) : null;
}
export function fmtMinutes(min?: number | null) {
  if (min == null || Number.isNaN(min)) return '—';
  const sign = min < 0 ? '-' : '';
  const m = Math.abs(Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${sign}${r}m`;
  return `${sign}${h}h ${r.toString().padStart(2, '0')}m`;
}
export function fmtNumber(n?: number | null, opts?: Intl.NumberFormatOptions) {
  if (n == null) return '—';
  return new Intl.NumberFormat('en-CA', opts).format(n);
}
export function fmtPercent(n?: number | null, digits = 0) {
  if (n == null) return '—';
  return `${(n * 100).toFixed(digits)}%`;
}
/** Convert a <input type="datetime-local"> value (interpreted in TZ) to ISO UTC. */
export function localInputToIso(value: string) {
  if (!value) return '';
  const d = new Date(value);
  return isValid(d) ? d.toISOString() : '';
}
export function isoToLocalInput(iso?: string) {
  const d = toDate(iso);
  if (!d) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
