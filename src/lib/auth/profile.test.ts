import { describe, expect, it } from 'vitest';
import { parseProfile } from './profile';

describe('parseProfile', () => {
  it('reads exact role names as strings or objects, in the root or a nested user', () => {
    expect(parseProfile({ username: 'a@x.test', roles: ['ADMIN'] }).roles).toEqual(['ADMIN']);
    expect(parseProfile({ user: { id: 7, name: 'A', roles: [{ name: 'EMPLOYEE' }] } })).toMatchObject({ userId: '7', name: 'A', roles: ['EMPLOYEE'] });
  });
  it('grants nothing for missing, similar or unknown roles', () => {
    for (const raw of [null, {}, { roles: [] }, { roles: ['admin', 'ROLE_ADMIN', 'CrewRail.Admin'] }]) expect(parseProfile(raw).roles).toEqual([]);
    expect(parseProfile({ roles: ['ROLE_ADMIN', 'MANAGER'] })).toMatchObject({ roles: ['MANAGER'], unknownRoles: ['ROLE_ADMIN'] });
  });
});
