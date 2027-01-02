import { Check } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/common';
import { ROLES } from '@/lib/auth/permissions';
import { titleCase } from '@/lib/utils';
import type { RoleKey } from '@/types/domain';
import { useRoleGrants } from '../api';

const label = (role: string) => ROLES[(role === 'SYSTEM_ADMIN' ? 'ADMIN' : role) as RoleKey]?.label ?? titleCase(role);

/** Roles and permission keys exactly as the backend publishes them. Read-only: changing them needs the administration API. */
export function RoleGrants({ view }: { view: 'cards' | 'matrix' }) {
  const q = useRoleGrants();
  if (q.isLoading) return <TableSkeleton rows={8} cols={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <EmptyState title="The backend returned no roles" />;
  const roles = q.data;
  const keys = [...new Set(roles.flatMap((r) => r.permissions))].sort();
  return (
    <div className="space-y-3">
      <p role="note" className="text-sm text-muted-foreground">Read-only. These are the permissions the backend enforces; it has no API for changing them yet.</p>
      {view === 'cards' ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((r) => (
            <Card key={r.role}>
              <CardHeader className="pb-2"><CardTitle className="text-base">{label(r.role)}</CardTitle><CardDescription className="font-mono text-xs">{r.role}</CardDescription></CardHeader>
              <CardContent><p className="text-sm"><span className="font-semibold tabular">{r.permissions.length}</span> <span className="text-muted-foreground">of {keys.length} permissions</span></p></CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card><CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[860px] text-sm">
            <caption className="sr-only">Permissions per role</caption>
            <thead><tr className="border-b"><th scope="col" className="px-4 py-2 text-left font-medium">Permission</th>{roles.map((r) => <th key={r.role} scope="col" className="px-2 py-2 text-center text-xs font-medium">{label(r.role)}</th>)}</tr></thead>
            <tbody>{keys.map((k) => (
              <tr key={k} className="border-b last:border-0 hover:bg-muted/30">
                <th scope="row" className="px-4 py-1.5 text-left font-mono text-xs font-normal">{k}</th>
                {roles.map((r) => <td key={r.role} className="px-2 py-1.5 text-center">{r.permissions.includes(k) ? <Check className="mx-auto h-4 w-4 text-success" aria-label="Yes" /> : <span className="text-muted-foreground" aria-label="No">–</span>}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </CardContent></Card>
      )}
    </div>
  );
}
