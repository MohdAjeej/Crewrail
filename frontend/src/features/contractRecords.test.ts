/** Records in the shape of the current collection: read correctly, written back unchanged, and never filled in with guesses. */
import { describe, expect, it } from 'vitest';
import { bidPayload, contactPreferencesText, restrictionsText } from '@/lib/api/payloads';
import type { Train } from '@/types/domain';
import { parseRoleGrants } from './admin/api';
import { normalizeOverride, overrideMessage } from './calling/api';
import { normalizeDutyDay } from './duty-rest/history';
import { normalizeEmployee, normalizeHistory, parseContactPreferences, parseRestrictions } from './employees/api';
import { normalizeJob, normalizeTrain, normalizeYard, trainRoute } from './master-data/api';
import { mergeLeave } from './reports/liveRunner';
import { normalizeRule, normalizeSchema } from './rules/api';
import { assignmentLabel, normalizeAssignment, normalizeValidation, passed } from './scheduling/api';
import { normalizeMyQualification } from './self-service/api';
import type { LeaveRequest } from '@/types/domain';

describe('contact preferences and restrictions', () => {
  it('survive a round trip as text', () => {
    for (const s of ['SMS,EMAIL', 'VOICE', 'EMAIL,SMS,VOICE']) expect(contactPreferencesText(parseContactPreferences(s)!)).toBe(s);
    for (const s of ['NONE', 'No night work', 'No night work; Light duty']) expect(restrictionsText(parseRestrictions(s))).toBe(s);
  });
  it('put the primary channel first, once', () => expect(contactPreferencesText({ primary: 'EMAIL', channels: ['SMS', 'EMAIL', 'SMS'] })).toBe('EMAIL,SMS'));
  it('tell "no restrictions" from "not sent"', () => {
    expect(normalizeEmployee({ restrictions: 'NONE' })).toMatchObject({ restrictions: [], restrictionsProvided: true });
    for (const o of [{}, { restrictions: null }, { restrictions: ' ' }]) expect(normalizeEmployee(o).restrictionsProvided).toBe(false);
    expect(parseContactPreferences('')).toBeUndefined();
  });
});

describe('assignment validation', () => {
  it('passes only on an explicit yes without conflicts', () => {
    expect(passed(normalizeValidation({ valid: true, conflicts: [] }))).toBe(true);
    for (const r of [null, undefined, '', {}, { valid: 'true' }, { valid: null }, { valid: false }, { valid: true, conflicts: ['Insufficient rest'] }, []]) expect(passed(normalizeValidation(r))).toBe(false);
    expect(passed(null)).toBe(false);
  });
});

describe('assignments', () => {
  it('read startAt and endAt and mark unknown kinds and states', () => {
    expect(normalizeAssignment({ id: 'a', jobId: 'j', startAt: 'S', endAt: 'E', kind: 'REGULAR' })).toMatchObject({ start: 'S', end: 'E', kind: 'REGULAR', status: 'UNKNOWN', employeeId: null });
    expect(normalizeAssignment({ id: 'a', kind: 'X' as never }).kind).toBe('UNKNOWN');
  });
  it('have a label without gaps', () => expect(assignmentLabel(normalizeAssignment({ id: 'a', jobId: 'J7' }), undefined, 'Avery')).toBe('J7 · Avery'));
});

describe('master data', () => {
  it('reads contract records that lack the older fields', () => {
    expect(normalizeJob({ id: 'j', code: 'J', name: 'N', craft: 'Engineer', terminalId: 't' })).toMatchObject({ type: 'UNKNOWN', positions: [], durationMinutes: null, status: 'UNKNOWN' });
    expect(normalizeTrain({ id: 't', number: 414 as never })).toMatchObject({ number: '414', status: 'UNKNOWN', daysOfOperation: [] });
    expect(normalizeYard({ id: 'y', code: 'Y' }).tracks ?? null).toBeNull();
  });
  it('names the terminals of a train', () => {
    const t = normalizeTrain({ id: 't', originTerminalId: 'A' }) as Train;
    expect(trainRoute(t, (id) => `T-${id}`)).toBe('T-A → —');
  });
});

describe('overrides', () => {
  it('use overrideId, never the call ID', () => {
    expect(normalizeOverride({ overrideId: 'O1', id: 'X', callId: 'C1', employeeId: 'E1' })).toMatchObject({ id: 'O1', callId: 'C1', status: 'PENDING' });
    expect(overrideMessage({ overrideId: 'O1', callId: 'C1', vacancyId: 'V1' })).toContain('O1');
    expect(overrideMessage({ overrideId: 'O1' })).not.toContain('C1');
  });
});

describe('rules', () => {
  it('read BLOCK and a condition stored as JSON text', () => {
    expect(normalizeRule({ id: 'r', type: 'MAX_DUTY', outcome: 'BLOCK', condition: '{"maxHours":12}' as never })).toMatchObject({ outcome: 'BLOCK', condition: { maxHours: 12 }, status: 'UNKNOWN' });
    expect(normalizeRule({ condition: 'free text' as never }).condition).toEqual({ condition: 'free text' });
  });
  it('offer no rule types when the schema has none', () => { for (const r of [null, {}, 'x', { title: 'Rule' }]) expect(normalizeSchema(r).types).toEqual([]); });
});

it('reads employee history and duty days under the usual names, leaving the rest blank', () => {
  expect(normalizeHistory({ field: 'craft', previousValue: 'A', newValue: 'B', actorId: 'u', effectiveFrom: 'D' }, 0)).toMatchObject({ id: '0', previous: 'A', next: 'B', changedBy: 'u', effectiveFrom: 'D' });
  expect(normalizeHistory({}, 2)).toMatchObject({ field: 'Change', previous: '—', changedBy: 'Not provided' });
  expect(normalizeDutyDay({ onDuty: '2027-01-01T06:00:00Z', offDuty: '2027-01-01T14:00:00Z' }, 0)).toMatchObject({ date: '2027-01-01', dutyMinutes: 480, restMinutes: null, state: 'UNKNOWN' });
  expect(normalizeDutyDay({ date: '2027-01-01' }, 0).dutyMinutes).toBeNull();
});

it('does not say a qualification never expires when no expiry was sent', () => {
  expect(normalizeMyQualification('LOCO_ENG', 0)).toMatchObject({ code: 'LOCO_ENG', expiryProvided: false, verification: 'UNKNOWN' });
  expect(normalizeMyQualification({ code: 'X', expiresOn: null }, 0).expiryProvided).toBe(true);
});

it('reads the role list as a map or a list', () => {
  const want = [{ role: 'MANAGER', permissions: ['audit.read'] }];
  for (const raw of [{ MANAGER: ['audit.read'] }, { roles: { MANAGER: { permissions: ['audit.read'] } } }, [{ name: 'MANAGER', permissions: ['audit.read'] }]]) expect(parseRoleGrants(raw)).toEqual(want);
  expect(parseRoleGrants(null)).toEqual([]);
});

it('lists a leave request once, in its latest state', () => {
  const l = (id: string, status: string) => ({ id, status }) as LeaveRequest;
  expect(mergeLeave([l('1', 'PENDING'), l('2', 'PENDING')], [l('1', 'APPROVED')]).map((x) => x.status)).toEqual(['APPROVED', 'PENDING']);
});

it('sends a bid as ranked job IDs (earlier contract)', () => expect(bidPayload(['j2', 'j1'])).toEqual({ rankedJobIds: ['j2', 'j1'] }));
