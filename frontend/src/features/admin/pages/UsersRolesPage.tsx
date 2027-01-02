import { Fragment, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ShieldCheck, UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChipSelect, ConfirmDialog, DataTable, ErrorState, Field, FilterSelect, MockBadge, PageHeader, StatusBadge, TableSkeleton } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { moduleEnabled } from '@/lib/env';
import { PERMISSIONS, PERMISSION_GROUPS, ROLES, ROLE_ORDER } from '@/lib/auth/permissions';
import { useAuthStore, usePermission } from '@/lib/auth/store';
import { fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AppUser, RoleKey } from '@/types/domain';
import { RoleGrants } from '../components/RoleGrants';
import { endpointAvailable } from '@/lib/api/client';
import { useInviteUser, useRoles, useUpdateRole, useUpdateUser, useUsers } from '../api';

/** Without the administration API, the roles the backend enforces are shown read-only. */
const ROLES_EDITABLE = endpointAvailable('admin.roles');

export function UsersRolesPage() {
  const canUsers = usePermission('admin:users');
  return (
    <div className="space-y-5">
      <PageHeader title="Users & roles" description="Access is provisioned from Microsoft Entra ID. Role changes take effect at the next sign-in and are enforced by the backend." icon={<Users />} sources={['admin.users', 'admin.roles']} />
      <Tabs defaultValue={canUsers ? 'users' : 'matrix'}>
        <TabsList variant="line">
          {canUsers && <TabsTrigger value="users">Users</TabsTrigger>}
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="matrix">Permission matrix</TabsTrigger>
        </TabsList>
        {canUsers && <TabsContent value="users"><UsersTab /></TabsContent>}
        <TabsContent value="roles">{ROLES_EDITABLE ? <RolesTab /> : <RoleGrants view="cards" />}</TabsContent>
        <TabsContent value="matrix">{ROLES_EDITABLE ? <MatrixTab /> : <RoleGrants view="matrix" />}</TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
  const q = useUsers();
  const me = useAuthStore((s) => s.user?.userId);
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [inviting, setInviting] = useState(false);
  const [toggle, setToggle] = useState<AppUser | null>(null);
  const update = useUpdateUser();
  const rows = (q.data ?? []).filter((u) => (!role || u.roles.includes(role as RoleKey)) && (!status || u.status === status));
  const columns = useMemo<ColumnDef<AppUser, unknown>[]>(() => [
    { accessorKey: 'name', header: 'Name', cell: ({ row: { original: u } }) => <div><p className="font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div> },
    { id: 'roles', accessorFn: (u) => u.roles.join(','), header: 'Roles', cell: ({ row: { original: u } }) => <div className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} tone="outline">{ROLES[r]?.label ?? r}</Badge>)}</div> },
    { id: 'terminals', accessorFn: (u) => u.terminals.length, header: 'Terminals', cell: ({ row: { original: u } }) => (u.terminals.length ? u.terminals.join(', ') : 'All') },
    { accessorKey: 'source', header: 'Identity', cell: ({ getValue }) => <Badge tone={getValue() === 'ENTRA_ID' ? 'info' : 'neutral'}>{getValue() === 'ENTRA_ID' ? 'Entra ID' : 'Local'}</Badge> },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'lastSignIn', header: 'Last sign-in', cell: ({ getValue }) => (getValue() ? fmtRelative(getValue() as string) : 'Never') },
    { id: 'actions', header: () => <span className="sr-only">Actions</span>, enableSorting: false, cell: ({ row: { original: u } }) => (
      <div className="flex gap-1">
        <Button endpoint="admin.updateUser" size="sm" variant="ghost" className="h-7" onClick={() => setEditing(u)}>Edit</Button>
        <Button endpoint="admin.updateUser" size="sm" variant="ghost" className="h-7" disabled={u.id === me} title={u.id === me ? 'You cannot disable yourself' : undefined} onClick={() => setToggle(u)}>{u.status === 'DISABLED' ? 'Enable' : 'Disable'}</Button>
      </div>
    ) },
  ], [me]);
  return (
    <>
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(u) => u.id} searchable exportName="users" caption="Users"
        toolbar={<><FilterSelect label="Role" value={role} onChange={setRole} options={ROLE_ORDER.map((r) => ({ value: r, label: ROLES[r].label }))} /><FilterSelect label="Status" value={status} onChange={setStatus} options={['ACTIVE', 'INVITED', 'DISABLED'].map((s) => ({ value: s, label: s.toLowerCase() }))} /></>}
        actions={<Button endpoint="admin.inviteUser" onClick={() => setInviting(true)}><UserPlus /> Provision user</Button>} />
      <UserDialog user={editing} open={!!editing || inviting} onClose={() => { setEditing(null); setInviting(false); }} />
      <ConfirmDialog open={!!toggle} onOpenChange={(o) => !o && setToggle(null)} title={`${toggle?.status === 'DISABLED' ? 'Enable' : 'Disable'} ${toggle?.name}?`} description={toggle?.status === 'DISABLED' ? 'The user regains access at next sign-in.' : 'The user loses access to CrewRail immediately. Their Entra ID account is not affected.'} confirmLabel={toggle?.status === 'DISABLED' ? 'Enable' : 'Disable'} destructive={toggle?.status !== 'DISABLED'} requireReason loading={update.isPending}
        onConfirm={async ({ reason }) => { await update.mutateAsync({ params: { id: toggle!.id }, body: { status: toggle!.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED', reason } }); setToggle(null); }} />
    </>
  );
}

function UserDialog({ user, open, onClose }: { user: AppUser | null; open: boolean; onClose: () => void }) {
  const terminals = useTerminals();
  const invite = useInviteUser();
  const update = useUpdateUser();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<string[]>([]);
  const [terms, setTerms] = useState<string[]>([]);
  useEffect(() => { if (open) { setName(user?.name ?? ''); setEmail(user?.email ?? ''); setRoles(user?.roles ?? []); setTerms(user?.terminals ?? []); } }, [open, user]);
  const emailErr = email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? 'Enter a valid email' : undefined;
  const valid = name.trim().length >= 2 && !!email && !emailErr && roles.length > 0;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{user ? `Edit ${user.name}` : 'Provision user'}</DialogTitle><DialogDescription>{user ? 'Change role assignments and terminal scope.' : 'The person must exist in Microsoft Entra ID. No password is created here.'}</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Field label="Name" required htmlFor="u-name"><Input id="u-name" value={name} disabled={!!user} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Work email (Entra ID UPN)" required htmlFor="u-email" error={emailErr}><Input id="u-email" type="email" value={email} disabled={!!user} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Roles" required error={!roles.length ? 'Choose at least one role' : undefined}><ChipSelect ariaLabel="Roles" options={ROLE_ORDER.map((r) => ({ value: r, label: ROLES[r].label }))} value={roles} onChange={setRoles} /></Field>
          <Field label="Terminal scope" hint="Leave empty for all terminals."><ChipSelect ariaLabel="Terminals" options={(terminals.data ?? []).map((t) => ({ value: t.code, label: t.name }))} value={terms} onChange={setTerms} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!valid} loading={invite.isPending || update.isPending} onClick={async () => {
            if (user) await update.mutateAsync({ params: { id: user.id }, body: { roles, terminals: terms } });
            else await invite.mutateAsync({ body: { name, email, roles, terminals: terms } });
            onClose();
          }}>{user ? 'Save changes' : 'Provision'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RolesTab() {
  const q = useRoles();
  if (q.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {(q.data ?? []).map((r) => (
        <Card key={r.key}>
          <CardHeader className="pb-2"><div className="flex items-center justify-between"><CardTitle className="text-base">{r.name}</CardTitle><Badge tone="outline">{r.userCount} users</Badge></div><CardDescription>{r.description}</CardDescription></CardHeader>
          <CardContent><p className="text-sm"><span className="font-semibold tabular">{r.permissions.length}</span> <span className="text-muted-foreground">of {Object.keys(PERMISSIONS).length} permissions</span></p><p className="mt-1 font-mono text-xs text-muted-foreground">Entra app role: CrewRail.{r.key.charAt(0) + r.key.slice(1).toLowerCase()}</p></CardContent>
        </Card>
      ))}
    </div>
  );
}

function MatrixTab() {
  const q = useRoles();
  const save = useUpdateRole();
  const canEdit = usePermission('admin:roles');
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (q.data) setDraft(Object.fromEntries(q.data.map((r) => [r.key, [...r.permissions]]))); }, [q.data]);
  if (q.isLoading) return <TableSkeleton rows={12} cols={7} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const changed = q.data.filter((r) => JSON.stringify([...(draft[r.key] ?? [])].sort()) !== JSON.stringify([...r.permissions].sort()));
  const toggle = (role: string, perm: string, on: boolean) => setDraft((d) => ({ ...d, [role]: on ? [...new Set([...(d[role] ?? []), perm])] : (d[role] ?? []).filter((p) => p !== perm) }));
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center gap-2 space-y-0">
        <div className="mr-auto"><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Permission matrix</CardTitle><CardDescription>The UI uses these to show or hide features; the backend authorizes every request independently.</CardDescription></div>
        <MockBadge sources={['admin.updateRole']} />
        {canEdit && changed.length > 0 && <><Button variant="ghost" onClick={() => setDraft(Object.fromEntries(q.data!.map((r) => [r.key, [...r.permissions]])))}>Discard</Button><Button endpoint="admin.updateRole" onClick={() => setConfirm(true)}>Save {changed.length} role(s)</Button></>}
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[860px] text-sm">
          <caption className="sr-only">Permissions per role</caption>
          <thead className="sticky top-0 bg-card"><tr className="border-b"><th scope="col" className="px-4 py-2 text-left font-medium">Permission</th>{q.data.map((r) => <th key={r.key} scope="col" className="px-2 py-2 text-center text-xs font-medium">{r.name}</th>)}</tr></thead>
          <tbody>
            {PERMISSION_GROUPS.filter((g) => !g.module || moduleEnabled(g.module)).map((g) => (
              <Fragment key={g.group}>
                <tr className="bg-muted/50"><th scope="colgroup" colSpan={q.data!.length + 1} className="px-4 py-1.5 text-left text-xs font-semibold text-muted-foreground">{g.group}</th></tr>
                {g.keys.map((p) => (
                  <tr key={p} className="border-b last:border-0 hover:bg-muted/30">
                    <th scope="row" className="px-4 py-1.5 text-left font-normal"><span>{PERMISSIONS[p]}</span> <code className="ml-1 text-[10px] text-muted-foreground">{p}</code></th>
                    {q.data!.map((r) => {
                      const on = draft[r.key]?.includes(p) ?? false;
                      const diff = on !== r.permissions.includes(p);
                      return <td key={r.key} className={cn('px-2 py-1.5 text-center', diff && 'bg-warning/10')}><Checkbox aria-label={`${r.name}: ${PERMISSIONS[p]}`} checked={on} disabled={!canEdit || (r.key === 'ADMIN' && p.startsWith('admin:'))} onCheckedChange={(v) => toggle(r.key, p, v === true)} /></td>;
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </CardContent>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Save permission changes?" description={`Updates ${changed.map((r) => r.name).join(', ')}. Users pick up changes at their next sign-in.`} confirmLabel="Save" requireReason loading={save.isPending}
        onConfirm={async ({ reason }) => { for (const r of changed) await save.mutateAsync({ params: { key: r.key }, body: { permissions: draft[r.key], reason } }); setConfirm(false); }} />
    </Card>
  );
}
