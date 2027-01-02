import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, ChevronRight, Mail, MessageSquare, Phone, ShieldQuestion, Smartphone, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NativeSelect, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog, EmptyState, ErrorState, Field, MockBadge, StatusBadge, TableSkeleton } from '@/components/common';
import { useEligibleCrew } from '@/features/vacancies/api';
import { useEmployeeLookup } from '@/features/employees/names';
import { useOnline } from '@/hooks';
import { usePermission } from '@/lib/auth/store';
import { CALL_OUTCOMES, CHANNEL_LABEL, OVERRIDE_REASONS } from '@/lib/constants';
import { fmtDayTime, fmtRelative, fmtTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { overridePayload, outcomePayload } from '@/lib/api/payloads';
import type { Call, CallAttempt } from '@/types/domain';
import { useAdvanceCall, useCall, useCancelCall, useRecordOutcome, useRequestOverride } from '../api';

const CH_ICON: Partial<Record<CallAttempt['channel'], typeof Phone>> = { SMS: MessageSquare, VOICE: Phone, EMAIL: Mail, IN_APP: Smartphone };
/** A call without a status may still be running, so its actions stay available and the backend decides. */
const ACTIVE = ['IN_PROGRESS', 'AWAITING_APPROVAL', 'UNKNOWN'];
// The collection always sends a note with an outcome.
const DEFAULT_NOTE = 'Recorded in CrewRail';

export function CallPanel({ callId, showLink }: { callId: string | null; showLink?: boolean }) {
  const q = useCall(callId, 5_000);
  if (!callId) return <EmptyState title="No active call" description="Start a call on a vacancy to see live attempts here." compact />;
  if (q.isLoading) return <TableSkeleton rows={4} cols={2} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} compact onRetry={() => q.refetch()} />;
  return <CallView call={q.data} showLink={showLink} />;
}

export function CallView({ call, showLink }: { call: Call; showLink?: boolean }) {
  const online = useOnline();
  const canRecord = usePermission('calls:record');
  const canInitiate = usePermission('calls:initiate');
  const canOverride = usePermission('calls:override:request');
  const [recordFor, setRecordFor] = useState<CallAttempt | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const advance = useAdvanceCall();
  const cancel = useCancelCall();
  const names = useEmployeeLookup(!!call.assignedEmployeeId);
  const active = ACTIVE.includes(call.status);
  const attempts = [...call.attempts].sort((a, b) => b.sequence - a.sequence);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={call.status} pulse={call.status === 'IN_PROGRESS'} />
        {call.mode !== 'UNKNOWN' && <Badge tone="outline">{call.mode}</Badge>}
        <span className="text-xs text-muted-foreground">Started {fmtRelative(call.startedAt)}{call.startedBy ? ` by ${call.startedBy}` : ''}</span>
        <MockBadge sources={['calls.get']} />
        {showLink && <Link to={`/calling/${call.id}`} className="ml-auto inline-flex items-center text-xs font-medium text-primary hover:underline">Details <ChevronRight className="h-3 w-3" /></Link>}
      </div>
      {call.status === 'AWAITING_APPROVAL' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2.5 text-sm">
          <span>Supervised call — approve contacting the next candidate.</span>
          {canInitiate && <Button size="sm" endpoint="calls.advance" onClick={() => advance.mutate({ params: { id: call.id } })} loading={advance.isPending} disabled={!online}><SkipForward /> Contact next</Button>}
        </div>
      )}
      {call.assignedEmployeeId && <p className="text-sm">Assigned to <Link className="font-medium text-primary hover:underline" to={`/employees/${encodeURIComponent(call.assignedEmployeeId)}`}>{names.get(call.assignedEmployeeId)?.name ?? call.assignedEmployeeId}</Link></p>}
      <ol className="space-y-2" aria-label="Call attempts, most recent first">
        {attempts.map((a) => {
          const Icon = CH_ICON[a.channel] ?? Phone;
          const pending = !a.outcome;
          return (
            <li key={a.id} className={cn('rounded-lg border p-2.5', pending && active && 'border-cyan/50 bg-cyan/5')}>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="h-3.5 w-3.5" aria-label={CHANNEL_LABEL[a.channel] ?? 'Channel not provided'} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold">#{a.sequence} {a.employeeName}</span>
                    <StatusBadge status={a.deliveryStatus} />
                    {a.outcome ? <StatusBadge status={a.outcome} /> : active && <StatusBadge status="CALLING" label="Awaiting response" pulse />}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{CHANNEL_LABEL[a.channel] ?? 'Channel not provided'} · sent {fmtTime(a.startedAt)}{a.respondedAt ? ` · responded ${fmtTime(a.respondedAt)}` : ''}{a.recordedBy ? ` · recorded by ${a.recordedBy}` : ''}</p>
                  {a.note && <p className="mt-1 text-xs italic">“{a.note}”</p>}
                </div>
                {pending && active && canRecord && <Button size="sm" variant="outline" onClick={() => setRecordFor(a)} disabled={!online}>Record outcome</Button>}
              </div>
            </li>
          );
        })}
        {!attempts.length && <li className="text-sm text-muted-foreground">{call.attemptsProvided === false ? 'The backend does not send the call attempts yet, so who was called and their answers cannot be shown or recorded here.' : 'No attempts yet.'}</li>}
      </ol>
      {active && (
        <div className="flex flex-wrap gap-2 border-t pt-3">
          {canOverride && <Button variant="outline" size="sm" onClick={() => setOverrideOpen(true)} disabled={!online}><ShieldQuestion /> Request override</Button>}
          {canInitiate && <Button variant="ghost" size="sm" className="text-destructive" endpoint="calls.cancel" onClick={() => setCancelOpen(true)} disabled={!online}><Ban /> Cancel call</Button>}
        </div>
      )}
      <RecordOutcomeDialog call={call} attempt={recordFor} onClose={() => setRecordFor(null)} />
      <OverrideDialog call={call} open={overrideOpen} onOpenChange={setOverrideOpen} />
      <ConfirmDialog open={cancelOpen} onOpenChange={setCancelOpen} title="Cancel this call?" description="Pending messages are withdrawn and the vacancy returns to Open." confirmLabel="Cancel call" destructive requireReason loading={cancel.isPending}
        onConfirm={async ({ reason }) => { await cancel.mutateAsync({ params: { id: call.id }, body: { reason } }); setCancelOpen(false); }} />
    </div>
  );
}

