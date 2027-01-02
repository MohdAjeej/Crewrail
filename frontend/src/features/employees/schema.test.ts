import { describe, expect, it } from 'vitest';
import { employeeEditSchema, employeeSchema, importRowSchema } from './schema';

const valid = { number: 'ON10001', name: 'Test Person', email: '', phone: '', designation: '', craft: 'Engineer', homeTerminalId: 'T1', joiningDate: '2020-01-01', seniorityDate: '2020-01-01', seniorityRank: 5, status: 'ACTIVE', qualifications: [], primaryChannel: 'SMS', channels: ['SMS'], restrictions: '' };

describe('employee schemas', () => {
  it('accepts a valid employee', () => expect(employeeSchema.safeParse(valid).success).toBe(true));

  it('requires the primary channel to be enabled', () => {
    const r = employeeEditSchema.safeParse({ ...valid, primaryChannel: 'VOICE' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(['primaryChannel']);
  });

  it('rejects rank below 1 and bad email', () => {
    expect(employeeSchema.safeParse({ ...valid, seniorityRank: 0 }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
  });

  it('does not let an edit replace data the backend left out with a default', () => {
    const r = employeeEditSchema.safeParse({ ...valid, homeTerminalId: '', status: 'UNKNOWN', channels: [], restrictionsProvided: false });
    expect(r.error?.issues.map((i) => i.path[0]).sort()).toEqual(['channels', 'homeTerminalId', 'restrictions', 'status']);
    expect(employeeEditSchema.safeParse({ ...valid, restrictionsProvided: false, restrictions: 'NONE' }).success).toBe(true);
    expect(employeeEditSchema.safeParse({ ...valid, restrictionsProvided: true }).success).toBe(true);
  });

  it('does not require fields the create API lacks', () => {
    expect(employeeSchema.safeParse({ ...valid, homeTerminalId: '', joiningDate: '' }).success).toBe(true);
    expect(employeeSchema.safeParse({ ...valid, seniorityRank: '' }).success).toBe(false);
  });

  it('lets an edit save when the backend left seniority out, but not half of it', () => {
    expect(employeeEditSchema.safeParse({ ...valid, seniorityDate: '', seniorityRank: '' }).success).toBe(true);
    expect(employeeEditSchema.safeParse({ ...valid, seniorityDate: '', seniorityRank: 4 }).success).toBe(false);
  });

  it('validates import rows', () => {
    expect(importRowSchema.safeParse({ number: '', name: 'A' }).success).toBe(false);
    expect(importRowSchema.safeParse({ externalId: 'E1', name: 'Test Person' }).success).toBe(false);
    expect(importRowSchema.parse({ number: 'E1', name: 'Test Person', status: 'ACTIVE', craft: 'Engineer' })).toEqual({ externalId: 'E1', name: 'Test Person', status: 'ACTIVE' });
  });
});
