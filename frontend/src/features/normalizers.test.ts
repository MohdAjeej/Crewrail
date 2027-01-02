/** The backend's response fields are unconfirmed. Missing data must never look safe, eligible, compliant or zero. */
import { describe, expect, it } from 'vitest';
import { normalizeEmployee, normalizeImportResult } from './employees/api';
import { normalizeBoard } from './boards/api';
import { normalizeCandidate, normalizeVacancy } from './vacancies/api';
import { normalizeDutyRest, normalizeProjection } from './duty-rest/api';
import { normalizeCall } from './calling/api';
import { normalizeRule, normalizeSimulation } from './rules/api';
import { normalizeAnalytics, normalizeDashboard } from './reports/api';
import { normalizeLeave } from './leave/api';

describe('missing backend data', () => {
  it('is unknown rather than rested or allowed', () => {
    const d = normalizeDutyRest({ employeeId: 'E1' });
    expect(d.state).toBe('UNKNOWN');
    expect([d.remainingDutyMinutes, d.currentDutyMinutes, d.evaluatedAt]).toEqual([null, null, null]);
    expect(normalizeProjection({}).allowed).toBeNull();
  });
  it('is unknown rather than eligible, available or active', () => {
    expect(normalizeCandidate({ employeeId: 'E1' }, 0).eligible).toBeNull();
    expect(normalizeEmployee({ id: 'E1' })).toMatchObject({ status: 'UNKNOWN', availability: 'UNKNOWN', seniorityRank: null });
    expect(normalizeVacancy({ id: 'V1' }).status).toBe('UNKNOWN');
    expect(normalizeCall({ id: 'C1' }).status).toBe('UNKNOWN');
    expect(normalizeRule({ id: 'R1' })).toMatchObject({ status: 'UNKNOWN', version: null });
    expect(normalizeLeave({ id: 'L1' }).status).toBe('UNKNOWN');
    expect(normalizeBoard({ id: 'B1', members: [{ employeeId: 'E1' }] } as never).members[0]).toMatchObject({ availability: 'UNKNOWN', restStatus: 'UNKNOWN' });
  });
  it('is null rather than zero in figures', () => {
    expect(Object.entries(normalizeDashboard({})).filter(([, v]) => v === 0)).toEqual([]);
    expect(normalizeDashboard({ openVacancies: 0 }).openVacancies).toBe(0);
    expect(normalizeAnalytics({}).overtime).toEqual([]);
    expect(normalizeSimulation(null).violationsAfter).toBeNull();
  });
});

describe('import result', () => {
  it('reports rejections and never invents counts', () => {
    expect(normalizeImportResult({ processed: 2, rejected: 1, errors: [{ row: 3, message: 'Duplicate' }] })).toEqual({ processed: 2, rejected: 1, errors: ['Row 3: Duplicate'] });
    expect(normalizeImportResult({ rejected: [{ externalId: 'E9', reason: 'Bad status' }] })).toEqual({ processed: null, rejected: 1, errors: ['E9: Bad status'] });
    expect(normalizeImportResult(undefined)).toEqual({ processed: null, rejected: null, errors: [] });
  });
});

it('keeps only unique, valid duty windows without inventing a period or limit', () => {
  const valid = { window: '24H', usedMinutes: 610, limitMinutes: 600 } as const;
  const windows = [valid, null, { ...valid, window: 'OTHER' },
    { ...valid, window: '28D', limitMinutes: 0 },
    { ...valid, window: '7D' }, { ...valid, window: '7D', usedMinutes: 20 }];
  expect(normalizeDutyRest({ windows } as unknown as Parameters<typeof normalizeDutyRest>[0]).windows).toEqual([valid]);
});
