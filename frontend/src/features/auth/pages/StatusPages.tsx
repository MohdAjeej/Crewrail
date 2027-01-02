import { useEffect, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Clock, Lock, Loader2, LogOut, MapPinOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/app/shell/Brand';
import { completeEntraSignIn, signOut } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import { ROLES } from '@/lib/auth/permissions';

function Frame({ icon, title, children, tone = 'primary' }: { icon: ReactNode; title: string; children: ReactNode; tone?: 'primary' | 'danger' | 'warning' }) {
  const ring = tone === 'danger' ? 'bg-destructive/10 text-destructive' : tone === 'warning' ? 'bg-warning/15 text-amber-600' : 'bg-primary/10 text-primary';
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <LogoMark className="mb-8 h-10 w-10" />
      <div className={`flex h-14 w-14 items-center justify-center rounded-full ${ring} [&_svg]:h-7 [&_svg]:w-7`}>{icon}</div>
      <h1 className="mt-4 text-xl font-semibold">{title}</h1>
      <div className="mt-2 max-w-md text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

export function AuthLoading({ label = 'Signing you in…' }: { label?: string }) {
  return (
    <Frame icon={<Loader2 className="animate-spin" />} title={label}>
      Verifying your identity with Microsoft Entra ID and loading your CrewRail permissions.
    </Frame>
  );
}

export function AuthCallbackPage() {
  const nav = useNavigate();
  useEffect(() => {
    completeEntraSignIn().then((u) => nav(u ? ROLES[u.activeRole].home : '/login', { replace: true }));
  }, [nav]);
  return <AuthLoading />;
}

export function AccessDeniedPage({ inline }: { inline?: boolean }) {
  const user = useAuthStore((s) => s.user);
  const body = (
    <>
      <p>You don’t have permission to open this page. If you need access, ask a CrewRail administrator to update your role.</p>
      <div className="mt-5 flex justify-center gap-2">
        <Button asChild variant="outline"><Link to={user ? ROLES[user.activeRole].home : '/login'}>Go to my dashboard</Link></Button>
      </div>
    </>
  );
  if (inline)
    return (
      <div className="flex flex-col items-center py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><Lock className="h-6 w-6" /></div>
        <h1 className="mt-3 text-lg font-semibold">Access denied</h1>
        <div className="mt-1 max-w-md text-sm text-muted-foreground">{body}</div>
      </div>
    );
  return <Frame icon={<Lock />} title="Access denied" tone="danger">{body}</Frame>;
}

export function SessionExpiredPage() {
  const nav = useNavigate();
  return (
    <Frame icon={<Clock />} title="Your session has expired" tone="warning">
      <p>For security, CrewRail signs you out after a period of inactivity or when your sign-in token expires. Unsaved changes may have been lost.</p>
      <Button className="mt-5" onClick={async () => { await signOut(); nav('/login', { replace: true }); }}>Sign in again</Button>
    </Frame>
  );
}

export function LogoutPage() {
  const status = useAuthStore((s) => s.status);
  useEffect(() => {
    void signOut();
  }, []);
  if (status === 'anonymous') return <Navigate to="/login" replace />;
  return <Frame icon={<LogOut />} title="Signing out…">Clearing your session and cached data.</Frame>;
}

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground"><MapPinOff className="h-6 w-6" /></div>
      <p className="mt-3 text-sm font-semibold text-primary">404</p>
      <h1 className="text-lg font-semibold">This track doesn’t exist</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">The page you’re looking for was moved or never existed.</p>
      <Button asChild className="mt-4" variant="outline"><Link to="/">Back to dashboard</Link></Button>
    </div>
  );
}
