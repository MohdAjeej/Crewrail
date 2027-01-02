import type { DutyRestStatus } from '@/types/domain';

/** Monitoring periods are configured in the backend, e.g. "24H", "7D", "14D". */
const PERIOD = /^(\d{1,4})(H|D)$/;
export const isWindowCode = (code: unknown): code is string => typeof code === 'string' && PERIOD.test(code) && parseInt(code, 10) > 0;

export function windowHours(code: string) {
  const m = PERIOD.exec(code);
  return m ? Number(m[1]) * (m[2] === 'D' ? 24 : 1) : Number.POSITIVE_INFINITY;
}

/** "24H" → "24 hours", "7D" → "7 days". */
export function windowLabel(code: string) {
  const m = PERIOD.exec(code);
  if (!m) return code;
  const unit = m[2] === 'D' ? 'day' : 'hour';
  return `${m[1]} ${unit}${m[1] === '1' ? '' : 's'}`;
}

const STANDARD = ['24H', '7D', '28D'];
/** Every period present in the data, shortest first. The three standard periods are always included. */
export function windowCodes(rows: DutyRestStatus[]) {
  return [...new Set([...STANDARD, ...rows.flatMap((r) => r.windows.map((w) => w.window))])].sort((a, b) => windowHours(a) - windowHours(b));
}
