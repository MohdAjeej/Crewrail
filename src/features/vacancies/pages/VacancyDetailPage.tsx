import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, PhoneCall, Siren } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Can, ConfirmDialog, DescriptionList, EmptyState, ErrorState, MockBadge, PageHeader, QueryState, StatusBadge, TableSkeleton, Timeline } from '@/components/common';
import { CallPanel } from '@/features/calling/components/CallPanel';
import { StartCallDialog } from '@/features/calling/components/StartCallDialog';
import { useSessionCalls } from '@/features/calling/api';
import { useLiveEvent } from '@/lib/realtime';
import { useOnline } from '@/hooks';
import { fmtDateTime, fmtMinutes, fmtRelative } from '@/lib/format';
import { useCancelVacancy, useEscalateVacancy, useVacancy, useVacancyHistory } from '../api';
import { EligibleCrewList } from '../components/EligibleCrewList';

export function VacancyDetailPage() {
  const { id = '' } = useParams();
  const q = useVacancy(id);
  useLiveEvent('call', () => void q.refetch());
  const online = useOnline();
  const [callOpen, setCallOpen] = useState(false);
  const [confirm, setConfirm] = useState<'cancel' | 'escalate' | null>(null);
  const cancel = useCancelVacancy();
  const escalate = useEscalateVacancy();
  const sessionCall = useSessionCalls().find((c) => c.vacancyId === id);

  if (q.isLoading) return <TableSkeleton rows={8} cols={3} />;
  if (q.isError || !q.data) return <ErrorState error={q.error ?? new Error('Vacancy not found')} onRetry={() => q.refetch()} />;
  const v = q.data;
  const open = ['OPEN', 'ESCALATED', 'UNKNOWN'].includes(v.status);
  const live = open || v.status === 'CALLING';
  // The open list may not say which call is running, so fall back to the one started here.
  const callId = v.activeCallId ?? sessionCall?.id;

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/vacancies"><ArrowLeft /> Vacancies</Link></Button>
      <PageHeader
        title={`${v.trainNumber ?? v.jobName ?? v.jobId} · ${v.position ?? 'Vacancy'}`}
        description={`${v.id} · ${v.boardName ?? v.boardId}`}
        sources={['vacancies.listOpen']}
        meta={<span className="flex items-center gap-2"><StatusBadge status={v.status} pulse={v.status === 'CALLING'} /><StatusBadge status={v.priority} />{v.escalationLevel ? <Badge tone="danger">Escalation L{v.escalationLevel}</Badge> : null}</span>}
        actions={
          <div className="flex flex-wrap gap-2">
            {live && <Can permission="vacancies:write"><Button variant="ghost" className="text-destructive" endpoint="vacancies.cancel" onClick={() => setConfirm('cancel')} disabled={!online}><Ban /> Cancel</Button></Can>}
            {live && <Can permission="vacancies:write"><Button variant="outline" endpoint="vacancies.escalate" onClick={() => setConfirm('escalate')} disabled={!online}><Siren /> Escalate</Button></Can>}
            {open && <Can permission="calls:initiate"><Button onClick={() => setCallOpen(true)} disabled={!online} title={!online ? 'Calling is disabled offline' : undefined}><PhoneCall /> Start call</Button></Can>}
          </div>
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <DescriptionList columns={1} items={[
                { label: 'Starts', value: fmtDateTime(v.startAt) },
                { label: 'Expected duration', value: fmtMinutes(v.expectedMinutes) },
                { label: 'Terminal', value: v.terminalName ?? '—' },
                { label: 'Board', value: v.boardId ? <Link className="text-primary hover:underline" to={`/boards/${v.boardId}`}>{v.boardName ?? v.boardId}</Link> : '—' },
                { label: 'Required qualifications', value: <div className="flex flex-wrap gap-1">{v.requiredQualifications.map((q) => <Badge key={q} tone="outline">{q}</Badge>)}</div> },
                { label: 'Reason', value: v.reason ?? '—' },
                { label: 'Created', value: fmtRelative(v.createdAt) },
                { label: 'Filled by', value: v.filledBy ?? '—' },
              ]} />
            </CardContent>
          </Card>
          <HistoryCard id={v.id} />
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2"><CardTitle>Eligible crew</CardTitle><MockBadge sources={['vacancies.eligibleCrew']} /></div>
            <CardDescription>Ranked by the backend, with exclusion reasons. The UI does not alter eligibility.</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[640px] overflow-y-auto"><EligibleCrewList vacancyId={v.id} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Calling</CardTitle><CardDescription>Live attempts and outcomes for this vacancy.</CardDescription></CardHeader>
          <CardContent>{callId ? <CallPanel callId={callId} showLink /> : <EmptyState title="No call to show" description={open ? 'Start a call to contact eligible crew.' : undefined} compact />}</CardContent>
        </Card>
      </div>
      <StartCallDialog vacancy={v} open={callOpen} onOpenChange={setCallOpen} onStarted={() => q.refetch()} />
      <ConfirmDialog open={confirm === 'cancel'} onOpenChange={(o) => !o && setConfirm(null)} title="Cancel this vacancy?" description="Any in-progress call is stopped. This is audited." confirmLabel="Cancel vacancy" destructive requireReason loading={cancel.isPending}
        onConfirm={async ({ reason }) => { await cancel.mutateAsync({ params: { id: v.id }, body: { reason } }); setConfirm(null); }} />
      <ConfirmDialog open={confirm === 'escalate'} onOpenChange={(o) => !o && setConfirm(null)} title="Escalate this vacancy?" description="Notifies supervisors and raises the escalation level." confirmLabel="Escalate" requireReason loading={escalate.isPending}
        onConfirm={async ({ reason }) => { await escalate.mutateAsync({ params: { id: v.id }, body: { note: reason } }); setConfirm(null); }} />
    </div>
  );
}

function HistoryCard({ id }: { id: string }) {
  const q = useVacancyHistory(id);
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0"><CardTitle>History</CardTitle><MockBadge sources={['vacancies.history']} /></CardHeader>
      <CardContent>
        <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No events" compact />}>
          {(rows) => <Timeline items={rows.map((e) => ({ id: e.id, title: e.eventType.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), time: fmtDateTime(e.at), body: <span className="text-xs text-muted-foreground">{[e.actor, e.employee, e.explanation ?? e.reason].filter(Boolean).join(' · ')}</span>, tone: e.eventType.includes('ACCEPTED') ? 'success' : e.eventType.includes('ESCALATED') || e.eventType.includes('REFUSED') ? 'danger' : 'info' }))} />}
        </QueryState>
      </CardContent>
    </Card>
  );
}
