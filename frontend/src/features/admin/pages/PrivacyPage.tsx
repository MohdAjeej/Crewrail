import { ContractPanel, liveContract } from '@/features/common/ContractPanel';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Lock, Plus, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog, DataTable, Field, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { fmtDate, fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { LegalHold, PrivacyRequest, RetentionPolicy } from '@/types/domain';
import { LogRequestDialog, RetentionDialog } from '../components/PrivacyDialogs';
import { useCreateHold, useHolds, usePrivacyRequests, useReleaseHold, useRetention, useUpdatePrivacyRequest } from '../api';

export function PrivacyPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Privacy & records" description="Retention schedules, legal holds and employee privacy requests (access, correction, export, deletion)." icon={<ShieldCheck />} sources={['privacy.retention', 'privacy.requests']} />
      <Tabs defaultValue="requests">
        <TabsList variant="line"><TabsTrigger value="requests">Privacy requests</TabsTrigger><TabsTrigger value="retention">Retention</TabsTrigger><TabsTrigger value="holds">Legal holds</TabsTrigger></TabsList>
        <TabsContent value="requests">{liveContract ? <ContractPanel name="requests" /> : <Requests />}</TabsContent>
        <TabsContent value="retention">{liveContract ? <ContractPanel name="policies" /> : <Retention />}</TabsContent>
        <TabsContent value="holds">{liveContract ? <ContractPanel name="holds" /> : <Holds />}</TabsContent>
      </Tabs>
    </div>
  );
}

const NEXT: Record<PrivacyRequest['status'], PrivacyRequest['status'][]> = { RECEIVED: ['IN_REVIEW', 'REJECTED'], IN_REVIEW: ['COMPLETED', 'REJECTED'], COMPLETED: [], REJECTED: [] };

function Requests() {
  const q = usePrivacyRequests();
  const update = useUpdatePrivacyRequest();
  const [logging, setLogging] = useState(false);
  const now = Date.now();
  const columns = useMemo<ColumnDef<PrivacyRequest, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Request', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'kind', header: 'Type', cell: ({ getValue }) => <Badge tone="outline">{(getValue() as string).toLowerCase()}</Badge> },
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'detail', header: 'Detail', cell: ({ getValue }) => <span className="line-clamp-2 max-w-xs text-xs">{getValue() as string}</span> },
    { accessorKey: 'submittedAt', header: 'Received', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'dueAt', header: 'Due', cell: ({ row: { original: r } }) => { const late = new Date(r.dueAt).getTime() < now && !['COMPLETED', 'REJECTED'].includes(r.status); return <span className={cn(late && 'font-semibold text-destructive')}>{fmtDate(r.dueAt)}{late && ' · overdue'}</span>; } },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { id: 'act', header: () => <span className="sr-only">Actions</span>, enableSorting: false, cell: ({ row: { original: r } }) => (
      <div className="flex gap-1">{NEXT[r.status].map((s) => <Button endpoint="privacy.updateRequest" key={s} size="sm" variant={s === 'REJECTED' ? 'ghost' : 'outline'} className="h-7" disabled={update.isPending} onClick={() => update.mutate({ params: { id: r.id }, body: { status: s } })}>{s === 'IN_REVIEW' ? 'Start review' : s === 'COMPLETED' ? 'Complete' : 'Reject'}</Button>)}</div>
    ) },
  ], [now, update]);
  const open = (q.data ?? []).filter((r) => !['COMPLETED', 'REJECTED'].includes(r.status));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <KpiCard label="Open requests" value={open.length} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Overdue" value={open.filter((r) => new Date(r.dueAt).getTime() < now).length} tone="danger" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Due in 7 days" value={open.filter((r) => { const d = new Date(r.dueAt).getTime() - now; return d >= 0 && d < 7 * 864e5; }).length} tone="warning" loading={q.isLoading} error={q.isError} />
      </div>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable caption="Privacy requests" initialSort={[{ id: 'dueAt', desc: false }]} actions={<Button endpoint="privacy.createRequest" onClick={() => setLogging(true)}><Plus /> Log request</Button>} />
      <LogRequestDialog open={logging} onOpenChange={setLogging} />
      <p className="text-xs text-muted-foreground">Data packages for access/export requests are produced by the backend records service; CrewRail tracks status only.</p>
    </div>
  );
}

