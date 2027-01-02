import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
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

function toDate(v?: string | Date | null, tz = TZ): Date | null {
  if (!v) return null;
  // A plain date is a day in the operational time zone, not midnight on this computer; otherwise it shows a day early further east.
  const d = typeof v !== 'string' ? v : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fromZonedTime(`${v}T00:00:00`, tz) : parseISO(v);
  return isValid(d) ? d : null;
}

export function fmtDateTime(v?: string | Date | null, tz = TZ) {
  const d = toDate(v, tz);
  return d ? formatInTimeZone(d, tz, 'MMM d, yyyy HH:mm') : '—';
}
export function fmtDate(v?: string | Date | null, tz = TZ) {
  const d = toDate(v, tz);
  return d ? formatInTimeZone(d, tz, 'MMM d, yyyy') : '—';
}
export function fmtTime(v?: string | Date | null, tz = TZ) {
  const d = toDate(v, tz);
  return d ? formatInTimeZone(d, tz, 'HH:mm') : '—';
}
export function fmtDayTime(v?: string | Date | null, tz = TZ) {
  const d = toDate(v, tz);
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
  const d = fromZonedTime(value, TZ);
  if (!isValid(d)) return '';
  return d.toISOString();
}
export function isoToLocalInput(iso?: string) {
  const d = toDate(iso);
  return d ? formatInTimeZone(d, TZ, "yyyy-MM-dd'T'HH:mm") : '';
}
