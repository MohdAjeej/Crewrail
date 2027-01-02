import { z } from 'zod';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { isoToLocalInput, localInputToIso } from '@/lib/format';
import { validLocalTime } from '@/lib/formValidation';
import type { RegisterField, RegisterRecord } from './types';

export type FormValues = Record<string, unknown>;

/** Days ahead at which an expiry date is pointed out. Display only: whether a record still counts is the backend's decision. */
export const EXPIRY_NOTICE_DAYS = 90;
export type ExpiryState = 'EXPIRED' | 'EXPIRING' | 'VALID';
export function expiryState(date: unknown, today = new Date()): ExpiryState | null {
  if (typeof date !== 'string' || !date) return null;
  const days = differenceInCalendarDays(parseISO(date), today);
  if (Number.isNaN(days)) return null;
  return days < 0 ? 'EXPIRED' : days <= EXPIRY_NOTICE_DAYS ? 'EXPIRING' : 'VALID';
}

const empty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

export function buildRegisterSchema(fields: RegisterField[]) {
  return z.record(z.unknown()).superRefine((v, ctx) => {
    const issue = (key: string, message: string) => ctx.addIssue({ code: 'custom', path: [key], message });
    for (const f of fields) {
      const value = typeof v[f.key] === 'string' ? (v[f.key] as string).trim() : v[f.key];
      if (empty(value)) {
        const needed = f.required || (f.requiredWhen && f.requiredWhen.in.includes(String(v[f.requiredWhen.key])));
        if (needed && f.type !== 'switch') issue(f.key, `${f.label} is required`);
        continue;
      }
      if (f.type === 'number') {
        const n = Number(value);
        if (!Number.isFinite(n)) issue(f.key, 'Enter a number');
        else if (f.min !== undefined && n < f.min) issue(f.key, `Must be at least ${f.min}`);
        else if (f.max !== undefined && n > f.max) issue(f.key, `Must be at most ${f.max}`);
      }
      if (f.type === 'datetime' && !validLocalTime(String(value))) issue(f.key, 'Enter a valid date and time');
      if (f.email && !z.string().email().safeParse(value).success) issue(f.key, 'Enter a valid email address');
      if (f.after && !empty(v[f.after])) {
        const other = fields.find((x) => x.key === f.after);
        const a = String(v[f.after]);
        const b = String(value);
        // Two times on one day may not be equal; a period of whole days may start and end on the same one.
        if (f.type === 'date' ? b < a : b <= a) issue(f.key, `Must be after ${other?.label.toLowerCase() ?? f.after}`);
      }
    }
  });
}

export function toFormValues(fields: RegisterField[], record: Record<string, unknown> | undefined, defaults: Record<string, unknown> = {}): FormValues {
  return Object.fromEntries(fields.map((f) => {
    const v = record?.[f.key] ?? defaults[f.key];
    if (f.type === 'datetime') return [f.key, isoToLocalInput(v as string | undefined)];
    if (f.type === 'multi') return [f.key, Array.isArray(v) ? v : []];
    if (f.type === 'switch') return [f.key, v === true];
    return [f.key, v ?? ''];
  }));
}

/** What is sent: trimmed text, real numbers, UTC times, and null for a field left empty. */
export function toPayload(fields: RegisterField[], values: FormValues): Record<string, unknown> {
  return Object.fromEntries(fields.map((f) => {
    const raw = values[f.key];
    const v = typeof raw === 'string' ? raw.trim() : raw;
    if (f.type === 'switch') return [f.key, v === true];
    if (f.type === 'multi') return [f.key, Array.isArray(v) ? v : []];
    if (empty(v)) return [f.key, null];
    if (f.type === 'number') return [f.key, Number(v)];
    if (f.type === 'datetime') return [f.key, localInputToIso(String(v))];
    return [f.key, v];
  }));
}

export function normalizeRecord(raw: Record<string, unknown>): RegisterRecord {
  const history = Array.isArray(raw.history) ? (raw.history as RegisterRecord['history']) : undefined;
  return { ...raw, id: String(raw.id ?? ''), status: typeof raw.status === 'string' && raw.status ? raw.status : 'UNKNOWN', history };
}
