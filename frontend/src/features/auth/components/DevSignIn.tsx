import { useState } from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/common/Form';
import { isMocked } from '@/lib/api/client';
import { DEV_ACCOUNTS } from '@/lib/auth/devAccounts';
import { ROLE_ORDER, ROLES } from '@/lib/auth/permissions';
import { devSignIn } from '@/lib/auth/session';
import type { SessionUser } from '@/lib/auth/store';
import { cn } from '@/lib/utils';
import type { RoleKey } from '@/types/domain';

/** The backend links an employee's sign-in to their record by ID, so that ID has to be typed in. */
const usernameFor = (r: RoleKey) => (r === 'EMPLOYEE' && !isMocked('auth.devLogin') ? '' : DEV_ACCOUNTS[r].username);

/** Development sign-in form. Loaded only when VITE_ENABLE_DEV_LOGIN=true in a non-production build. */
export default function DevSignIn({ onSignedIn }: { onSignedIn: (u: SessionUser) => void }) {
  const [role, setRole] = useState<RoleKey>('DISPATCHER');
  const [username, setUsername] = useState(DEV_ACCOUNTS.DISPATCHER.username);
  const [name, setName] = useState(DEV_ACCOUNTS.DISPATCHER.name);
  const [loading, setLoading] = useState(false);

  const pickRole = (r: RoleKey) => {
    setRole(r);
    setUsername(usernameFor(r));
    setName(DEV_ACCOUNTS[r].name);
  };
  const submit = async () => {
    setLoading(true);
    const u = await devSignIn(role, username.trim(), name.trim());
    setLoading(false);
    if (u) onSignedIn(u);
  };

  return (
    <div className="mt-8">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-px flex-1 bg-border" />
        <span className="flex items-center gap-1"><KeyRound className="h-3 w-3" /> Development sign-in</span>
        <div className="h-px flex-1 bg-border" />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">For approved development and test backends only. Use the synthetic accounts, never a real person’s details.</p>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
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
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Field label={role === 'EMPLOYEE' ? 'Employee ID' : 'Username'} htmlFor="dev-user" hint={role === 'EMPLOYEE' ? 'ID of the employee record' : undefined}><Input id="dev-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" spellCheck={false} /></Field>
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" spellCheck={false} /></Field>
        </div>
        <Button type="submit" className="mt-4 w-full" size="lg" disabled={!username.trim() || !name.trim()} loading={loading}>
          Continue as {ROLES[role].label} <ArrowRight />
        </Button>
      </form>
    </div>
  );
}
