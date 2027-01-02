import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { RoleKey } from '@/types/domain';
import { ROLE_PERMISSIONS, resolvePermissions, type Permission } from './permissions';

export interface SessionUser {
  userId: string;
  name: string;
  email: string;
  roles: RoleKey[];
  activeRole: RoleKey;
  /** Controls what the UI shows. From the backend's permission keys when it returns them, else the role table. The backend authorises every request. */
  permissions: string[];
  permissionsSource: 'backend' | 'role-table';
  /** Permission keys as the backend sent them, kept so that switching role can be worked out again. */
  granted?: string[];
  terminals: string[];
  employeeId?: string;
  provider: 'dev' | 'entra';
  signedInAt: string;
}

export type AuthStatus = 'anonymous' | 'authenticating' | 'authenticated' | 'expired';

interface AuthState {
  status: AuthStatus;
  user: SessionUser | null;
  provider: SessionUser['provider'] | null;
  /** Development access token. Microsoft tokens stay in the MSAL cache and are never copied here. */
  token: string | null;
  error: string | null;
  lastActivity: number;
  setAuthenticating: (provider: SessionUser['provider']) => void;
  setToken: (token: string) => void;
  setUser: (user: SessionUser) => void;
  /** Update a live session without counting as user activity. */
  refreshUser: (user: SessionUser) => void;
  setError: (msg: string) => void;
  switchRole: (role: RoleKey) => void;
  expire: () => void;
  signOutLocal: () => void;
  touch: () => void;
}

export function permissionsForRoles(roles: RoleKey[]) {
  return [...new Set(roles.flatMap((r) => ROLE_PERMISSIONS[r]))];
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      status: 'anonymous',
      user: null,
      provider: null,
      token: null,
      error: null,
      lastActivity: Date.now(),
      setAuthenticating: (provider) => set({ status: 'authenticating', provider, error: null }),
      setToken: (token) => set({ token }),
      setUser: (user) => set({ user, provider: user.provider, status: 'authenticated', error: null, lastActivity: Date.now() }),
      refreshUser: (user) => set({ user }),
      setError: (error) => set({ error, status: 'anonymous' }),
      switchRole: (role) => {
        const u = get().user;
        if (!u || !u.roles.includes(role)) return;
        set({ user: { ...u, activeRole: role, permissions: resolvePermissions(u.granted, role) ?? permissionsForRoles([role]) } });
      },
      expire: () => set({ status: 'expired', token: null }),
      signOutLocal: () => set({ user: null, provider: null, token: null, status: 'anonymous', error: null }),
      touch: () => set({ lastActivity: Date.now() }),
    }),
    {
      name: 'crewrail-session',
      storage: createJSONStorage(() => sessionStorage),
      version: 1,
      // Sessions saved before bearer tokens were introduced cannot be reused.
      migrate: () => ({ user: null, provider: null, token: null, status: 'anonymous' as const }),
      partialize: (s) => ({ user: s.user, provider: s.provider, token: s.token, status: s.status === 'authenticating' ? 'anonymous' : s.status, lastActivity: s.lastActivity }),
    },
  ),
);

export function hasPermission(user: SessionUser | null, perm: Permission | Permission[] | undefined) {
  if (!perm) return true;
  if (!user) return false;
  const list = Array.isArray(perm) ? perm : [perm];
  return list.some((p) => p === 'authenticated' || user.permissions.includes(p));
}

export function usePermission(perm?: Permission | Permission[]) {
  const user = useAuthStore((s) => s.user);
  return hasPermission(user, perm);
}
