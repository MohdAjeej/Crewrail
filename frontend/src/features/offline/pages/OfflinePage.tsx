import { ContractPanel } from '@/features/common/ContractPanel';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudDownload, Printer, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, Field, PageHeader, StatusBadge } from '@/components/common';
import { normalizeBoard } from '@/features/boards/api';
import { normalizeVacancy } from '@/features/vacancies/api';
import { useOnline } from '@/hooks';
import { request, asArray, endpointAvailable } from '@/lib/api/client';
import { useCreatedRecords } from '@/lib/api/hooks';
import { useAuthStore } from '@/lib/auth/store';
import { fmtDateTime, fmtDayTime, fmtRelative } from '@/lib/format';
import { MAX_AGE_HOURS, deleteOutageDraft, loadOutageDraft, loadSnapshot, saveOutageDraft, saveSnapshot, snapshotsEnabled, type OutageDraft, type Snapshot } from '@/lib/offline/snapshots';
import type { Board, Vacancy } from '@/types/domain';
import { toast } from 'sonner';
import { ContinuityExport } from '../components/ContinuityExport';
import { OutageLog } from '../components/OutageLog';
import { Procedures } from '../components/Procedures';
import { newOutage } from '../outage';

const BOARD_LIST = endpointAvailable('boards.list');

const stale = (s?: Snapshot | null) => !!s && Date.now() - new Date(s.savedAt).getTime() > 2 * 3_600_000;

/** The outage log of this user, saved on the device shortly after each change and when the page is left. */
function useOutageDraft(actorId: string) {
  const [draft, setDraft] = useState<OutageDraft | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const pending = useRef<OutageDraft | null>(null);
  const flush = useCallback(async () => {
    const d = pending.current;
    if (!d) return;
    pending.current = null;
    const at = new Date().toISOString();
    try { await saveOutageDraft({ ...d, updatedAt: at }); setSavedAt(at); } catch { toast.error('The outage log could not be saved on this device', { description: 'Download it before you leave the page.' }); }
  }, []);
  useEffect(() => { void loadOutageDraft(actorId).catch(() => null).then((x) => { setDraft(x ?? newOutage(actorId)); setSavedAt(x?.updatedAt ?? null); }); }, [actorId]);
  useEffect(() => {
    if (!draft || draft !== pending.current) return;
    const t = setTimeout(() => void flush(), 500);
    return () => clearTimeout(t);
  }, [draft, flush]);
  useEffect(() => {
    const save = () => void flush();
    window.addEventListener('pagehide', save);
    return () => { window.removeEventListener('pagehide', save); save(); };
  }, [flush]);
  const change = useCallback((d: OutageDraft) => { pending.current = d; setDraft(d); }, []);
  const clear = async () => { pending.current = null; if (draft) await deleteOutageDraft(draft.id); setSavedAt(null); setDraft(newOutage(actorId)); };
  return { draft, savedAt, change, clear };
}