function RecordOutcomeDialog({ call, attempt, onClose }: { call: Call; attempt: CallAttempt | null; onClose: () => void }) {
  const record = useRecordOutcome();
  const [outcome, setOutcome] = useState('');
  const [note, setNote] = useState('');
  return (
    <Dialog open={!!attempt} onOpenChange={(o) => { if (!o) { setOutcome(''); setNote(''); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record outcome — {attempt?.employeeName}</DialogTitle>
          <DialogDescription>Attempt #{attempt?.sequence} via {attempt ? CHANNEL_LABEL[attempt.channel] ?? 'an unknown channel' : ''}, sent {fmtDayTime(attempt?.startedAt)}.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Outcome">
          {CALL_OUTCOMES.map((o) => (
            <button key={o} type="button" role="radio" aria-checked={outcome === o} onClick={() => setOutcome(o)}
              className={cn('rounded-lg border p-2.5 text-sm font-medium hover:bg-muted/60', outcome === o && 'border-primary bg-primary/5 ring-1 ring-primary')}>
              {o.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
        <Field label="Note" htmlFor="o-note" hint={outcome === 'REFUSED' || outcome === 'UNAVAILABLE' ? 'Recommended for refusals' : undefined}>
          <Textarea id="o-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!outcome} loading={record.isPending} onClick={async () => { await record.mutateAsync({ params: { id: call.id, attemptId: attempt!.id }, body: outcomePayload({ outcome, note: note.trim() || DEFAULT_NOTE }) }); setOutcome(''); setNote(''); onClose(); }}>Record</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OverrideDialog({ call, open, onOpenChange }: { call: Call; open: boolean; onOpenChange: (o: boolean) => void }) {
  const cands = useEligibleCrew(open ? call.vacancyId : null);
  const req = useRequestOverride();
  const [employeeId, setEmployeeId] = useState('');
  const [reasonCode, setReasonCode] = useState('');
  const [note, setNote] = useState('');
  const excluded = (cands.data ?? []).filter((c) => c.eligible !== true);
  const chosen = excluded.find((c) => c.employeeId === employeeId);
  const valid = employeeId && reasonCode && note.trim().length >= 10;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Request override</DialogTitle>
          <DialogDescription>Asks a supervisor to approve calling an employee the backend excluded. Hard-stop duty/rest exclusions cannot be overridden — the backend will refuse them.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Employee" required htmlFor="ov-emp">
            <NativeSelect id="ov-emp" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">{cands.isLoading ? 'Loading…' : cands.isError ? 'Candidates could not be loaded' : excluded.length ? 'Select excluded employee…' : 'No excluded employees'}</option>
              {excluded.map((c) => <option key={c.employeeId} value={c.employeeId}>{c.name} — {c.exclusionReasons[0] ?? 'excluded'}</option>)}
            </NativeSelect>
          </Field>
          {chosen && (
            <div className={cn('rounded-lg border p-2.5 text-xs', chosen.restStatus === 'HARD_STOP' ? 'border-destructive/40 bg-destructive/5 text-destructive' : 'bg-muted/40')}>
              <p className="font-semibold">Backend exclusion reasons</p>
              <ul className="list-inside list-disc">{chosen.exclusionReasons.map((r) => <li key={r}>{r}</li>)}</ul>
              {chosen.restStatus === 'HARD_STOP' && <p className="mt-1 font-semibold">This is a hard-stop: the request will be rejected by the backend.</p>}
            </div>
          )}
          <Field label="Reason" required htmlFor="ov-reason">
            <NativeSelect id="ov-reason" value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
              <option value="">Select…</option>
              {OVERRIDE_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Explanation" required htmlFor="ov-note" error={note && note.trim().length < 10 ? 'At least 10 characters' : undefined}>
            <Textarea id="ov-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!valid} loading={req.isPending} onClick={async () => { await req.mutateAsync({ params: { id: call.id }, body: overridePayload({ employeeId, reasonCode, note: note.trim() }) }); setEmployeeId(''); setReasonCode(''); setNote(''); onOpenChange(false); }}>Submit for approval</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
