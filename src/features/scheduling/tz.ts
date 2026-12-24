import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { TZ } from '@/lib/format';

/**
 * FullCalendar (without the paid/luxon plugins) cannot render a named time zone,
 * so the calendar runs in UTC-coercion mode and we feed it operational wall-clock time.
 *   toWall:   ISO instant  → "yyyy-MM-ddTHH:mm:ss" wall time in TZ (rendered as-is)
 *   fromWall: calendar Date (UTC marker) → ISO instant
 */
export const toWall = (iso: string | Date) => formatInTimeZone(iso, TZ, "yyyy-MM-dd'T'HH:mm:ss");
export const fromWall = (d: Date) => fromZonedTime(d.toISOString().slice(0, 19), TZ).toISOString();
export const wallNow = () => toWall(new Date());
/** Midnight today in the operational time zone, as an instant. */
export const tzStartOfToday = () => fromZonedTime(`${toWall(new Date()).slice(0, 10)}T00:00:00`, TZ);
