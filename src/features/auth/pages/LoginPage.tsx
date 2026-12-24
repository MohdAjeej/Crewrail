import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, Loader2, ArrowRight, Info, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/common/Form';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/lib/auth/store';
import { ROLE_ORDER, ROLES } from '@/lib/auth/permissions';
import { devSignIn, entraSignIn } from '@/lib/auth/session';
import { env, entraConfigured } from '@/lib/env';
import { cn } from '@/lib/utils';
import type { RoleKey } from '@/types/domain';
import { Brand, LogoMark } from '@/app/shell/Brand';
import { RailwayArt } from './RailwayArt';

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 21 21" className="h-4 w-4" aria-hidden>
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

export function LoginPage() {
  const { status, user, error } = useAuthStore();
  const loc = useLocation();
  const nav = useNavigate();
  const [role, setRole] = useState<RoleKey>('DISPATCHER');
  const [actorId, setActorId] = useState(ROLES.DISPATCHER.actorId);
  const [msLoading, setMsLoading] = useState(false);
  const [devLoading, setDevLoading] = useState(false);
  const from = (loc.state as { from?: string } | null)?.from;

  if (status === 'authenticated' && user) return <Navigate to={from && from !== '/' ? from : ROLES[user.activeRole].home} replace />;

  const pickRole = (r: RoleKey) => {
    setRole(r);
    setActorId(ROLES[r].actorId);
  };
  const devLogin = async () => {
    setDevLoading(true);
    try {
      const u = await devSignIn(role, actorId.trim() || ROLES[role].actorId, ROLES[role].sampleName);
      nav(from && from !== '/' ? from : ROLES[u.activeRole].home, { replace: true });
    } finally {
      setDevLoading(false);
    }
  };
  const msLogin = async () => {
    setMsLoading(true);
    try {
      await entraSignIn();
    } catch (e) {
      useAuthStore.getState().setError(e instanceof Error ? e.message : 'Sign-in failed');
      setMsLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy lg:block">
        <RailwayArt className="absolute inset-0 h-full w-full" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Brand light />
          <div className="max-w-md">
            <Badge tone="cyan" className="mb-4 border-cyan/30 bg-cyan/10">Crew & workforce management</Badge>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight">The right crew, on the right train, on time.</h1>
            <p className="mt-3 text-sm text-slate-300">Crew boards, calling, scheduling and duty &amp; rest compliance for Ontario Northland operations from North Bay to Moosonee.</p>
            <ul className="mt-6 grid grid-cols-2 gap-3 text-xs text-slate-300">
              {['Live dispatcher control room', 'Backend-governed compliance', 'Automated & supervised calling', 'Employee self-service'].map((t) => (
                <li key={t} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-cyan" /> {t}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-400">Ontario Northland Transportation Commission · Developed by O2i–IRUS Software Corporation</p>
        </div>
      </div>

      <div className="flex flex-col justify-center bg-background px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="h-10 w-10" />
            <div>
              <p className="text-lg font-bold">CrewRail</p>
              <p className="text-xs text-muted-foreground">Ontario Northland Transportation Commission</p>
            </div>
          </div>
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use your ONTC Microsoft account. Multi-factor authentication is enforced by Microsoft Entra ID.</p>

          {error && (
            <div role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error === 'NO_ROLE' ? 'Your account is not assigned a CrewRail role. Contact your system administrator.' : error}
            </div>
          )}

          <Button size="lg" variant="navy" className="mt-6 w-full" onClick={msLogin} disabled={!entraConfigured || msLoading} aria-describedby={!entraConfigured ? 'entra-hint' : undefined}>
            {msLoading ? <Loader2 className="animate-spin" /> : <MicrosoftLogo />}
            {msLoading ? 'Redirecting to Microsoft…' : 'Sign in with Microsoft'}
          </Button>
          {!entraConfigured && (
            <p id="entra-hint" className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Microsoft Entra ID is not configured for this environment (set VITE_ENTRA_CLIENT_ID and VITE_ENTRA_TENANT_ID).
            </p>
          )}

          {env.authMode === 'dev' && (
            <div className="mt-8">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                <span className="flex items-center gap-1"><KeyRound className="h-3 w-3" /> Development sign-in</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                The backend currently identifies users via the <code className="rounded bg-muted px-1">X-Actor-Id</code> header. Choose a workspace to explore; this option is disabled when <code className="rounded bg-muted px-1">VITE_AUTH_MODE=msal</code>.
              </p>
              <fieldset className="mt-3">
                <legend className="sr-only">Workspace role</legend>
                <div className="grid grid-cols-2 gap-2">
                  {ROLE_ORDER.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => pickRole(r)}
                      aria-pressed={role === r}
                      className={cn('rounded-lg border bg-card p-2.5 text-left transition-colors hover:border-primary/50', role === r && 'border-primary ring-1 ring-primary')}
                    >
                      <p className="text-sm font-medium">{ROLES[r].label}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{ROLES[r].description}</p>
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field label="Actor ID" hint="Sent as X-Actor-Id. For employees use an employee id, e.g. emp-0001." className="mt-3">
                <Input value={actorId} onChange={(e) => setActorId(e.target.value)} autoComplete="off" spellCheck={false} />
              </Field>
              <Button className="mt-4 w-full" size="lg" onClick={devLogin} loading={devLoading || status === 'authenticating'}>
                Continue as {ROLES[role].label} <ArrowRight />
              </Button>
            </div>
          )}

          <p className="mt-8 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Authorised ONTC personnel only. Activity is audited.
          </p>
        </div>
      </div>
    </div>
  );
}
