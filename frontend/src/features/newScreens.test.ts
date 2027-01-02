import { describe, expect, it } from 'vitest';
import { channelErrors, type Channel } from './admin/channels';
import { isDutyRule } from './duty-rest/components/ConfiguredLimits';
import { criteriaOrder, moveCriterion } from './leave/allocation';
import { recordLeaveSchema } from './leave/components/RecordLeaveDialog';
import { normalizeImpact } from './operations/EventImpact';
import { normalizeValidation } from './rules/validation';
import { safeDownloadUrl } from './service/downloadUrl';
import { normalizeServiceInfo } from './service/model';

describe('service information', () => {
  it('keeps missing facts missing', () => {
    const d = normalizeServiceInfo(null);
    expect(d.availability).toEqual({ targetPercent: null, last30DaysPercent: null, maintenanceWindow: null });
    expect(d.recovery.rpo).toBeNull();
    expect(d.components).toEqual([]);
  });
  it('shows a component without a status as unknown, not as working', () => {
    expect(normalizeServiceInfo({ components: [{ name: 'API' }] }).components[0].status).toBe('UNKNOWN');
  });
});

it('follows only safe download links', () => {
  const origin = 'https://crewrail.example.test';
  expect(safeDownloadUrl('https://files.example.test/a.zip', origin)).toBe('https://files.example.test/a.zip');
  expect(safeDownloadUrl('/files/a.zip', origin)).toBe(`${origin}/files/a.zip`);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'http://files.example.test/a.zip', '', null, 5]) expect(safeDownloadUrl(bad, origin)).toBeNull();
});

it('validates channel settings', () => {
  const ok: Channel = { channel: 'EMAIL', enabled: true, sender: 'a@example.test', retries: 0, retryMinutes: 5, respectQuietHours: true };
  expect(Object.values(channelErrors(ok)).some(Boolean)).toBe(false);
  expect(channelErrors({ ...ok, sender: 'x' }).sender).toMatch(/valid email/);
  expect(channelErrors({ ...ok, channel: 'SMS', sender: ' ' }).sender).toMatch(/required/);
  expect(channelErrors({ ...ok, channel: 'IN_APP', sender: '' }).sender).toBeUndefined();
  expect(channelErrors({ ...ok, retries: NaN }).retries).toBeTruthy();
});

describe('rule conflict check', () => {
  it('never reports an unclear answer as valid', () => {
    const r = normalizeValidation({});
    expect(r.valid).toBeNull();
    expect(r.warnings).toHaveLength(1);
  });
  it('reads conflicts', () => expect(normalizeValidation({ valid: false, conflicts: [{ ruleId: 'R1', message: 'Overlap' }] }).conflicts).toEqual([{ ruleId: 'R1', ruleName: '', message: 'Overlap' }]));
});

it('orders allocation criteria and adds unsaved ones switched off', () => {
  const list = criteriaOrder([{ key: 'TERMINAL', enabled: true }, { key: 'TERMINAL', enabled: false }]);
  expect(list[0]).toEqual({ key: 'TERMINAL', enabled: true });
  expect(list).toHaveLength(5);
  expect(list.slice(1).every((c) => !c.enabled)).toBe(true);
  expect(moveCriterion(list, 0, 1)[1].key).toBe('TERMINAL');
  expect(moveCriterion(list, 0, -1)).toBe(list);
});

it('recognises duty and rest rules without a category', () => {
  expect(isDutyRule({ category: 'UNKNOWN', type: 'MAX_DUTY' })).toBe(true);
  expect(isDutyRule({ category: 'REST_PERIOD', type: 'X' })).toBe(true);
  expect(isDutyRule({ category: 'MILEAGE', type: 'MILES' })).toBe(false);
});

it('accepts past leave but not a reversed period', () => {
  const v = { employeeId: 'e1', type: 'SICK', from: '2026-12-01T08:00', to: '2026-12-01T16:00', note: 'Called in sick' };
  expect(recordLeaveSchema.safeParse(v).success).toBe(true);
  expect(recordLeaveSchema.safeParse({ ...v, to: '2026-12-01T07:00' }).success).toBe(false);
});

it('tolerates an incomplete impact answer', () => expect(normalizeImpact(null)).toEqual({ assignments: [], crew: [], vacancyIds: [] }));
