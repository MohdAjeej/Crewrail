import { orderedTimes, validJobs, validLocalTime } from '@/lib/formValidation';
import { isMocked } from '@/lib/api/client';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { endpointAvailable } from '@/lib/api/client';
import { bidCyclePayload } from '@/lib/api/payloads';
import { addDays } from 'date-fns';
import { Gavel, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Can, CardsSkeleton, CodesField, EmptyState, ErrorState, Field, FormGrid, OpenById, PageHeader, StatusBadge } from '@/components/common';
import { useJobs } from '@/features/master-data/api';
import { TZ, fmtDayTime, fmtRelative, isoToLocalInput, localInputToIso } from '@/lib/format';
import { useBidCycles, useOpenCycle } from '../api';

export function BiddingPage() {
  const q = useBidCycles();
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-5">
      <PageHeader title="Job bidding" description="Bid cycles, submitted bids and seniority-based award previews. Awards are computed by the backend." icon={<Gavel />} sources={['bidding.cycles']}
        actions={<Can permission="bidding:admin"><Button onClick={() => setOpen(true)}><Plus /> New bid cycle</Button></Can>} />
      {!endpointAvailable('bidding.cycles') && <OpenById kind="bid-cycle" noun="bid cycle" to={(id) => `/bidding/${encodeURIComponent(id)}`} />}
      {q.isLoading ? <CardsSkeleton count={3} className="md:grid-cols-3" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState icon={<Gavel />} title="No bid cycles" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data.map((c) => {
            const pct = c.eligibleCount && c.bidsSubmitted != null ? Math.round((c.bidsSubmitted / c.eligibleCount) * 100) : null;
            return (
              <Link key={c.id} to={`/bidding/${c.id}`} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="h-full group-hover:shadow-md">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div><p className="font-semibold group-hover:text-primary">{c.name}</p><p className="font-mono text-xs text-muted-foreground">{c.id}</p></div>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-sm">{c.jobIds.length} job postings</p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs"><span>Bids submitted</span><span className="tabular">{c.bidsSubmitted ?? '—'} / {c.eligibleCount ?? '—'}</span></div>
                      {pct != null && <Progress value={pct} label={`${pct}% of eligible employees have bid`} />}
                    </div>
                    <p className="text-xs text-muted-foreground">Opens {fmtDayTime(c.opens)} · closes {fmtDayTime(c.closes)} ({fmtRelative(c.closes)})</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
      <NewCycleDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

function NewCycleDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const jobs = useJobs();
  const create = useOpenCycle();
  const nav = useNavigate();
  const [jobIds, setJobIds] = useState<string[]>([]);
  const [opens, setOpens] = useState(() => isoToLocalInput(new Date().toISOString()));
  const [closes, setCloses] = useState(() => isoToLocalInput(addDays(new Date(), 14).toISOString()));
  const allowName = isMocked('bidding.open');
  const [name, setName] = useState('');
  const jobsValid = validJobs(jobIds) && (!jobs.isSuccess || jobIds.every((id) => jobs.data.some((j) => j.id === id)));
  const valid = jobsValid && orderedTimes(opens, closes) && !create.isPending;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>New bid cycle</DialogTitle><DialogDescription>POST /v1/bid-cycles. Eligible employees are notified when the cycle opens. Times in {TZ}.</DialogDescription></DialogHeader>
        <FormGrid>
          <Field label="Name" htmlFor="bc-name" className="sm:col-span-2" hint={allowName ? undefined : 'Not supported by the backend yet'}><Input id="bc-name" value={name} onChange={(e) => setName(e.target.value)} disabled={!allowName} /></Field>
          <Field label="Opens" required htmlFor="bc-open" error={!validLocalTime(opens) ? 'Enter a valid opening time' : undefined}><Input id="bc-open" type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} /></Field>
          <Field label="Closes" required htmlFor="bc-close" error={!validLocalTime(closes) ? 'Enter a valid closing time' : validLocalTime(opens) && !orderedTimes(opens, closes) ? 'Must be after opening' : undefined}><Input id="bc-close" type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} /></Field>
          <Field label="Job postings" required className="sm:col-span-2" error={!jobIds.length ? 'Select at least one job' : !jobsValid ? 'Choose valid, distinct jobs' : undefined}>
            <CodesField source="jobs.list" noun="job IDs" ariaLabel="Job postings" options={(jobs.data ?? []).map((j) => ({ value: j.id, label: `${j.code} · ${j.name}` }))} value={jobIds} onChange={setJobIds} />
          </Field>
        </FormGrid>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!valid} loading={create.isPending} onClick={() => {
            if (!valid) return;
            create.mutate({ body: {
              ...bidCyclePayload({ jobIds: jobIds.map((id) => id.trim()), opens: localInputToIso(opens), closes: localInputToIso(closes) }),
              ...(allowName && name.trim() ? { name: name.trim() } : {}),
            } }, { onSuccess: (c) => {
              setJobIds([]);
              setName('');
              onOpenChange(false);
              if (c?.id && !endpointAvailable('bidding.cycles')) nav('/bidding/' + encodeURIComponent(c.id));
            } });
          }}>Create cycle</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
