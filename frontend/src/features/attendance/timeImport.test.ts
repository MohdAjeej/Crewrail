import { describe, expect, it } from 'vitest';
import { normalizePayrollEvent } from './api';
import { checkTimeRows, parseTime } from './timeImport';

const staff = [{ id: 'e1', number: 'E1001', name: 'One' }, { id: 'e2', number: 'E1002', name: 'Two' }];
const now = Date.parse('2027-02-01T00:00:00Z');
const row = (employee: string, onDuty: string, offDuty: string) => ({ employee, onDuty, offDuty });

describe('time import', () => {
  it('reads local railway time and ISO times with an offset', () => {
    expect(parseTime('2027-01-04 07:00')).toBe('2027-01-04T12:00:00.000Z');
    expect(parseTime('2027-01-04T07:00:00-05:00')).toBe('2027-01-04T12:00:00.000Z');
    expect(['', '04/01/2027 07:00', '2027-02-30 07:00', '2027-03-14 02:30'].map(parseTime)).toEqual([null, null, null, null]);
  });
  it('matches employees by ID or number', () => {
    const [a, b, c] = checkTimeRows([row('e1001', '2027-01-04 07:00', '2027-01-04 15:00'), row('e2', '2027-01-04 07:00', '2027-01-04 15:00'), row('E9', '2027-01-04 07:00', '2027-01-04 15:00')], staff, now);
    expect([a.employeeId, b.employeeId, c.errors]).toEqual(['e1', 'e2', ['Employee not found']]);
  });
  it('rejects reversed, future and overlapping times, but not back-to-back ones', () => {
    const rows = checkTimeRows([
      row('e1', '2027-01-04 15:00', '2027-01-04 07:00'),
      row('e1', '2027-03-01 07:00', '2027-03-01 08:00'),
      row('e2', '2027-01-04 07:00', '2027-01-04 15:00'), row('e2', '2027-01-04 14:00', '2027-01-04 16:00'),
      row('e2', '2027-01-04 16:00', '2027-01-04 18:00'),
    ], staff, now);
    expect(rows.map((r) => r.errors)).toEqual([['Off duty must be after on duty'], ['Off-duty time is in the future'], ['Overlaps row 5'], ['Overlaps row 4'], []]);
  });
  it('does not turn missing payroll hours into zero', () => {
    expect(normalizePayrollEvent({ employeeId: 'e1', date: '2027-01-04' }, 0)).toMatchObject({ employeeNumber: 'e1', hours: null, miles: null });
  });
});