export function OfflinePage() {
  const online = useOnline();
  const actorId = useAuthStore((s) => s.user?.userId ?? '');
  const enabled = snapshotsEnabled();
  const [boards, setBoards] = useState<Snapshot<Board[]> | null>(null);
  const [vacancies, setVacancies] = useState<Snapshot<Vacancy[]> | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('procedures');
  const [ids, setIds] = useState('');
  const known = useCreatedRecords<{ id: string }>('board');
  const outage = useOutageDraft(actorId);

  const reload = useCallback(async () => {
    setBoards(await loadSnapshot<Board[]>('boards', actorId));
    setVacancies(await loadSnapshot<Vacancy[]>('vacancies', actorId));
  }, [actorId]);
  useEffect(() => { if (enabled) void reload(); }, [enabled, reload]);

  const capture = async () => {
    setBusy(true);
    try {
      // Without a board list, the boards are those typed in or created in this session.
      const boardIds = BOARD_LIST ? asArray<Board>(await request('boards.list')).map((b) => normalizeBoard(b as never).id) : [...new Set([...ids.split(',').map((x) => x.trim()).filter(Boolean), ...known.map((b) => b.id)])];
      const full = await Promise.all(boardIds.map(async (id) => normalizeBoard((await request<Board>('boards.get', { params: { id } })) as never)));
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
      <PageHeader title="Offline & outage" description="Fallback procedures, data exports and an outage log for when the network or CrewRail is unavailable." icon={<WifiOff />}
        meta={<StatusBadge status={online ? 'CONNECTED' : 'DISCONNECTED'} label={online ? 'Online' : 'Offline'} />}
        actions={<Button variant="outline" onClick={() => window.print()} className="no-print"><Printer /> Print</Button>} />
      {(tab === 'boards' || tab === 'vacancies') && <Card className="no-print">
        <CardContent className="flex flex-wrap items-end gap-3 p-4 text-sm">
          <div className="mr-auto space-y-1">
            <p className="font-medium">{enabled ? 'Offline snapshots are enabled for this deployment' : 'Offline snapshots are disabled by policy'}</p>
            <p className="text-xs text-muted-foreground">{enabled ? `Boards and open vacancies are stored on this device for up to ${MAX_AGE_HOURS} h, for your account only, and wiped at sign-out. No contact details are stored.` : 'Your administrator can enable them where security policy allows it. Use Data exports or print instead. All changes are always disabled offline.'}</p>
          </div>
          {enabled && !BOARD_LIST && <Field label="Boards to include" htmlFor="sn-ids" hint={known.length ? `Boards created in this session are included (${known.length})` : 'Board IDs, separated by commas'}><Input id="sn-ids" value={ids} onChange={(e) => setIds(e.target.value)} autoComplete="off" className="w-64" /></Field>}
          {enabled && <Button disabled={!online} loading={busy} onClick={capture}><CloudDownload /> Capture snapshot now</Button>}
        </CardContent>
      </Card>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="line" className="no-print"><TabsTrigger value="procedures">Fallback procedures</TabsTrigger><TabsTrigger value="exports">Data exports</TabsTrigger><TabsTrigger value="boards">Boards snapshot</TabsTrigger><TabsTrigger value="vacancies">Vacancies snapshot</TabsTrigger><TabsTrigger value="outage">Outage log</TabsTrigger></TabsList>
        <TabsContent value="procedures"><Procedures draft={outage.draft} onChange={outage.change} onOpenLog={() => setTab('outage')} /></TabsContent>
        <TabsContent value="exports"><ContinuityExport />
      <ContractPanel name="snapshots" /></TabsContent>
        <TabsContent value="boards">
          {!enabled ? <EmptyState icon={<WifiOff />} title="Snapshots disabled" description="This deployment does not store operational data on devices." /> : !boards ? <EmptyState title="No snapshot on this device" description={online ? 'Capture a snapshot while online.' : 'No snapshot was captured before the outage.'} /> : (
            <div className="space-y-4">
              <SnapshotMeta snap={boards} />
              {boards.data.map((b) => (
                <Card key={b.id} className="break-inside-avoid">
                  <CardHeader className="pb-2"><CardTitle className="text-base">{b.name}</CardTitle><CardDescription>{b.terminalName ? `${b.terminalName} · ` : ''}{b.type.replace(/_/g, ' ').toLowerCase()}</CardDescription></CardHeader>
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
                <TableBody>{vacancies.data.map((v) => <TableRow key={v.id}><TableCell className="font-mono text-xs">{v.id}</TableCell><TableCell>{v.trainNumber ?? v.jobName ?? v.jobId}</TableCell><TableCell>{v.position || '—'}</TableCell><TableCell>{v.terminalName || '—'}</TableCell><TableCell>{fmtDayTime(v.startAt)}</TableCell><TableCell><StatusBadge status={v.priority} /></TableCell><TableCell><StatusBadge status={v.status} /></TableCell></TableRow>)}</TableBody>
              </Table></CardContent></Card>
            </div>
          )}
        </TabsContent>
        <TabsContent value="outage">{outage.draft && <OutageLog d={outage.draft} onChange={outage.change} onClosed={outage.clear} savedAt={outage.savedAt} />}</TabsContent>
      </Tabs>
    </div>
  );
}

function SnapshotMeta({ snap }: { snap: Snapshot }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Badge tone={stale(snap) ? 'warning' : 'info'}>Snapshot {fmtRelative(snap.savedAt)}</Badge>
      <span className="text-muted-foreground">Captured {fmtDateTime(snap.savedAt)}. Read-only — positions and availability may have changed since.</span>
      {stale(snap) && <span className="font-medium text-warning">Older than 2 hours: verify with the crew office before acting.</span>}
    </div>
  );
}
