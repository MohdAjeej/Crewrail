import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { ConfirmDialog, Field, MockBadge } from '@/components/common';
import { usePostTimeRecords } from '@/features/attendance/api';
import { checkTimeRows } from '@/features/attendance/timeImport';
import { useEmployees } from '@/features/employees/api';
import { useTerminals } from '@/features/master-data/api';
import { useOnline } from '@/hooks';
import { endpointAvailable } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { useApiMutation } from '@/lib/api/hooks';
import { usePermission } from '@/lib/auth/store';
import { CALL_OUTCOMES } from '@/lib/constants';
import { fmtRelative, isoToLocalInput, localInputToIso } from '@/lib/format';
import { exportRows, type ExportFormat } from '@/lib/export';
import type { OutageDraft } from '@/lib/offline/snapshots';
import { openItems, outageProblems, outageRows } from '../outage';

const REVIEW_AVAILABLE = endpointAvailable('offline.outageReport');
const ANSWERED = ['validation', 'forbidden', 'unauthorized', 'not_found', 'rate_limited', 'conflict', 'insecure', 'not_implemented'];
type Call = OutageDraft['manualCalls'][number];
type Time = NonNullable<OutageDraft['dutyTimes']>[number];

export function OutageLog({ d, onChange, onClosed, savedAt }: { d: OutageDraft; onChange: (d: OutageDraft) => void; onClosed: () => Promise<void>; savedAt: string | null }) {
  const online = useOnline();
  const terminals = useTerminals();
  const employees = useEmployees();
  const canTime = usePermission('time:write');
  const post = usePostTimeRecords();
  const submit = useApiMutation('offline.outageReport', { invalidate: [['approvals']], success: 'Outage log submitted for supervisor review' });
  const [sending, setSending] = useState(false);
  const [confirm, setConfirm] = useState<'close' | 'discard' | null>(null);
  const times = useMemo(() => d.dutyTimes ?? [], [d.dutyTimes]);
  // Same checks as a file import: known employee, valid order, no overlap, nothing in the future.
  const checked = useMemo(() => checkTimeRows(times.map((t) => ({ employee: t.employee, onDuty: t.onDuty, offDuty: t.offDuty })), employees.data ?? []), [times, employees.data]);
  const problems = outageProblems(d);
  const open = openItems(d);
  const setCall = (i: number, patch: Partial<Call>) => onChange({ ...d, manualCalls: d.manualCalls.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const setTime = (i: number, patch: Partial<Time>) => onChange({ ...d, dutyTimes: times.map((x, k) => (k === i ? { ...x, state: undefined, message: undefined, ...patch } : x)) });
  const sendable = times.filter((t, i) => (!t.state || t.state === 'failed') && checked[i] && !checked[i].errors.length);

  const sendTimes = async () => {
    setSending(true);
    const next = [...times];
    try {
      for (let i = 0; i < next.length; i++) {
        const row = checked[i];
        if (!sendable.includes(times[i]) || !row?.employeeId) continue;
        let stop = false;
        try {
          await post({ employeeId: row.employeeId, onDuty: row.onDuty!, offDuty: row.offDuty! }, row.employeeName);
          next[i] = { ...next[i], state: 'saved', message: undefined };
        } catch (e) {
          const refused = !navigator.onLine || (e instanceof ApiError && ANSWERED.includes(e.kind));
          next[i] = { ...next[i], state: refused ? 'failed' : 'unknown', message: refused ? (e instanceof Error ? e.message : 'Not saved') : 'No clear answer. Check the duty status of this employee before sending it again.' };
          stop = e instanceof ApiError && ['forbidden', 'unauthorized', 'insecure', 'network'].includes(e.kind);
        }
        onChange({ ...d, dutyTimes: [...next] });
        if (stop) break;
      }
    } finally {
      setSending(false);
    }
    const saved = next.filter((t) => t.state === 'saved').length;
    if (saved === next.length) toast.success('All duty times are in CrewRail'); else toast.warning(`${next.length - saved} duty times still need attention`);
  };
  const download = (format: ExportFormat) => exportRows(format, outageRows(d, checked), [{ key: 'entry', label: 'Entry' }, { key: 'employee', label: 'Employee' }, { key: 'subject', label: 'Vacancy / summary' }, { key: 'from', label: 'Time or start (UTC)' }, { key: 'to', label: 'End (UTC)' }, { key: 'result', label: 'Result' }, { key: 'terminal', label: 'Terminal' }, { key: 'started', label: 'Outage start (UTC)' }, { key: 'ended', label: 'Outage end (UTC)' }], 'outage-log', `Outage log ${d.terminal}`);

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-2 space-y-0">
        <div className="mr-auto"><CardTitle>Outage log</CardTitle><CardDescription>Write down what is done by phone or on paper during an outage. Saved on this device as you type and removed when you sign out, so download it before signing out. Phone calls are entered on their vacancy afterwards.</CardDescription></div>
        {REVIEW_AVAILABLE && <MockBadge sources={['offline.outageReport']} />}
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Outage started" required htmlFor="o-start"><Input id="o-start" type="datetime-local" value={isoToLocalInput(d.startedAt)} onChange={(e) => onChange({ ...d, startedAt: localInputToIso(e.target.value) })} /></Field>
          <Field label="Outage ended" htmlFor="o-end" error={d.endedAt && d.endedAt <= d.startedAt ? 'Must be after the start' : undefined}><Input id="o-end" type="datetime-local" value={isoToLocalInput(d.endedAt ?? '')} onChange={(e) => onChange({ ...d, endedAt: localInputToIso(e.target.value) || undefined })} /></Field>
          <Field label="Terminal" required htmlFor="o-term">
            {terminals.data?.length ? <NativeSelect id="o-term" value={d.terminal} onChange={(e) => onChange({ ...d, terminal: e.target.value })}><option value="">Select…</option>{d.terminal && !terminals.data.some((t) => t.name === d.terminal) && <option value={d.terminal}>{d.terminal}</option>}{terminals.data.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}</NativeSelect>
              : <Input id="o-term" value={d.terminal} onChange={(e) => onChange({ ...d, terminal: e.target.value })} placeholder="Terminal name" />}
          </Field>
          <Field label="Summary" required htmlFor="o-sum" className="sm:col-span-3" error={d.summary && d.summary.trim().length < 10 ? 'At least 10 characters' : undefined}><Textarea id="o-sum" rows={3} value={d.summary} onChange={(e) => onChange({ ...d, summary: e.target.value })} /></Field>
        </div>

        <section className="space-y-2" aria-label="Phone calls">
          <h3 className="text-sm font-medium">Phone calls ({d.manualCalls.length})</h3>
          {d.manualCalls.map((c, i) => (
            <div key={i} className="grid grid-cols-1 items-center gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_150px_190px_auto_auto]">
              <Input aria-label="Employee" placeholder="Employee name / #" value={c.employee} onChange={(e) => setCall(i, { employee: e.target.value })} />
              <Input aria-label="Vacancy" placeholder="Vacancy / train" value={c.vacancy} onChange={(e) => setCall(i, { vacancy: e.target.value })} />
              <NativeSelect aria-label="Outcome" value={c.outcome} onChange={(e) => setCall(i, { outcome: e.target.value })}>{CALL_OUTCOMES.map((o) => <option key={o} value={o}>{o.replace('_', ' ').toLowerCase()}</option>)}</NativeSelect>
              <Input aria-label="Time" type="datetime-local" value={isoToLocalInput(c.at)} onChange={(e) => setCall(i, { at: localInputToIso(e.target.value) })} />
              <label className="flex items-center gap-2 text-xs"><Checkbox checked={!!c.entered} onCheckedChange={(v) => setCall(i, { entered: v === true })} />Entered in CrewRail</label>
              <Button variant="ghost" size="icon-sm" aria-label="Remove call" onClick={() => onChange({ ...d, manualCalls: d.manualCalls.filter((_, k) => k !== i) })}><Trash2 /></Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => onChange({ ...d, manualCalls: [...d.manualCalls, { employee: '', vacancy: '', outcome: 'ACCEPTED', at: new Date().toISOString() }] })}><Plus /> Add phone call</Button>
            {online && open.calls > 0 && <span className="text-xs text-muted-foreground">Enter each outcome on its <Link to="/vacancies" className="font-medium text-primary underline">vacancy</Link>, then tick it here.</span>}
          </div>
        </section>

        <section className="space-y-2" aria-label="Duty times">
          <h3 className="text-sm font-medium">Duty times ({times.length})</h3>
          {times.map((t, i) => {
            const errors = online && employees.data && t.employee && t.onDuty && t.offDuty && t.state !== 'saved' ? checked[i]?.errors ?? [] : [];
            const locked = t.state === 'saved';
            return (
              <div key={i} className="space-y-1 rounded-lg border p-2">
                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_190px_190px_auto_auto]">
                  <Input aria-label="Employee ID or number" placeholder="Employee ID or number" value={t.employee} disabled={locked} onChange={(e) => setTime(i, { employee: e.target.value })} />
                  <Input aria-label="On duty" type="datetime-local" value={isoToLocalInput(t.onDuty)} disabled={locked} onChange={(e) => setTime(i, { onDuty: localInputToIso(e.target.value) })} />
                  <Input aria-label="Off duty" type="datetime-local" value={isoToLocalInput(t.offDuty)} disabled={locked} onChange={(e) => setTime(i, { offDuty: localInputToIso(e.target.value) })} />
                  <Badge tone={locked ? 'success' : t.state ? 'danger' : 'neutral'}>{locked ? 'Sent' : t.state === 'failed' ? 'Not saved' : t.state === 'unknown' ? 'Check first' : 'Not sent'}</Badge>
                  <Button variant="ghost" size="icon-sm" aria-label="Remove duty time" onClick={() => onChange({ ...d, dutyTimes: times.filter((_, k) => k !== i) })}><Trash2 /></Button>
                </div>
                {checked[i]?.employeeName && <p className="text-xs text-muted-foreground">{checked[i].employeeName}</p>}
                {(errors.length > 0 || t.message) && <p role="alert" className="text-xs font-medium text-destructive">{[...errors, t.message].filter(Boolean).join('; ')}</p>}
                {t.state === 'unknown' && <Button size="sm" variant="outline" onClick={() => onChange({ ...d, dutyTimes: times.map((x, k) => (k === i ? { ...x, state: 'saved', message: undefined } : x)) })}>It is already in CrewRail</Button>}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => onChange({ ...d, dutyTimes: [...times, { employee: '', onDuty: '', offDuty: '' }] })}><Plus /> Add duty time</Button>
            {times.length > 0 && canTime && <Button size="sm" disabled={!online || !sendable.length} loading={sending} onClick={sendTimes}><Send /> {online ? `Send ${sendable.length || ''} duty times` : 'Send when online'}</Button>}
            {times.length > 0 && !canTime && <span className="text-xs text-muted-foreground">Your role cannot record duty time. Download the log for someone who can.</span>}
          </div>
        </section>

        <div className="space-y-3 border-t pt-3">
          {problems.length > 0 && <ul className="list-inside list-disc text-xs text-muted-foreground">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-xs text-muted-foreground">{savedAt ? `Saved on this device ${fmtRelative(savedAt)}` : 'Not saved yet'}{open.calls + open.times > 0 ? ` · ${open.calls} calls and ${open.times} duty times still to enter` : ''}</span>
            <Button variant="ghost" onClick={() => setConfirm('discard')}>Discard</Button>
            <Button variant="outline" onClick={() => download('CSV')}><Download /> CSV</Button>
            <Button variant="outline" onClick={() => download('PDF')}><Download /> PDF</Button>
            {REVIEW_AVAILABLE ? (
              <Button disabled={!online || problems.length > 0} loading={submit.isPending} title={!online ? 'Reconnect to submit' : undefined}
                onClick={async () => { await submit.mutateAsync({ body: { startedAt: d.startedAt, endedAt: d.endedAt ?? new Date().toISOString(), terminal: d.terminal, summary: d.summary, manualCalls: d.manualCalls.map(({ employee, vacancy, outcome, at }) => ({ employee, vacancy, outcome, at })) }, idempotencyKey: d.id }); await onClosed(); }}>
                <Send /> {online ? 'Submit for review' : 'Submit when online'}
              </Button>
            ) : <Button disabled={!online || problems.length > 0 || open.calls + open.times > 0} onClick={() => setConfirm('close')}><CheckCircle2 /> Close outage</Button>}
          </div>
        </div>
      </CardContent>
      <ConfirmDialog open={confirm === 'close'} onOpenChange={(o) => !o && setConfirm(null)} title="Close this outage?" confirmLabel="Download and close"
        description="Everything is entered in CrewRail. The log is downloaded as a PDF for the supervisor and then removed from this device."
        onConfirm={async () => { await download('PDF'); await onClosed(); setConfirm(null); toast.success('Outage closed'); }} />
      <ConfirmDialog open={confirm === 'discard'} onOpenChange={(o) => !o && setConfirm(null)} title="Discard this log?" destructive confirmLabel="Discard log"
        description="The log is removed from this device and cannot be brought back. Duty times already sent stay in CrewRail." onConfirm={async () => { await onClosed(); setConfirm(null); }} />
    </Card>
  );
}
