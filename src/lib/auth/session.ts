import { toast } from 'sonner';
import type { RoleKey } from '@/types/domain';
import { request, setAuthBridge } from '@/lib/api/client';
import { queryClient } from '@/lib/api/query';
import { endpoints } from '@/lib/api/endpoints';
import { useAuthStore, permissionsForRoles, type SessionUser } from './store';
import { mapEntraRoles, ROLES } from './permissions';

interface BackendSession {
  id?: string;
  name?: string;
  email?: string;
  roles?: RoleKey[];
  permissions?: string[];
  terminals?: string[];
  employeeId?: string;
}

/** Ask the backend for authoritative permissions. Falls back to the role table if the endpoint is unavailable. */
async function enrich(user: SessionUser): Promise<SessionUser> {
  try {
    const s = await request<BackendSession>('session.me');
    const roles = s.roles?.length ? s.roles : user.roles;
    return {
      ...user,
      name: s.name || user.name,
      email: s.email || user.email,
      roles,
      activeRole: roles.includes(user.activeRole) ? user.activeRole : roles[0],
      permissions: s.permissions?.length ? s.permissions : user.permissions,
      permissionsSource: s.permissions?.length ? 'backend' : 'role-fallback',
      terminals: s.terminals ?? user.terminals,
      employeeId: s.employeeId ?? user.employeeId,
    };
  } catch {
    return user;
  }
}

export async function devSignIn(role: RoleKey, actorId: string, name: string) {
  const store = useAuthStore.getState();
  store.setAuthenticating();
  const base: SessionUser = {
    actorId,
    name,
    email: `${actorId}@ontc.example`,
    roles: [role],
    activeRole: role,
    permissions: permissionsForRoles([role]),
    permissionsSource: 'role-fallback',
    terminals: [],
    employeeId: role === 'EMPLOYEE' ? actorId : undefined,
    provider: 'dev',
    signedInAt: new Date().toISOString(),
  };
  // Make the actor id available to the session request itself.
  useAuthStore.setState({ user: base });
  const user = await enrich(base);
  store.setUser(user);
  return user;
}

export async function completeEntraSignIn() {
  const { msalHandleRedirect } = await import('./msal');
  const store = useAuthStore.getState();
  store.setAuthenticating();
  const account = await msalHandleRedirect();
  if (!account) {
    store.setError('Sign-in was not completed.');
    return null;
  }
  const claims = (account.idTokenClaims ?? {}) as Record<string, unknown>;
  const roles = mapEntraRoles(claims.roles);
  if (!roles.length) {
    store.setError('NO_ROLE');
    return null;
  }
  const base: SessionUser = {
    actorId: String(claims.oid ?? account.localAccountId),
    name: account.name ?? account.username,
    email: account.username,
    roles,
    activeRole: roles[0],
    permissions: permissionsForRoles(roles),
    permissionsSource: 'role-fallback',
    terminals: [],
    provider: 'entra',
    signedInAt: new Date().toISOString(),
  };
  useAuthStore.setState({ user: base });
  const user = await enrich(base);
  store.setUser(user);
  return user;
}

export async function entraSignIn() {
  const { msalLogin } = await import('./msal');
  await msalLogin();
}

export async function signOut() {
  const provider = useAuthStore.getState().user?.provider;
  queryClient.clear();
  await import('@/lib/offline/snapshots').then((m) => m.clearOfflineData()).catch(() => undefined);
  useAuthStore.getState().signOutLocal();
  if (provider === 'entra') {
    const { msalLogout } = await import('./msal');
    await msalLogout();
  }
}

export function homeFor(role: RoleKey) {
  return ROLES[role].home;
}

let wired = false;
export function wireAuthBridge() {
  if (wired) return;
  wired = true;
  setAuthBridge({
    getAccessToken: async () => {
      const u = useAuthStore.getState().user;
      if (u?.provider !== 'entra') return null;
      const { msalAccessToken } = await import('./msal');
      return msalAccessToken();
    },
    getActorId: () => useAuthStore.getState().user?.actorId ?? null,
    onUnauthorized: () => {
      const s = useAuthStore.getState();
      if (s.status === 'authenticated') s.expire();
    },
    onForbidden: (id) => {
      toast.error('Access denied by the server', { description: `${endpoints[id as keyof typeof endpoints]?.summary ?? id} requires additional permission.` });
    },
  });
}
