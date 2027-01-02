import { describe, expect, it } from 'vitest';
import { normalizeDutyRest } from '@/features/duty-rest/api';
import { DEFAULT_ALERTS } from '@/stores/alerts';
import type { AuditEvent, DutyRestStatus, Vacancy } from '@/types/domain';
import { dutyRows, exceptionRows, runOnRows, staffingRows } from './liveRunner';

const rows = [{ craft: 'Conductor', hours: 2, day: '2027-01-04' }, { craft: 'Conductor', hours: 4, day: '2027-01-05' }, { craft: 'Engineer', hours: null, day: null }];

describe('report engine', () => {
  it('filters and limits detail rows but reports the full count', () => {
    expect(runOnRows(rows, { dataset: 'x', columns: ['craft'], filters: [{ field: 'craft', op: 'contains', value: 'cond' }], limit: 1 })).toMatchObject({ columns: ['craft'], rows: [{ craft: 'Conductor' }], total: 2 });
    expect(runOnRows(rows, { dataset: 'x', filters: [{ field: 'day', op: 'gte', value: '2027-01-05' }] }).total).toBe(1);
    expect(runOnRows(rows, { dataset: 'x', filters: [{ field: 'hours', op: 'lt', value: '10' }] }).total).toBe(2);
  });
  it('groups and aggregates, leaving missing values out of totals', () => {
    const by = (aggregation: 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX') => runOnRows(rows, { dataset: 'x', groupBy: 'craft', aggregation, measure: 'hours' }).rows;
    expect(by('COUNT')).toEqual([{ craft: 'Conductor', count: 2 }, { craft: 'Engineer', count: 1 }]);
    expect(by('SUM')).toEqual([{ craft: 'Conductor', hours: 6 }, { craft: 'Engineer', hours: null }]);
    expect(by('AVG')[0].hours).toBe(3);
    expect([by('MIN')[0].hours, by('MAX')[0].hours]).toEqual([2, 4]);
  });
});

describe('exceptions and compliance', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  const duty = (p: Partial<DutyRestStatus>) => ({ ...normalizeDutyRest({}), employeeId: 'e1', employeeName: 'One', ...p }) as DutyRestStatus;
  const v = (id: string, startAt: string) => ({ id, jobId: id, startAt, status: 'OPEN' }) as Vacancy;
  it('lists hard stops, unchecked employees, late and uncoverable vacancies, and overrides', () => {
    const out = exceptionRows({
      duty: [duty({ state: 'HARD_STOP' }), duty({ loadError: 'Broken' }), duty({ state: 'RESTED' })],
      vacancies: [v('v1', '2027-01-10T10:00:00Z'), v('v2', '2027-01-20T10:00:00Z')],
      eligibility: [{ vacancy: v('v2', '2027-01-20T10:00:00Z'), eligible: 0, notStated: 0 }, { vacancy: v('v3', '2027-01-20T10:00:00Z'), eligible: 0, notStated: 2 }],
      overrides: [{ id: 'a1', at: '2027-01-09T00:00:00Z', actor: 'sup', eventType: 'CALL_OVERRIDE_APPROVED', entityId: 'c1' } as AuditEvent],
    }, DEFAULT_ALERTS, now);
    expect(out.map((r) => r.kind)).toEqual(['Hard stop', 'Duty status could not be checked', 'Vacancy past its start', 'No eligible crew', 'Override']);
  });
  it('never shows an unchecked employee as compliant', () => {
    expect(dutyRows([duty({ state: 'UNKNOWN', loadError: 'Broken' })])[0]).toMatchObject({ state: 'Not checked', used24h: null, highestPercent: null });
  });
  it('separates no eligible crew from eligibility that is not stated or not checked', () => {
    expect(staffingRows([{ vacancy: v('a', ''), eligible: 0, notStated: 0 }, { vacancy: v('b', ''), eligible: 0, notStated: 1 }, { vacancy: v('c', ''), eligible: null, notStated: 0 }]).map((r) => r.cover)).toEqual(['No eligible crew', 'Eligibility not stated', 'Could not be checked']);
  });
});
