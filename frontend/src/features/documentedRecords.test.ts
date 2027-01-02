/** The record shapes the backend documents today: every value it sends must be shown, and nothing it leaves out may be made up. */
import { describe, expect, it } from 'vitest';
import { normalizeAudit } from './admin/api';
import { normalizePayrollEvent } from './attendance/api';
import { normalizeCall, overrideMessage } from './calling/api';
import { normalizeDutyRest, normalizeProjection } from './duty-rest/api';
import { countStates, notRated } from './duty-rest/summary';
import { normalizeDashboard } from './reports/api';
import { normalizeSimulation } from './rules/api';
import { type ScheduleLabels, scheduleItems } from './self-service/api';
import { normalizeCandidate } from './vacancies/api';

const rest = (o: object) => normalizeDutyRest({ employeeId: 'E1', eligible: true, minutesWorked: 120, restMinutesRemaining: 0, nextAvailableAt: '2026-12-31T10:00:00Z', status: 'ELIGIBLE', ...o } as never);

describe('duty and rest', () => {
  it('shows the figures sent but does not turn "eligible" into a compliance state', () => {
    const d = rest({});
    expect(d).toMatchObject({ state: 'UNKNOWN', currentDutyMinutes: 120, restMinutesRemaining: 0, projectedAvailableAt: '2026-12-31T10:00:00Z', reportedStatus: 'ELIGIBLE', windows: [] });
    expect(notRated(d)).toBe(true);
  });
  it('gives no count of hard stops when no state is known', () => {
    expect(countStates([rest({})], 'HARD_STOP')).toBeNull();
    expect(countStates([rest({}), rest({ status: 'HARD_STOP' })], 'HARD_STOP')).toBe(1);
    expect(countStates([], 'HARD_STOP')).toBe(0);
  });
  it('takes only a refusal at its word in a projection', () => {
    expect(normalizeProjection({ eligible: true } as never)).toMatchObject({ allowed: null });
    expect(normalizeProjection({ eligible: true } as never).explanation).toMatch(/no limits or rule/);
    expect(normalizeProjection({ eligible: false } as never).allowed).toBe(false);
  });
});

it('reads a candidate\'s position and reason', () => {
  expect(normalizeCandidate({ employeeId: 'E1', position: 4, eligible: false, reason: 'Insufficient rest' } as never, 0)).toMatchObject({ rank: 4, eligible: false, exclusionReasons: ['Insufficient rest'] });
  expect(normalizeCandidate({ employeeId: 'E1', position: 1, eligible: true, reason: 'First out' } as never, 0)).toMatchObject({ exclusionReasons: [], explanation: 'First out' });
});

it('tells a call without attempts from a call whose attempts were not sent', () => {
  expect(normalizeCall({ id: 'C1', assignedEmployeeId: 'E1' } as never)).toMatchObject({ attemptsProvided: false, assignedEmployeeId: 'E1' });
  expect(normalizeCall({ id: 'C1', attempts: [] } as never).attemptsProvided).toBe(true);
});

it('never presents a call ID as an override ID', () => {
  expect(overrideMessage({ id: 'C1', vacancyId: 'V1', mode: 'AUTO' })).not.toContain('C1');
  expect(overrideMessage({ id: 'O1', callId: 'C1' })).toContain('O1');
});

it('reads payroll events, simulations, audit details and dashboard counts', () => {
  expect(normalizePayrollEvent({ id: 'P1', externalEmployeeId: '1001', workDate: '2026-12-28', code: 'REG', minutes: 450 } as never, 0)).toMatchObject({ employeeNumber: '1001', date: '2026-12-28', hours: 7.5 });
  expect(normalizeSimulation({ matchedEvents: 12, notes: ['Replayed'] } as never)).toMatchObject({ matchedEvents: 12, notes: ['Replayed'], violationsAfter: null });
  expect(normalizeAudit({ id: 'A1', occurredAt: 'T', actorId: 'U1', employeeId: 'E1', details: { reason: 'Correction' } } as never)).toMatchObject({ at: 'T', actor: 'U1', employee: 'E1', reason: 'Correction' });
  expect(normalizeDashboard({ openVacancies: 7, activeCalls: 2, pendingLeaveRequests: 3 })).toMatchObject({ activeCalls: 2, pendingLeaveRequests: 3, onDutyCrew: null });
});

it('keeps assignment names that come without times', () => {
  try { scheduleItems({ upcomingAssignments: ['Train 211'] } as never); expect.unreachable(); } catch (e) { expect((e as ScheduleLabels).labels).toEqual(['Train 211']); }
});
