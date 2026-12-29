import { useCallback, useEffect, useState } from 'react';
import { CloudDownload, Plus, Printer, Send, Trash2, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, Field, MockBadge, PageHeader, StatusBadge } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { normalizeBoard } from '@/features/boards/api';
import { normalizeVacancy } from '@/features/vacancies/api';
import { useOnline } from '@/hooks';
import { request, asArray } from '@/lib/api/client';
import { useApiMutation } from '@/lib/api/hooks';
import { useAuthStore } from '@/lib/auth/store';
import { CALL_OUTCOMES } from '@/lib/constants';
import { fmtDateTime, fmtDayTime, fmtRelative, localInputToIso, isoToLocalInput } from '@/lib/format';
import { MAX_AGE_HOURS, deleteOutageDraft, loadOutageDraft, loadSnapshot, saveOutageDraft, saveSnapshot, snapshotsEnabled, type OutageDraft, type Snapshot } from '@/lib/offline/snapshots';
import { uuid } from '@/lib/utils';
import type { Board, Vacancy } from '@/types/domain';
import { toast } from 'sonner';

const stale = (s?: Snapshot | null) => !!s && Date.now() - new Date(s.savedAt).getTime() > 2 * 3_600_000;

export function OfflinePage() {
  const online = useOnline();
  const actorId = useAuthStore((s) => s.user?.userId ?? '');
  const enabled = snapshotsEnabled();
  const [boards, setBoards] = useState<Snapshot<Board[]> | null>(null);
  const [vacancies, setVacancies] = useState<Snapshot<Vacancy[]> | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setBoards(await loadSnapshot<Board[]>('boards', actorId));
    setVacancies(await loadSnapshot<Vacancy[]>('vacancies', actorId));
  }, [actorId]);
  useEffect(() => { if (enabled) void reload(); }, [enabled, reload]);

  const capture = async () => {
    setBusy(true);
    try {
      const list = asArray<Board>(await request('boards.list')).map((b) => normalizeBoard(b as never));
      const full = await Promise.all(list.map(async (b) => normalizeBoard((await request<Board>('boards.get', { params: { id: b.id } })) as never)));
      // Only operational fields are retained — no contact details.
      await saveSnapshot('boards', actorId, full.map((b) => ({ ...b, members: b.members.map(({ employeeId, name, number, position, craft, availability, restStatus, availableAt }) => ({ employeeId, name, number, position, craft, availability, restStatus, availableAt })) })));
      await saveSnapshot('vacancies', actorId, asArray<Vacancy>(await request('vacancies.listOpen')).map((v) => normalizeVacancy(v as never)));
      await reload();
      toast.success('Offline snapshot captured');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Snapshot failed');
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Offline & outage" description="Read-only continuity views and an outage log for when the network or CrewRail is unavailable." icon={<WifiOff />}
        meta={<StatusBadge status={online ? 'CONNECTED' : 'DISCONNECTED'} label={online ? 'Online' : 'Offline'} />}
        actions={<Button variant="outline" onClick={() => window.print()} className="no-print"><Printer /> Print</Button>} />
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm">
          <div className="mr-auto space-y-1">
            <p className="font-medium">{enabled ? 'Offline snapshots are enabled for this deployment' : 'Offline snapshots are disabled by policy'}</p>
            <p className="text-xs text-muted-foreground">{enabled ? `Boards and open vacancies are stored on this device for up to ${MAX_AGE_HOURS} h, for your account only, and wiped at sign-out. No contact details are stored.` : 'Set VITE_OFFLINE_SNAPSHOTS=true only where approved by security policy. Live calling, assignments and all changes are always disabled offline.'}</p>
          </div>
          {enabled && <Button endpoint="boards.list" disabled={!online} loading={busy} onClick={capture}><CloudDownload /> Capture snapshot now</Button>}
        </CardContent>
      </Card>
      <Tabs defaultValue="boards">
        <TabsList variant="line" className="no-print"><TabsTrigger value="boards">Boards snapshot</TabsTrigger><TabsTrigger value="vacancies">Vacancies snapshot</TabsTrigger><TabsTrigger value="outage">Outage log</TabsTrigger></TabsList>
        <TabsContent value="boards">
          {!enabled ? <EmptyState icon={<WifiOff />} title="Snapshots disabled" description="This deployment does not store operational data on devices." /> : !boards ? <EmptyState title="No snapshot on this device" description={online ? 'Capture a snapshot while online.' : 'No snapshot was captured before the outage.'} /> : (
            <div className="space-y-4">
              <SnapshotMeta snap={boards} />
              {boards.data.map((b) => (
                <Card key={b.id} className="break-inside-avoid">
                  <CardHeader className="pb-2"><CardTitle className="text-base">{b.name}</CardTitle><CardDescription>{b.terminalName} · {b.type.replace(/_/g, ' ').toLowerCase()}</CardDescription></CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader><TableRow><TableHead className="w-12">#</TableHead><TableHead>Employee</TableHead><TableHead>Classification</TableHead><TableHead>Availability</TableHead><TableHead>Rest</TableHead><TableHead>Available at</TableHead></TableRow></TableHeader>
                      <TableBody>{b.members.map((m) => <TableRow key={m.employeeId}><TableCell className="tabular font-semibold">{m.position}</TableCell><TableCell>{m.name} <span className="text-xs text-muted-foreground">#{m.number}</span></TableCell><TableCell>{m.craft}</TableCell><TableCell><StatusBadge status={m.availability} /></TableCell><TableCell><StatusBadge status={m.restStatus} /></TableCell><TableCell>{m.availableAt ? fmtDayTime(m.availableAt) : '—'}</TableCell></TableRow>)}</TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="vacancies">
          {!enabled ? <EmptyState icon={<WifiOff />} title="Snapshots disabled" /> : !vacancies ? <EmptyState title="No snapshot on this device" /> : (
            <div className="space-y-3">
              <SnapshotMeta snap={vacancies} />
              <Card><CardContent className="p-0"><Table>
                <TableHeader><TableRow><TableHead>Vacancy</TableHead><TableHead>Job / train</TableHead><TableHead>Position</TableHead><TableHead>Terminal</TableHead><TableHead>Starts</TableHead><TableHead>Priority</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>{vacancies.data.map((v) => <TableRow key={v.id}><TableCell className="font-mono text-xs">{v.id}</TableCell><TableCell>{v.trainNumber ?? v.jobName}</TableCell><TableCell>{v.position}</TableCell><TableCell>{v.terminalName}</TableCell><TableCell>{fmtDayTime(v.startAt)}</TableCell><TableCell><StatusBadge status={v.priority} /></TableCell><TableCell><StatusBadge status={v.status} /></TableCell></TableRow>)}</TableBody>
              </Table></CardContent></Card>
            </div>
          )}
        </TabsContent>
        <TabsContent value="outage"><OutageLog actorId={actorId} online={online} /></TabsContent>
      </Tabs>
    </div>
  );
}

function SnapshotMeta({ snap }: { snap: Snapshot }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Badge tone={stale(snap) ? 'warning' : 'info'}>Snapshot {fmtRelative(snap.savedAt)}</Badge>
      <span className="text-muted-foreground">Captured {fmtDateTime(snap.savedAt)}. Read-only — positions and availability may have changed since.</span>
      {stale(snap) && <span className="font-medium text-amber-700 dark:text-warning">Older than 2 hours: verify with the crew office before acting.</span>}
    </div>
  );
}

function OutageLog({ actorId, online }: { actorId: string; online: boolean }) {
  const terminals = useTerminals();
  const submit = useApiMutation('offline.outageReport', { invalidate: [['approvals']], success: 'Outage log submitted for supervisor review' });
  const [d, setD] = useState<OutageDraft | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  useEffect(() => { void loadOutageDraft(actorId).then((x) => setD(x ?? { id: uuid(), actorId, startedAt: new Date().toISOString(), terminal: '', summary: '', manualCalls: [], updatedAt: new Date().toISOString() })); }, [actorId]);
  useEffect(() => {
    if (!d) return;
    const t = setTimeout(() => { void saveOutageDraft({ ...d, updatedAt: new Date().toISOString() }).then(() => setSavedAt(new Date().toISOString())); }, 600);
    return () => clearTimeout(t);
  }, [d]);
  if (!d) return null;
  const valid = !!d.terminal && d.summary.trim().length >= 10 && d.manualCalls.every((c) => c.employee && c.vacancy && c.at);
  return (
    <Card>
      <CardHeader className="flex-row items-start gap-2 space-y-0">
        <div className="mr-auto"><CardTitle>Outage log</CardTitle><CardDescription>Record manual calls made by phone during an outage. Saved on this device as you type; submit when back online for supervisor review. Nothing here changes boards or assignments directly.</CardDescription></div>
        <MockBadge sources={['offline.outageReport']} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Outage started" htmlFor="o-start"><Input id="o-start" type="datetime-local" value={isoToLocalInput(d.startedAt)} onChange={(e) => setD({ ...d, startedAt: localInputToIso(e.target.value) })} /></Field>
          <Field label="Terminal" required htmlFor="o-term"><NativeSelect id="o-term" value={d.terminal} onChange={(e) => setD({ ...d, terminal: e.target.value })}><option value="">Select…</option>{(terminals.data ?? []).map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}</NativeSelect></Field>
          <Field label="Summary" required htmlFor="o-sum" className="sm:col-span-2" error={d.summary && d.summary.trim().length < 10 ? 'At least 10 characters' : undefined}><Textarea id="o-sum" rows={3} value={d.summary} onChange={(e) => setD({ ...d, summary: e.target.value })} /></Field>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Manual calls ({d.manualCalls.length})</p>
          {d.manualCalls.map((c, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_150px_190px_auto]">
              <Input aria-label="Employee" placeholder="Employee name / #" value={c.employee} onChange={(e) => setD({ ...d, manualCalls: d.manualCalls.map((x, k) => (k === i ? { ...x, employee: e.target.value } : x)) })} />
              <Input aria-label="Vacancy" placeholder="Vacancy / train" value={c.vacancy} onChange={(e) => setD({ ...d, manualCalls: d.manualCalls.map((x, k) => (k === i ? { ...x, vacancy: e.target.value } : x)) })} />
              <NativeSelect aria-label="Outcome" value={c.outcome} onChange={(e) => setD({ ...d, manualCalls: d.manualCalls.map((x, k) => (k === i ? { ...x, outcome: e.target.value } : x)) })}>{CALL_OUTCOMES.map((o) => <option key={o} value={o}>{o.replace('_', ' ').toLowerCase()}</option>)}</NativeSelect>
              <Input aria-label="Time" type="datetime-local" value={isoToLocalInput(c.at)} onChange={(e) => setD({ ...d, manualCalls: d.manualCalls.map((x, k) => (k === i ? { ...x, at: localInputToIso(e.target.value) } : x)) })} />
              <Button variant="ghost" size="icon-sm" aria-label="Remove call" onClick={() => setD({ ...d, manualCalls: d.manualCalls.filter((_, k) => k !== i) })}><Trash2 /></Button>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setD({ ...d, manualCalls: [...d.manualCalls, { employee: '', vacancy: '', outcome: 'ACCEPTED', at: new Date().toISOString() }] })}><Plus /> Add manual call</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <span className="text-xs text-muted-foreground">{savedAt ? `Draft saved on this device ${fmtRelative(savedAt)}` : 'Draft not yet saved'}</span>
          <Button endpoint="offline.outageReport" disabled={!online || !valid} loading={submit.isPending} title={!online ? 'Reconnect to submit' : undefined}
            onClick={async () => { await submit.mutateAsync({ body: { startedAt: d.startedAt, endedAt: new Date().toISOString(), terminal: d.terminal, summary: d.summary, manualCalls: d.manualCalls }, idempotencyKey: d.id }); await deleteOutageDraft(d.id); setD({ id: uuid(), actorId, startedAt: new Date().toISOString(), terminal: '', summary: '', manualCalls: [], updatedAt: new Date().toISOString() }); }}>
            <Send /> {online ? 'Submit for review' : 'Submit when online'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
