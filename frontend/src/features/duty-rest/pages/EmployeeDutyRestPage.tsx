import { windowLabel } from '@/features/duty-rest/windows';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addHours, differenceInMinutes, parseISO, subDays } from 'date-fns';
import { ArrowLeft, CheckCircle2, Clock, Info, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Can, DescriptionList, ErrorState, Field, MockBadge, PageHeader, StatusBadge, TableSkeleton, WindowBar } from '@/components/common';
import { useEmployee } from '@/features/employees/api';
import { TZ, fmtDateTime, fmtDayTime, fmtMinutes, fmtRelative, fmtTime, isoToLocalInput, localInputToIso } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DutyRestStatus } from '@/types/domain';
import { useDutyProjection, useDutyStatus } from '../api';
import { DutyHistory } from '../components/DutyHistory';
import { RecordTimeDialog } from '../components/RecordTimeDialog';

export function EmployeeDutyRestPage() {
  const { employeeId = '' } = useParams();
  const q = useDutyStatus(employeeId);
  const e = useEmployee(employeeId);
  const [recordOpen, setRecordOpen] = useState(false);
  if (q.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (q.isError || !q.data) return <ErrorState page error={q.error ?? new Error('No duty/rest status')} onRetry={() => q.refetch()} />;
  const d = q.data;
  const name = e.data?.name ?? d.employeeName ?? employeeId;
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/duty-rest"><ArrowLeft /> Duty & rest</Link></Button>
      <PageHeader
        title={name}
        description={`${e.data?.number ?? ''} ${e.data?.craft ? `· ${e.data.craft}` : ''}`}
        sources={['dutyRest.status']}
        meta={<span className="flex items-center gap-2"><StatusBadge status={d.state} />Evaluated {fmtRelative(d.evaluatedAt)} · rule <span className="font-mono">{d.ruleVersion}</span></span>}
        actions={<Can permission="time:write"><Button variant="outline" onClick={() => setRecordOpen(true)}><Clock /> Record time</Button></Can>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Rolling windows</CardTitle><CardDescription>Used vs. limit as returned by the compliance service.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {d.windows.length ? d.windows.map((w) => <WindowBar key={w.window} label={windowLabel(w.window)} used={w.usedMinutes} limit={w.limitMinutes} />) : <p className="text-sm text-muted-foreground">No windows returned.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Current status</CardTitle></CardHeader>
          <CardContent>
            <DescriptionList columns={2} items={[
              { label: 'Current duty', value: fmtMinutes(d.currentDutyMinutes) },
              { label: 'Remaining duty', value: fmtMinutes(d.remainingDutyMinutes) },
              ...(d.restMinutesRemaining != null ? [{ label: 'Rest remaining', value: fmtMinutes(d.restMinutesRemaining) }] : []),
              ...(d.reportedStatus && d.state === 'UNKNOWN' ? [{ label: 'Status sent by the backend', value: d.reportedStatus.replace(/_/g, ' ').toLowerCase() }] : []),
              ...(d.eligible === false ? [{ label: 'Eligible for duty', value: 'No' }] : []),
              { label: 'Rest completed', value: fmtMinutes(d.completedRestMinutes) },
              { label: 'Rest required', value: fmtMinutes(d.requiredRestMinutes) },
              { label: 'Time to limit', value: d.timeToLimitMinutes == null ? '—' : fmtMinutes(d.timeToLimitMinutes) },
              { label: 'Projected available', value: fmtDayTime(d.projectedAvailableAt) },
            ]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Info className="h-4 w-4" />Explanation</CardTitle><CardDescription>From the backend rule engine.</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{d.explanation || 'No explanation provided.'}</p>
            <p className="text-xs text-muted-foreground">Rule version <span className="font-mono">{d.ruleVersion}</span> · evaluated {fmtDateTime(d.evaluatedAt)}</p>
          </CardContent>
        </Card>
      </div>
      <DutyTimeline d={d} />
      <DutyHistory employeeId={employeeId} />
      <ProjectionTool key={employeeId} employeeId={employeeId} />
      <RecordTimeDialog open={recordOpen} onOpenChange={setRecordOpen} employeeId={employeeId} />
    </div>
  );
}

function DutyTimeline({ d }: { d: DutyRestStatus }) {
  const end = new Date();
  const start = subDays(end, 7);
  const span = differenceInMinutes(end, start);
  const segs = useMemo(() => (d.timeline ?? []).filter((s) => parseISO(s.end) > start), [d.timeline, start]);
  const pct = (iso: string) => Math.max(0, Math.min(100, (differenceInMinutes(parseISO(iso), start) / span) * 100));
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div><CardTitle>Last 7 days</CardTitle><CardDescription>Duty and rest periods ({TZ}).</CardDescription></div>
        <div className="flex gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary" />Duty</span><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-cyan/40" />Rest</span></div>
      </CardHeader>
      <CardContent>
        {!segs.length ? <p className="text-sm text-muted-foreground">No timeline returned by the backend for this period.</p> : (
          <div className="space-y-1">
            <div className="relative h-10 overflow-hidden rounded-md bg-muted">
              {segs.map((s, i) => {
                const l = pct(s.start);
                const w = Math.max(0.4, pct(s.end) - l);
                return <span key={i} className={cn('absolute inset-y-1 rounded-sm ring-1 ring-card', s.kind === 'DUTY' ? 'bg-primary' : 'bg-cyan/40')} style={{ left: `${l}%`, width: `${w}%` }} title={`${s.kind === 'DUTY' ? 'Duty' : 'Rest'} ${fmtDayTime(s.start)} – ${fmtDayTime(s.end)} (${fmtMinutes(differenceInMinutes(parseISO(s.end), parseISO(s.start)))})`} />;
              })}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground tabular">{Array.from({ length: 8 }, (_, i) => <span key={i}>{fmtDayTime(addHours(start, i * 24)).split(',')[0]}</span>)}</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ProjectionTool({ employeeId }: { employeeId: string }) {
  const [start, setStart] = useState(() => isoToLocalInput(addHours(new Date(), 2).toISOString()));
  const [minutes, setMinutes] = useState('480');
  const [run, setRun] = useState<{ start: string; minutes: number } | null>(null);
  const p = useDutyProjection(employeeId, run?.start ?? '', run?.minutes ?? 0, !!run);
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0"><CardTitle>Projection</CardTitle><MockBadge sources={['dutyRest.projection']} /></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">Ask the compliance service whether a prospective assignment would be allowed.</p>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Start" htmlFor="pj-start"><Input id="pj-start" type="datetime-local" value={start} onChange={(e) => { setRun(null); setStart(e.target.value); }} className="w-56" /></Field>
          <Field label="Duration (minutes)" htmlFor="pj-min"><Input id="pj-min" type="number" min={1} value={minutes} onChange={(e) => { setRun(null); setMinutes(e.target.value); }} className="w-32" /></Field>
          <Button onClick={() => setRun({ start: localInputToIso(start), minutes: Number(minutes) })} disabled={!start || !Number.isSafeInteger(Number(minutes)) || Number(minutes) < 1} loading={p.isFetching}>Project</Button>
        </div>
        {run && !p.isFetching && (p.isError ? <ErrorState error={p.error} compact onRetry={() => p.refetch()} /> : p.data && (
          <div className={cn('rounded-lg border p-3 text-sm', p.data.allowed == null ? 'border-warning/40 bg-warning/5' : p.data.allowed ? 'border-success/40 bg-success/5' : 'border-destructive/40 bg-destructive/5')}>
            <p className="flex items-center gap-2 font-semibold">{p.data.allowed == null ? <Info className="h-4 w-4" /> : p.data.allowed ? <CheckCircle2 className="h-4 w-4 text-success" /> : <ShieldAlert className="h-4 w-4 text-destructive" />}{p.data.allowed == null ? 'The backend did not state whether this is allowed' : p.data.allowed ? 'Allowed' : 'Not allowed'} · projected <StatusBadge status={p.data.projectedState} /></p>
            <p className="mt-1 text-xs text-muted-foreground">Ends {fmtDateTime(p.data.projectedEnd)} ({fmtTime(p.data.projectedEnd)}) · rule {p.data.ruleVersion}</p>
            {p.data.violations.length > 0 && <ul className="mt-2 list-inside list-disc">{p.data.violations.map((v) => <li key={v}>{v}</li>)}</ul>}
            {p.data.explanation && <p className="mt-2 text-xs">{p.data.explanation}</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
