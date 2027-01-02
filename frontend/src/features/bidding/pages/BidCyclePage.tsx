import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, Eye, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, ConfirmDialog, DataTable, DescriptionList, EmptyState, ErrorState, KpiCard, MockBadge, PageHeader, StatusBadge, TableSkeleton } from '@/components/common';
import { useJobs } from '@/features/master-data/api';
import { endpointAvailable } from '@/lib/api/client';
import { useEmployeeLookup, withName } from '@/features/employees/names';
import { usePermission } from '@/lib/auth/store';
import { fmtDateTime, fmtRelative } from '@/lib/format';
import type { BidAward } from '@/types/domain';
import { awardsFrom, useBidCycle, useCycleBids, usePreviewAwards, usePublishAwards, usePublishedAwards, type SubmittedBid } from '../api';

export function BidCyclePage() {
  const { id = '' } = useParams();
  const q = useBidCycle(id);
  const jobs = useJobs();
  const canAdmin = usePermission('bidding:admin');
  const canReview = usePermission('approvals:read');
  const bids = useCycleBids(id, canAdmin || canReview);
  const preview = usePreviewAwards();
  const publish = usePublishAwards();
  const [previewAwards, setPreviewAwards] = useState<BidAward[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const status = q.data?.status;
  const stored = usePublishedAwards(id, status === 'AWARDS_PREVIEWED' || status === 'PUBLISHED');
  const rawAwards = previewAwards ?? stored.data ?? null;
  const names = useEmployeeLookup(!!rawAwards?.some((a) => !a.employeeName || a.employeeName === a.employeeId));
  const awards = rawAwards?.map((a) => { const e = names.get(a.employeeId ?? ''); const named = withName(a, names); return e && named.seniorityRank == null ? { ...named, seniorityRank: e.seniorityRank } : named; }) ?? null;
  const jobName = (jid: string) => jobs.data?.find((j) => j.id === jid)?.name ?? jid;

  const bidColumns = useMemo<ColumnDef<SubmittedBid, unknown>[]>(() => [
    { accessorKey: 'seniorityRank', header: 'Seniority', meta: { className: 'w-20 tabular font-semibold' } },
    { accessorKey: 'employeeName', header: 'Employee' },
    { id: 'prefs', accessorFn: (b) => b.rankedJobIds.length, header: 'Ranked preferences', enableSorting: false, cell: ({ row: { original: b } }) => <ol className="flex flex-wrap gap-1">{b.rankedJobIds.map((j, i) => <li key={j}><Badge tone={i === 0 ? 'info' : 'outline'} className="text-[10px]">{i + 1}. {jobName(j)}</Badge></li>)}</ol> },
    { accessorKey: 'submittedAt', header: 'Submitted', cell: ({ getValue }) => fmtRelative(getValue() as string) },
    { accessorKey: 'revisions', header: 'Revisions', meta: { className: 'tabular' } },
  ], [jobs.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const awardColumns = useMemo<ColumnDef<BidAward, unknown>[]>(() => [
    { accessorKey: 'jobName', header: 'Job' },
    { accessorKey: 'employeeName', header: 'Awarded to', cell: ({ getValue }) => (getValue() as string) ?? <span className="font-medium text-destructive">No bidder — remains vacant</span> },
    { accessorKey: 'seniorityRank', header: 'Seniority', cell: ({ getValue }) => (getValue() == null ? '—' : `#${getValue()}`), meta: { className: 'tabular' } },
    { accessorKey: 'preferenceRank', header: 'Choice', cell: ({ getValue }) => (getValue() == null ? '—' : <Badge tone={getValue() === 1 ? 'success' : 'info'}>#{getValue() as number}</Badge>) },
    { accessorKey: 'explanation', header: 'Explanation', cell: ({ getValue }) => <span className="text-xs text-muted-foreground">{getValue() as string}</span> },
  ], []);

  if (q.isLoading) return <TableSkeleton rows={6} cols={4} />;
  if (q.isError || !q.data) return <ErrorState page error={q.error ?? new Error('Bid cycle not found')} onRetry={() => q.refetch()} />;
  const c = q.data;
  const canPreview = ['OPEN', 'CLOSED', 'AWARDS_PREVIEWED', 'UNKNOWN'].includes(c.status);
  // Without a "get bid cycle" API the status never updates here, so publishing follows a preview and the backend decides.
  const blind = !endpointAvailable('bidding.get');
  const canPublish = c.status === 'AWARDS_PREVIEWED' || (blind && c.status !== 'PUBLISHED' && previewAwards !== null);

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/bidding"><ArrowLeft /> Job bidding</Link></Button>
      <PageHeader title={c.name ?? c.id} description={c.jobIds.length ? `${c.id} · ${c.jobIds.length} postings` : c.id} sources={['bidding.get']} meta={<StatusBadge status={c.status} />}
        actions={
          <div className="flex gap-2">
            {canPreview && <Can permission="bidding:admin"><Button variant="outline" loading={preview.isPending} onClick={async () => setPreviewAwards(awardsFrom(await preview.mutateAsync({ params: { id: c.id } })))}><Eye /> Preview awards</Button></Can>}
            {canPublish && <Can permission="bidding:publish"><Button onClick={() => setConfirm(true)}><Send /> Publish awards</Button></Can>}
          </div>
        } />
      {blind && c.status === 'UNKNOWN' && !c.jobIds.length && <p className="rounded-lg border bg-muted/40 p-3 text-sm">The backend has no API for reading a bid cycle, so its details are not shown. You can still preview and publish awards; the backend checks the ID.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Postings" value={c.jobIds.length || '—'} />
        <KpiCard label="Bids submitted" value={c.bidsSubmitted ?? bids.data?.length ?? '—'} tone="primary" />
        <KpiCard label="Eligible employees" value={c.eligibleCount ?? '—'} />
        <KpiCard label="Closes" value={fmtRelative(c.closes)} footer={fmtDateTime(c.closes)} />
      </div>
      <Tabs defaultValue={awards ? 'awards' : 'postings'}>
        <TabsList variant="line">
          <TabsTrigger value="postings">Postings</TabsTrigger>
          <TabsTrigger value="bids">Submitted bids</TabsTrigger>
          <TabsTrigger value="awards">Awards {awards ? `(${awards.length})` : ''}</TabsTrigger>
        </TabsList>
        <TabsContent value="postings">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {c.jobIds.map((jid) => { const j = jobs.data?.find((x) => x.id === jid); return (
              <Card key={jid}><CardContent className="space-y-2 p-4">
                <p className="font-semibold">{j?.name ?? jid}</p>
                {j && <DescriptionList columns={2} items={[{ label: 'Code', value: j.code }, { label: 'Type', value: j.type }, { label: 'On duty', value: j.startTime }, { label: 'Positions', value: j.positions.join(', ') }]} />}
              </CardContent></Card>
            ); })}
          </div>
        </TabsContent>
        <TabsContent value="bids">
          <DataTable columns={bidColumns} data={bids.data} loading={bids.isLoading} error={bids.error} onRetry={() => bids.refetch()} getRowId={(b) => b.employeeId} searchable exportName={`bids-${c.id}`} initialSort={[{ id: 'seniorityRank', desc: false }]} caption="Submitted bids" empty={<EmptyState title="No bids yet" compact />} />
        </TabsContent>
        <TabsContent value="awards">
          {!awards ? <EmptyState title="Awards not previewed" description="Preview awards to see the backend's seniority-based allocation with explanations." /> : (
            <Card>
              <CardHeader className="flex-row items-center gap-2 space-y-0"><div><CardTitle>{c.status === 'PUBLISHED' ? 'Published awards' : 'Award preview'}</CardTitle><CardDescription>Each award includes the backend's explanation.</CardDescription></div><MockBadge sources={['bidding.preview']} /></CardHeader>
              <CardContent><DataTable columns={awardColumns} data={awards} getRowId={(a) => a.jobId} exportName={`awards-${c.id}`} caption="Bid awards" /></CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Publish awards?" description="Employees are notified of their awards. Published awards cannot be changed from CrewRail." confirmLabel="Publish" loading={publish.isPending}
        onConfirm={async () => { await publish.mutateAsync({ params: { id: c.id } }); setConfirm(false); }} />
    </div>
  );
}
