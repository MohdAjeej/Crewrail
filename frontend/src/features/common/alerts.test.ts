import { describe, expect, it } from 'vitest';
import { DEFAULT_ALERTS } from '@/stores/alerts';
import type { DutyRestStatus, Vacancy } from '@/types/domain';
import { normalizeDutyRest } from '@/features/duty-rest/api';
import { buildAlerts, dutyLevel } from './alerts';

const duty = (p: Partial<DutyRestStatus>) => ({ ...normalizeDutyRest({}), employeeId: 'e1', employeeName: 'A. Example', ...p }) as DutyRestStatus;
const NOW = Date.parse('2027-01-10T12:00:00Z');

describe('duty alerts', () => {
  it('uses the backend state first and says why', () => {
    expect(dutyLevel(duty({ state: 'HARD_STOP', explanation: 'Limit reached' }), DEFAULT_ALERTS)).toEqual({ level: 'HARD_STOP', reason: 'Limit reached' });
  });
  it('alerts at the configured share of any monitoring period', () => {
    const d = duty({ state: 'ON_DUTY', windows: [{ window: '14D', usedMinutes: 80, limitMinutes: 100 }] });
    expect(dutyLevel(d, { ...DEFAULT_ALERTS, limitPercent: 85 })).toBeNull();
    expect(dutyLevel(d, { ...DEFAULT_ALERTS, limitPercent: 80 })?.level).toBe('NEAR');
  });
  it('alerts at the configured minutes before a limit', () => {
    const d = duty({ state: 'ON_DUTY', timeToLimitMinutes: 90 });
    expect(dutyLevel(d, { ...DEFAULT_ALERTS, limitMinutes: 60 })).toBeNull();
    expect(dutyLevel(d, { ...DEFAULT_ALERTS, limitMinutes: 90 })?.level).toBe('NEAR');
  });
  it('never treats missing figures as compliant or as an alert', () => {
    expect(dutyLevel(duty({}), DEFAULT_ALERTS)).toBeNull();
  });
});

describe('buildAlerts', () => {
  const vacancy = (id: string, startAt: string) => ({ id, jobId: 'J1', startAt, status: 'OPEN' }) as Vacancy;
  it('orders critical alerts first and keeps the read state', () => {
    const list = buildAlerts({ duty: [duty({ state: 'WARNING' })], vacancies: [vacancy('v1', '2027-01-10T11:00:00Z'), vacancy('v2', '2027-01-12T00:00:00Z')] }, DEFAULT_ALERTS, ['duty:e1:WARNING'], NOW);
    expect(list.map((a) => [a.id, a.severity, a.read])).toEqual([['vacancy:v1:late', 'CRITICAL', false], ['duty:e1:WARNING', 'WARNING', true]]);
  });
  it('announces an alert again when it gets worse', () => {
    const read = ['duty:e1:NEAR'];
    expect(buildAlerts({ duty: [duty({ state: 'HARD_STOP' })] }, DEFAULT_ALERTS, read, NOW)[0].read).toBe(false);
  });
  it('respects every switch', () => {
    const off = { ...DEFAULT_ALERTS, duty: false, vacancies: false, leave: false, shifts: false };
    expect(buildAlerts({ duty: [duty({ state: 'HARD_STOP' })], vacancies: [vacancy('v1', '2027-01-10T11:00:00Z')] }, off, [], NOW)).toEqual([]);
  });
});
