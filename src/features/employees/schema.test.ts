import { describe, expect, it } from 'vitest';
import { employeeEditSchema, employeeSchema, importRowSchema } from './schema';

const valid = { number: 'ON10001', name: 'Test Person', email: '', phone: '', designation: '', craft: 'Engineer', homeTerminalId: 'T1', joiningDate: '2020-01-01', seniorityDate: '2020-01-01', seniorityRank: 5, status: 'ACTIVE', qualifications: [], primaryChannel: 'SMS', channels: ['SMS'], restrictions: '' };

describe('employee schemas', () => {
  it('accepts a valid employee', () => expect(employeeSchema.safeParse(valid).success).toBe(true));

  it('requires the primary channel to be enabled', () => {
    const r = employeeSchema.safeParse({ ...valid, primaryChannel: 'VOICE' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(['primaryChannel']);
  });

  it('rejects rank below 1 and bad email', () => {
    expect(employeeSchema.safeParse({ ...valid, seniorityRank: 0 }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
  });

  it('requires an effective date and reason for audited edits', () => {
    const r = employeeEditSchema.safeParse({ ...valid, reason: 'abc' });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path[0]).sort()).toEqual(['effectiveFrom', 'reason']);
    expect(employeeEditSchema.safeParse({ ...valid, effectiveFrom: '2026-12-01', reason: 'Promotion confirmed' }).success).toBe(true);
  });

  it('validates import rows', () => {
    expect(importRowSchema.safeParse({ number: '', name: 'A' }).success).toBe(false);
  });
});
