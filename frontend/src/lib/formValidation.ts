import { z } from 'zod';
import { isoToLocalInput, localInputToIso } from './format';

export function validLocalTime(value: string) {
  const iso = localInputToIso(value);
  // Reject normalized dates and wall times skipped during daylight saving.
  return !!iso && isoToLocalInput(iso) === value;
}

export function futureStart(value: string) {
  return validLocalTime(value) && Date.parse(localInputToIso(value)) >= Date.now();
}

export function orderedTimes(start: string, end: string) {
  return validLocalTime(start) && validLocalTime(end) && localInputToIso(end) > localInputToIso(start);
}

export function recipientError(addresses: string[]) {
  const values = addresses.map((address) => address.trim().toLowerCase());
  if (!values.length || !values.some(Boolean)) return 'Add at least one recipient';
  if (values.some((address) => !z.string().email().safeParse(address).success)) return 'Enter valid email addresses separated by commas';
  if (new Set(values).size !== values.length) return 'Remove duplicate recipients';
}

export function validJobs(ids: string[]) {
  const trimmed = ids.map((id) => id.trim());
  return trimmed.length > 0 && trimmed.every(Boolean) && new Set(trimmed).size === trimmed.length;
}
