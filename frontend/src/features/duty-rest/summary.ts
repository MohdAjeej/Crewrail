import type { DutyRestStatus, RestState } from '@/types/domain';

/** The backend gave no compliance state for this employee, so nothing may be concluded from it. */
export const notRated = (d: DutyRestStatus) => d.state === 'UNKNOWN' && d.eligible !== false;

/** How many employees are in one of these states, or null when no state is known at all: "0 at a hard stop" would then be false reassurance. */
export function countStates(rows: DutyRestStatus[] | undefined, ...states: RestState[]): number | null {
  if (!rows) return null;
  if (rows.length && rows.every((d) => d.state === 'UNKNOWN')) return null;
  return rows.filter((d) => states.includes(d.state)).length;
}
