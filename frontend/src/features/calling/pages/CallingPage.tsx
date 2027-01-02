import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, CardsSkeleton, ConfirmDialog, DataTable, DateRangePicker, EmptyState, ErrorState, Field, KpiCard, OpenById, PageHeader, StatusBadge, presetRange } from '@/components/common';
import { useDownloadCallLog } from '@/features/reports/api';
import { useLiveEvent } from '@/lib/realtime';
import { fmtDayTime, fmtRelative } from '@/lib/format';
import type { Call, OverrideRequest } from '@/types/domain';
import { Input } from '@/components/ui/input';
import { endpointAvailable } from '@/lib/api/client';
import { useOnline } from '@/hooks';
import { useApproveOverride, useCalls, useOverrides } from '../api';
import { CallView } from '../components/CallPanel';

const ACTIVE = ['IN_PROGRESS', 'AWAITING_APPROVAL', 'UNKNOWN'];

export function CallingPage() {
  const nav = useNavigate();
  const q = useCalls(15_000);
  useLiveEvent('call', () => void q.refetch());
  const overrides = useOverrides();
  const approve = useApproveOverride();
  const online = useOnline();
  const [approving, setApproving] = useState<OverrideRequest | null>(null);
  const calls = useMemo(() => q.data ?? [], [q.data]);
  const active = calls.filter((c) => ACTIVE.includes(c.status));
  const [range, setRange] = useState(presetRange(7));
  const csv = useDownloadCallLog();

  const stats = useMemo(() => {
    const attempts = calls.flatMap((c) => c.attempts);
    return { active: active.length, accepted: calls.filter((c) => c.status === 'ACCEPTED').length, attempts: attempts.length, noAnswer: attempts.filter((a) => a.outcome === 'NO_ANSWER').length };
  }, [calls, active.length]);

  const columns = useMemo<ColumnDef<Call, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Call', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
    { accessorKey: 'vacancyLabel', header: 'Vacancy', cell: ({ row: { original: c } }) => c.vacancyLabel ?? c.vacancyId },
    { accessorKey: 'mode', header: 'Mode', cell: ({ getValue }) => <Badge tone="outline">{getValue() as string}</Badge> },
    { id: 'attempts', accessorFn: (c) => c.attempts.length, header: 'Attempts', meta: { className: 'text-right tabular' } },
    { id: 'accepted', accessorFn: (c) => c.attempts.find((a) => a.outcome === 'ACCEPTED')?.employeeName ?? '', header: 'Accepted by', cell: ({ getValue }) => (getValue() as string) || '—' },
    { accessorKey: 'startedAt', header: 'Started', cell: ({ getValue }) => fmtDayTime(getValue() as string) },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} pulse={getValue() === 'IN_PROGRESS'} /> },
  ], []);
  const ovColumns = useMemo<ColumnDef<OverrideRequest, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Request', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'reasonCode', header: 'Reason', cell: ({ getValue }) => (getValue() as string).replace(/_/g, ' ') },
    { accessorKey: 'note', header: 'Explanation', cell: ({ getValue }) => <span className="line-clamp-2 max-w-sm text-xs">{getValue() as string}</span> },
    { accessorKey: 'requestedBy', header: 'Requested by' },
    { accessorKey: 'requestedAt', header: 'When', cell: ({ getValue }) => fmtRelative(getValue() as string) },
    { accessorKey: 'status', header: 'Status', cell: ({ row: { original: o } }) => <div className="flex gap-1"><StatusBadge status={o.status} />{o.hardStop && <StatusBadge status="HARD_STOP" />}</div> },
    { id: 'approve', header: () => <span className="sr-only">Approve</span>, enableSorting: false, cell: ({ row: { original: o } }) => o.status === 'PENDING' && (
      <Can permission="calls:override:approve"><Button size="sm" variant="outline" className="h-7" endpoint="calls.approveOverride" disabled={!online || !!o.hardStop || !o.id} title={o.hardStop ? 'A hard stop cannot be overridden' : undefined} aria-label={`Approve override for ${o.employeeName}`} onClick={() => setApproving(o)}>Approve</Button></Can>
    ) },
  ], [online]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Crew calling"
        description="Automated, supervised and manual calling across SMS, voice, email and in-app."
        icon={<PhoneCall />}
        sources={['calls.list']}
        actions={
          <Can permission="reports:export">
            <div className="flex flex-wrap items-center gap-2">
              <DateRangePicker value={range} onChange={setRange} presets={[1, 7, 30]} />
              <Button variant="outline" loading={csv.isPending} onClick={() => csv.mutate({ from: new Date(range.from).toISOString(), to: new Date(`${range.to}T23:59:59`).toISOString() })}><Download /> Call log CSV</Button>
            </div>
          </Can>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Active calls" value={stats.active} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Accepted" value={stats.accepted} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Attempts" value={stats.attempts} loading={q.isLoading} error={q.isError} />
        <KpiCard label="No answer" value={stats.noAnswer} tone="warning" loading={q.isLoading} error={q.isError} />
      </div>
      {!endpointAvailable('calls.list') && <OpenById kind="call" noun="call" to={(id) => `/calling/${encodeURIComponent(id)}`} />}
      <Tabs defaultValue="live">
        <TabsList variant="line">
          <TabsTrigger value="live">Live queue ({active.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="overrides">Override requests{overrides.data ? ` (${overrides.data.filter((o) => o.status === 'PENDING').length})` : ''}</TabsTrigger>
        </TabsList>
        <TabsContent value="live">
          {q.isLoading ? <CardsSkeleton count={2} className="lg:grid-cols-2" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !active.length ? (
            <EmptyState icon={<PhoneCall />} title="No calls in progress" description="Start a call from a vacancy or the control room." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {active.map((c) => (
                <Card key={c.id}>
                  <CardHeader><CardTitle className="truncate">{c.vacancyLabel ?? c.vacancyId}</CardTitle></CardHeader>
                  <CardContent><CallView call={c} showLink /></CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="history">
          <DataTable columns={columns} data={calls} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(c) => c.id} onRowClick={(c) => nav(`/calling/${c.id}`)} searchable exportName="calls" initialSort={[{ id: 'startedAt', desc: true }]} caption="Call history" />
        </TabsContent>
        <TabsContent value="overrides" className="space-y-3">
          <Can permission="calls:override:approve"><ApproveOverrideById /></Can>
          <DataTable columns={ovColumns} data={overrides.data} loading={overrides.isLoading} error={overrides.error} onRetry={() => overrides.refetch()} getRowId={(o) => o.id} searchable caption="Override requests" empty={<EmptyState title="No override requests" compact />} />
          <p className="mt-2 text-xs text-muted-foreground">Hard-stop duty/rest overrides are refused by the backend.</p>
        </TabsContent>
      </Tabs>
      <ConfirmDialog open={!!approving} onOpenChange={(o) => !o && setApproving(null)} title={`Approve override for ${approving?.employeeName ?? ''}?`} description="The employee may then be assigned outside the normal order. The approval is recorded with your identity; the backend refuses hard stops." confirmLabel="Approve override" loading={approve.isPending}
        onConfirm={async () => { await approve.mutateAsync({ params: { id: approving!.id } }); setApproving(null); }} />
    </div>
  );
}

/** For an approver who was given the ID directly, e.g. by phone. */
function ApproveOverrideById() {
  const approve = useApproveOverride();
  const [id, setId] = useState('');
  return (
    <form className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-4" onSubmit={async (e) => { e.preventDefault(); await approve.mutateAsync({ params: { id: id.trim() } }); setId(''); }}>
      <Field label="Approve an override by ID" htmlFor="ov-id" hint="Use the ID given to the person who requested it."><Input id="ov-id" value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" className="w-72 max-w-full" /></Field>
      <Button type="submit" disabled={!id.trim()} loading={approve.isPending}>Approve override</Button>
    </form>
  );
}
