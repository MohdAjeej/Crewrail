import { describe, expect, it } from 'vitest';
import { ROLE_PERMISSIONS, ROLE_ORDER, resolvePermissions } from './permissions';
import { hasPermission, permissionsForRoles, type SessionUser } from './store';

const user = (perms: string[]) => ({ permissions: perms }) as SessionUser;

describe('permissions granted by the backend', () => {
  it('replace the role table wherever the backend has a key', () => {
    const p = resolvePermissions(['employees.read', 'crew-calling.execute'], 'SUPERVISOR')!;
    expect(p).toEqual(expect.arrayContaining(['employees:read', 'calls:initiate']));
    for (const withheld of ['rules:read', 'leave:approve', 'calls:override:approve', 'employees:write']) expect(p).not.toContain(withheld);
  });
  it('grant nothing for an empty list or unknown keys beyond what the backend does not govern', () => {
    for (const list of [[], ['everything', 'constructor', 'admin.*']]) {
      const p = resolvePermissions(list, 'ADMIN')!;
      for (const withheld of ['employees:read', 'rules:approve', 'payroll:export', 'audit:read', 'self:write']) expect(p).not.toContain(withheld);
    }
  });
  it('leave the decision to the role table only when no list was sent', () => expect(resolvePermissions(undefined, 'ADMIN')).toBeUndefined());
});

describe('role permissions', () => {
  it('defines all six roles', () => expect(ROLE_ORDER).toHaveLength(6));

  it('keeps employees to self-service only', () => {
    const p = ROLE_PERMISSIONS.EMPLOYEE;
    expect(p).toContain('self:read');
    for (const forbidden of ['employees:read', 'admin:users', 'calls:initiate', 'audit:read', 'pii:view', 'approvals:decide']) expect(p).not.toContain(forbidden);
  });

  it('dispatchers can call but not approve overrides or administer', () => {
    const p = ROLE_PERMISSIONS.DISPATCHER;
    expect(p).toContain('calls:initiate');
    expect(p).not.toContain('calls:override:approve');
    expect(p).not.toContain('admin:roles');
  });

  it('only supervisors/admins can approve overrides', () => {
    const approvers = ROLE_ORDER.filter((r) => ROLE_PERMISSIONS[r].includes('calls:override:approve'));
    expect(approvers.sort()).toEqual(['ADMIN', 'SUPERVISOR']);
  });

  it('nobody but admins manages integrations', () => {
    expect(ROLE_ORDER.filter((r) => ROLE_PERMISSIONS[r].includes('integrations:admin'))).toEqual(['ADMIN']);
  });

  it('unions permissions for multi-role users', () => {
    const p = permissionsForRoles(['EMPLOYEE', 'DISPATCHER']);
    expect(p).toContain('self:read');
    expect(p).toContain('calls:initiate');
    expect(new Set(p).size).toBe(p.length);
  });

  it('hasPermission handles any-of lists and anonymous users', () => {
    expect(hasPermission(null, 'self:read')).toBe(false);
    expect(hasPermission(user(['a:b']), undefined)).toBe(true);
    expect(hasPermission(user(['reports:read']), ['admin:users', 'reports:read'])).toBe(true);
    expect(hasPermission(user(['reports:read']), 'admin:users')).toBe(false);
  });
});
