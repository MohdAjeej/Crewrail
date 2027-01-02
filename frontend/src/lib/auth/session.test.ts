import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', async (original) => ({ ...(await original<object>()), request }));
vi.mock('@/lib/env', async (original) => ({ ...(await original<object>()), DEV_LOGIN_ENABLED: true }));
const { devSignIn } = await import('./session');
const { useAuthStore } = await import('./store');

const backend = (replies: Record<string, unknown>) => request.mockImplementation(async (id: string) => {
  const r = { 'auth.devLogin': { accessToken: 't' }, ...replies }[id];
  if (r instanceof Error) throw r;
  return r;
});
const asked = (id: string) => request.mock.calls.filter((c) => c[0] === id);
beforeEach(() => { request.mockReset(); useAuthStore.getState().signOutLocal(); });

describe('loading the signed-in user', () => {
  it('asks for permissions once, only when /me has none', async () => {
    backend({ 'auth.me': { id: 'u', roles: ['DISPATCHER'] }, 'auth.permissions': { permissions: ['vacancies.read'] } });
    const u = await devSignIn('DISPATCHER', 'd', 'D');
    expect(asked('auth.permissions')).toHaveLength(1);
    expect(u?.permissionsSource).toBe('backend');
    expect(u?.permissions).toContain('vacancies:read');
    expect(u?.permissions).not.toContain('calls:initiate');
    request.mockClear();
    backend({ 'auth.me': { id: 'u', roles: ['DISPATCHER'], permissions: ['vacancies.read'] } });
    await devSignIn('DISPATCHER', 'd', 'D');
    expect(asked('auth.permissions')).toHaveLength(0);
  });
  it('sends the backend\'s name for the administrator role', async () => {
    backend({ 'auth.me': { id: 'u', roles: ['SYSTEM_ADMIN'] }, 'auth.permissions': { permissions: ['audit.read'] } });
    expect((await devSignIn('ADMIN', 'a', 'A'))?.activeRole).toBe('ADMIN');
    expect(asked('auth.devLogin')[0][1]).toMatchObject({ body: { roles: ['SYSTEM_ADMIN'] } });
  });
  it('signs nobody in without a recognised role, or when the token is refused', async () => {
    backend({ 'auth.me': { id: 'u', roles: [] } });
    expect(await devSignIn('ADMIN', 'a', 'A')).toBeNull();
    backend({ 'auth.me': { id: 'u', roles: ['MANAGER'] }, 'auth.permissions': new ApiError('x', { kind: 'unauthorized' }) });
    expect(await devSignIn('MANAGER', 'm', 'M')).toBeNull();
    expect(useAuthStore.getState().status).not.toBe('authenticated');
  });
  it('uses the role table, and says so, when the permission list cannot be loaded', async () => {
    backend({ 'auth.me': { id: 'u', roles: ['MANAGER'] }, 'auth.permissions': new ApiError('x', { kind: 'server' }) });
    expect((await devSignIn('MANAGER', 'm', 'M'))?.permissionsSource).toBe('role-table');
  });
});
