import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { RoleKey } from '@/types/domain';
import { ROLE_PERMISSIONS, type Permission } from './permissions';

export interface SessionUser {
  actorId: string;
  name: string;
  email: string;
  roles: RoleKey[];
  activeRole: RoleKey;
  /** Effective permissions. From backend session endpoint when available, else role fallback. */
  permissions: string[];
  permissionsSource: 'backend' | 'role-fallback';
  terminals: string[];
  employeeId?: string;
  provider: 'dev' | 'entra';
  signedInAt: string;
}

export type AuthStatus = 'anonymous' | 'authenticating' | 'authenticated' | 'expired';

interface AuthState {
  status: AuthStatus;
  user: SessionUser | null;
  error: string | null;
  lastActivity: number;
  setAuthenticating: () => void;
  setUser: (user: SessionUser) => void;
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
      error: null,
      lastActivity: Date.now(),
      setAuthenticating: () => set({ status: 'authenticating', error: null }),
      setUser: (user) => set({ user, status: 'authenticated', error: null, lastActivity: Date.now() }),
      setError: (error) => set({ error, status: 'anonymous' }),
      switchRole: (role) => {
        const u = get().user;
        if (!u || !u.roles.includes(role)) return;
        set({ user: { ...u, activeRole: role, permissions: u.permissionsSource === 'backend' ? u.permissions : permissionsForRoles([role]) } });
      },
      expire: () => set({ status: 'expired' }),
      signOutLocal: () => set({ user: null, status: 'anonymous', error: null }),
      touch: () => set({ lastActivity: Date.now() }),
    }),
    {
      name: 'crewrail-session',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ user: s.user, status: s.status === 'authenticating' ? 'anonymous' : s.status, lastActivity: s.lastActivity }),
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
