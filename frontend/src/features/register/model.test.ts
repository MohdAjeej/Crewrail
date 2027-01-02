import { describe, expect, it } from 'vitest';
import { buildRegisterSchema, expiryState, normalizeRecord, toFormValues, toPayload } from './model';
import type { RegisterField } from './types';

const fields: RegisterField[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'holder', label: 'Held by', type: 'select' },
  { key: 'employeeId', label: 'Employee', type: 'select', requiredWhen: { key: 'holder', in: ['EMPLOYEE'] } },
  { key: 'days', label: 'Days', type: 'number', min: 1, max: 10 },
  { key: 'issued', label: 'Issued', type: 'date' },
  { key: 'expires', label: 'Expires', type: 'date', after: 'issued' },
  { key: 'startAt', label: 'Starts', type: 'datetime' },
  { key: 'endAt', label: 'Ends', type: 'datetime', after: 'startAt' },
  { key: 'email', label: 'Email', type: 'text', email: true },
  { key: 'tags', label: 'Tags', type: 'multi' },
  { key: 'on', label: 'On', type: 'switch' },
];
const errors = (v: Record<string, unknown>) => {
  const r = buildRegisterSchema(fields).safeParse(toFormValues(fields, { name: 'A', ...v }));
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
};

describe('register validation', () => {
  it('accepts a record with only its required fields', () => expect(errors({})).toEqual({}));
  it('treats blank text as missing', () => expect(errors({ name: '   ' })).toEqual({ name: 'Name is required' }));
  it('requires a field only in the case that needs it', () => {
    expect(errors({ holder: 'EMPLOYEE' })).toEqual({ employeeId: 'Employee is required' });
    expect(errors({ holder: 'ORGANIZATION' })).toEqual({});
  });
  it('checks number limits, including zero', () => {
    expect(errors({ days: 0 }).days).toBe('Must be at least 1');
    expect(errors({ days: 11 }).days).toBe('Must be at most 10');
    expect(errors({ days: 'x' }).days).toBe('Enter a number');
    expect(errors({ days: 5 })).toEqual({});
  });
  it('allows one-day periods but not a time range without length', () => {
    expect(errors({ issued: '2027-01-02', expires: '2027-01-02' })).toEqual({});
    expect(errors({ issued: '2027-01-02', expires: '2027-01-01' }).expires).toBe('Must be after issued');
    const at = '2027-01-02T10:00:00.000Z';
    expect(errors({ startAt: at, endAt: at }).endAt).toBe('Must be after starts');
    expect(errors({ startAt: at, endAt: '2027-01-02T11:00:00.000Z' })).toEqual({});
  });
  it('checks email addresses', () => expect(errors({ email: 'no' }).email).toBe('Enter a valid email address'));
});

describe('register payload', () => {
  it('sends numbers, UTC times, real booleans and null for empty fields', () => {
    const at = '2027-01-02T10:00:00.000Z';
    expect(toPayload(fields, toFormValues(fields, { name: ' A ', days: '3', startAt: at, tags: ['x'], on: true }))).toEqual({
      name: 'A', holder: null, employeeId: null, days: 3, issued: null, expires: null, startAt: at, endAt: null, email: null, tags: ['x'], on: true,
    });
  });
});

it('never invents a status or a history', () => {
  expect(normalizeRecord({ id: 7 })).toMatchObject({ id: '7', status: 'UNKNOWN', history: undefined });
});

it('points out expiry without treating a missing date as expired', () => {
  const today = new Date('2027-01-02T12:00:00');
  expect(expiryState(null, today)).toBeNull();
  expect(expiryState('nonsense', today)).toBeNull();
  expect(expiryState('2027-01-01', today)).toBe('EXPIRED');
  expect(expiryState('2027-01-02', today)).toBe('EXPIRING');
  expect(expiryState('2027-12-31', today)).toBe('VALID');
});
