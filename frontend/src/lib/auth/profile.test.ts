import { describe, expect, it } from 'vitest';
import { parsePermissions, parseProfile } from './profile';

describe('parseProfile', () => {
  it('reads exact role names as strings or objects, in the root or a nested user', () => {
    expect(parseProfile({ username: 'a@x.test', roles: ['ADMIN'] }).roles).toEqual(['ADMIN']);
    expect(parseProfile({ user: { id: 7, name: 'A', roles: [{ name: 'EMPLOYEE' }] } })).toMatchObject({ userId: '7', name: 'A', roles: ['EMPLOYEE'] });
  });
  it('grants nothing for missing, similar or unknown roles', () => {
    for (const raw of [null, {}, { roles: [] }, { roles: ['admin', 'ROLE_ADMIN', 'CrewRail.Admin'] }]) expect(parseProfile(raw).roles).toEqual([]);
    expect(parseProfile({ roles: ['constructor', 'INTEGRATION'] }).roles).toEqual([]);
    expect(parseProfile({ roles: ['ROLE_ADMIN', 'MANAGER'] })).toMatchObject({ roles: ['MANAGER'], unknownRoles: ['ROLE_ADMIN'] });
  });
  it('knows the administrator by the name the backend uses', () => {
    expect(parseProfile({ roles: ['SYSTEM_ADMIN'] })).toMatchObject({ roles: ['ADMIN'], unknownRoles: [] });
    expect(parseProfile({ roles: ['system_admin'] }).roles).toEqual([]);
  });
  it('keeps the permission keys as sent, and tells an absent list from an empty one', () => {
    expect(parseProfile({ roles: ['MANAGER'], permissions: ['audit.read'] }).permissions).toEqual(['audit.read']);
    expect(parseProfile({ roles: ['MANAGER'] }).permissions).toBeUndefined();
    expect(parsePermissions({ permissions: [] })).toEqual([]);
    expect(parsePermissions(['a.b', 3])).toEqual(['a.b']);
    expect(parsePermissions({ message: 'x' })).toBeUndefined();
  });
});