function Retention() {
  const q = useRetention();
  const [editing, setEditing] = useState<RetentionPolicy | null>(null);
  const columns = useMemo<ColumnDef<RetentionPolicy, unknown>[]>(() => [
    { accessorKey: 'dataset', header: 'Records' },
    { accessorKey: 'retentionYears', header: 'Retention', cell: ({ getValue }) => `${getValue()} years`, meta: { className: 'tabular' } },
    { accessorKey: 'action', header: 'At end of retention', cell: ({ getValue }) => <Badge tone="outline">{(getValue() as string).toLowerCase()}</Badge> },
    { accessorKey: 'basis', header: 'Legal / policy basis', cell: ({ getValue }) => <span className="text-xs">{getValue() as string}</span> },
    { id: 'edit', header: () => <span className="sr-only">Edit</span>, enableSorting: false, cell: ({ row: { original: r } }) => <Button size="sm" variant="outline" className="h-7" endpoint="privacy.updateRetention" aria-label={`Edit retention of ${r.dataset}`} onClick={() => setEditing(r)}>Edit</Button> },
  ], []);
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Retention schedules are set by records management and applied by the backend. Records under a legal hold are never purged.</p>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} caption="Retention schedule" />
      <RetentionDialog policy={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function Holds() {
  const q = useHolds();
  const create = useCreateHold();
  const release = useReleaseHold();
  const [releasing, setReleasing] = useState<LegalHold | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [scopeType, setScopeType] = useState('Employee');
  const [scope, setScope] = useState('');
  const columns = useMemo<ColumnDef<LegalHold, unknown>[]>(() => [
    { accessorKey: 'name', header: 'Matter', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'scope', header: 'Scope' },
    { accessorKey: 'placedBy', header: 'Placed by' },
    { accessorKey: 'placedAt', header: 'Placed', cell: ({ getValue }) => fmtRelative(getValue() as string) },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { id: 'release', header: () => <span className="sr-only">Release</span>, enableSorting: false, cell: ({ row: { original: h } }) => h.status === 'ACTIVE' && <Button size="sm" variant="outline" className="h-7" endpoint="privacy.releaseHold" aria-label={`Release ${h.name}`} onClick={() => setReleasing(h)}>Release</Button> },
  ], []);
  return (
    <>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(h) => h.id} caption="Legal holds" actions={<Button endpoint="privacy.createHold" onClick={() => setOpen(true)}><Plus /> Place hold</Button>} />
      <ConfirmDialog open={!!releasing} onOpenChange={(o) => !o && setReleasing(null)} title={`Release ${releasing?.name ?? 'hold'}?`} description="Normal retention applies again, so records past their period can be deleted." confirmLabel="Release hold" destructive requireReason loading={release.isPending}
        onConfirm={async ({ reason }) => { try { await release.mutateAsync({ params: { id: releasing!.id }, body: { reason } }); setReleasing(null); } catch { /* shown as a notification */ } }} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Place legal hold</DialogTitle><DialogDescription>Suspends retention deletion for the records in scope until released by legal.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <Field label="Matter name" required htmlFor="lh-name"><Input id="lh-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Scope type" htmlFor="lh-type"><NativeSelect id="lh-type" value={scopeType} onChange={(e) => setScopeType(e.target.value)}><option>Employee</option><option>Terminal</option><option>Date range</option><option>Incident</option></NativeSelect></Field>
            <Field label="Scope detail" required htmlFor="lh-scope" hint="e.g. employee number, terminal, or 2026-01-01 to 2026-03-31"><Textarea id="lh-scope" rows={2} value={scope} onChange={(e) => setScope(e.target.value)} /></Field>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button endpoint="privacy.createHold" disabled={name.trim().length < 3 || scope.trim().length < 3} loading={create.isPending} onClick={async () => { await create.mutateAsync({ body: { name, scope: `${scopeType}: ${scope}` } }); setName(''); setScope(''); setOpen(false); }}>Place hold</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
