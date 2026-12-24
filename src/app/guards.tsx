import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, hasPermission } from '@/lib/auth/store';
import type { Permission } from '@/lib/auth/permissions';
import { ROLES } from '@/lib/auth/permissions';
import { AccessDeniedPage } from '@/features/auth/pages/StatusPages';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user } = useAuthStore();
  const loc = useLocation();
  if (status === 'expired') return <Navigate to="/session-expired" replace state={{ from: loc.pathname }} />;
  if (status !== 'authenticated' || !user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  return <>{children}</>;
}

/** Route-level permission gate. Rendering is blocked client-side; the backend still enforces on every call. */
export function RequirePermission({ permission, children }: { permission?: Permission | Permission[]; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!hasPermission(user, permission)) return <AccessDeniedPage inline />;
  return <>{children}</>;
}

export function RoleHome() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLES[user.activeRole].home} replace />;
}
