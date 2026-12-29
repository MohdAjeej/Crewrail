import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Briefcase, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { CodesField, EmptyState, ErrorState, Field, StatusBadge } from '@/components/common';
import { Input } from '@/components/ui/input';
import { endpointAvailable } from '@/lib/api/client';
import { bidPayload } from '@/lib/api/payloads';
import { useOnline } from '@/hooks';
import { fmtDayTime, fmtRelative } from '@/lib/format';
import { useMyBids, useSubmitBid, type MyBidCycle } from '../api';
import { MyHeader } from '../components/MobileBits';

export function MyBids() {
  const q = useMyBids();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Job bidding" subtitle="Rank the jobs you want. Awards are made by seniority." sources={['me.bids']} />
      {!endpointAvailable('me.bids') && <BidById />}
      {q.isLoading ? <Skeleton className="h-48" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState icon={<Briefcase />} title="No bid cycles open" /> : q.data.map((b) => <CycleCard key={b.cycle.id} b={b} />)}
    </div>
  );
}

/** The backend accepts bids but cannot list open cycles yet, so the employee enters the published IDs. */
function BidById() {
  const submit = useSubmitBid();
  const online = useOnline();
  const [cycleId, setCycleId] = useState('');
  const [jobs, setJobs] = useState<string[]>([]);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">Submit a bid</CardTitle><CardDescription>Open cycles cannot be listed yet. Enter the IDs from your bid notice.</CardDescription></CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); await submit.mutateAsync({ params: { cycleId: cycleId.trim() }, body: bidPayload(jobs) }); }}>
          <Field label="Bid cycle ID" required htmlFor="bid-cycle"><Input id="bid-cycle" value={cycleId} onChange={(e) => setCycleId(e.target.value)} autoComplete="off" /></Field>
          <Field label="Jobs, most wanted first" required><CodesField source="jobs.list" options={[]} noun="job IDs" ariaLabel="Ranked job IDs" value={jobs} onChange={setJobs} /></Field>
          <Button type="submit" size="lg" className="w-full" disabled={!online || !cycleId.trim() || !jobs.length} loading={submit.isPending}>Submit bid</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function CycleCard({ b }: { b: MyBidCycle }) {
  const submit = useSubmitBid();
  const online = useOnline();
  const [ranked, setRanked] = useState<string[]>(b.rankedJobIds);
  useEffect(() => setRanked(b.rankedJobIds), [b.rankedJobIds]);
  const open = b.cycle.status === 'OPEN' || b.cycle.status === 'UNKNOWN';
  const name = (id: string) => b.jobs.find((j) => j.id === id);
  const move = (i: number, d: -1 | 1) => setRanked((r) => { const n = [...r]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const unranked = b.jobs.filter((j) => !ranked.includes(j.id));
  const dirty = JSON.stringify(ranked) !== JSON.stringify(b.rankedJobIds);
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2"><CardTitle className="text-base">{b.cycle.name}</CardTitle><StatusBadge status={b.cycle.status} /></div>
        <CardDescription>Closes {fmtDayTime(b.cycle.closes)} ({fmtRelative(b.cycle.closes)})</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {b.award && (
          <div className="rounded-lg border border-success/40 bg-success/5 p-3 text-sm">
            <p className="font-semibold">{b.award.employeeId ? `Awarded: ${b.award.jobName}` : 'No award this cycle'}</p>
            <p className="text-xs text-muted-foreground">{b.award.explanation}</p>
          </div>
        )}
        <ol className="space-y-1.5" aria-label="Your ranked bids">
          {ranked.map((id, i) => (
            <li key={id} className="flex items-center gap-2 rounded-lg border p-2">
              <Badge tone={i === 0 ? 'info' : 'outline'}>{i + 1}</Badge>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{name(id)?.name ?? id}</p><p className="truncate text-xs text-muted-foreground">{name(id)?.code} · on duty {name(id)?.startTime}</p></div>
              {open && <>
                <Button size="icon-sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Move down" disabled={i === ranked.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Remove from bid" onClick={() => setRanked((r) => r.filter((x) => x !== id))}><Minus /></Button>
              </>}
            </li>
          ))}
          {!ranked.length && <li className="text-sm text-muted-foreground">You haven't ranked any jobs.</li>}
        </ol>
        {open && unranked.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Available postings</p>
            {unranked.map((j) => (
              <button key={j.id} type="button" onClick={() => setRanked((r) => [...r, j.id])} className="flex w-full items-center gap-2 rounded-lg border border-dashed p-2 text-left text-sm hover:bg-muted/60">
                <Plus className="h-4 w-4 text-primary" /><span className="flex-1 truncate">{j.name}</span><span className="text-xs text-muted-foreground">{j.code}</span>
              </button>
            ))}
          </div>
        )}
        {open && <Button size="lg" className="w-full" disabled={!online || !dirty || !ranked.length} loading={submit.isPending} onClick={() => submit.mutate({ params: { cycleId: b.cycle.id }, body: bidPayload(ranked) })}>Submit bid</Button>}
      </CardContent>
    </Card>
  );
}
