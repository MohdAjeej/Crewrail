import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, BookmarkPlus, Keyboard, ListOrdered, Maximize2, Minimize2, PhoneCall, Radar, Siren, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { NativeSelect } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState, ErrorState, FilterSelect, KeyHint, MockBadge, SearchInput, StatusBadge, TableSkeleton } from '@/components/common';
import { useBoard, useBoards } from '@/features/boards/api';
import { useOpenVacancies } from '@/features/vacancies/api';
import { EligibleCrewList } from '@/features/vacancies/components/EligibleCrewList';
import { CallPanel } from '@/features/calling/components/CallPanel';
import { StartCallDialog } from '@/features/calling/components/StartCallDialog';
import { useOverrides, useSessionCalls } from '@/features/calling/api';
import { useNotifications } from '@/features/common/api';
import { useHotkeys, useOnline } from '@/hooks';
import { endpointAvailable } from '@/lib/api/client';
import { useLiveEvent } from '@/lib/realtime';
import { usePermission } from '@/lib/auth/store';
import { useUiStore } from '@/stores/ui';
import { fmtDayTime, fmtMinutes, fmtRelative, minutesUntil } from '@/lib/format';
import { cn, uuid } from '@/lib/utils';
import type { EndpointId } from '@/lib/api/endpoints';
import type { ReactNode } from 'react';
import type { Vacancy } from '@/types/domain';
import { EmployeeQuickView } from '../components/EmployeeQuickView';

const CALLABLE = ['OPEN', 'ESCALATED', 'UNKNOWN'];
type PanelKey = 'boards' | 'queue' | 'crew' | 'calls' | 'exceptions';
const PRIORITY_WEIGHT: Record<string, number> = { CRITICAL: 0, HIGH: 1, NORMAL: 2, LOW: 3, UNKNOWN: 2 };

/** Exception-first: escalated, then critical/high and soonest. Pure presentation ordering — no eligibility logic. */
function exceptionFirst(a: Vacancy, b: Vacancy) {
  const ea = a.status === 'ESCALATED' ? 0 : 1;
  const eb = b.status === 'ESCALATED' ? 0 : 1;
  return ea - eb || PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] || a.startAt.localeCompare(b.startAt);
}

function Panel({ k, title, icon, sources, actions, children, focus, setFocus, className }: { k: PanelKey; title: string; icon: ReactNode; sources?: EndpointId[]; actions?: ReactNode; children: ReactNode; focus: PanelKey | null; setFocus: (k: PanelKey | null) => void; className?: string }) {
  if (focus && focus !== k) return null;
  return (
    <section aria-label={title} className={cn('flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-card', focus === k && 'col-span-full row-span-full', className)}>
      <header className="flex items-center gap-2 border-b px-3 py-2">
        <span className="text-primary [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
        <h2 className="text-sm font-semibold">{title}</h2>
        {sources && <MockBadge sources={sources} />}
        <div className="ml-auto flex items-center gap-1">
          {actions}
          <Button variant="ghost" size="icon-sm" aria-label={focus === k ? `Restore ${title}` : `Maximize ${title}`} onClick={() => setFocus(focus === k ? null : k)}>{focus === k ? <Minimize2 /> : <Maximize2 />}</Button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </section>
  );
}

export function ControlRoomPage() {
  const nav = useNavigate();
  const online = useOnline();
  const canCall = usePermission('calls:initiate');
  const { terminalId, savedFilters, saveFilter, removeFilter } = useUiStore();
  const vacancies = useOpenVacancies(20_000);
  useLiveEvent('vacancy', () => void vacancies.refetch());
  useLiveEvent('call', () => void vacancies.refetch());
  const boards = useBoards(terminalId || undefined);
  const [boardId, setBoardId] = useState<string>('');
  const board = useBoard(boardId || undefined, 30_000);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [quickView, setQuickView] = useState<string | null>(null);
  const [callOpen, setCallOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [focus, setFocus] = useState<PanelKey | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!boardId && boards.data?.length) setBoardId(boards.data[0].id); }, [boards.data, boardId]);

  const queue = useMemo(() => {
    const s = search.toLowerCase();
    return (vacancies.data ?? [])
      .filter((v) => (!terminalId || !v.terminalId || v.terminalId === terminalId) && (!priority || v.priority === priority) && (!s || `${v.id} ${v.jobName} ${v.trainNumber} ${v.position} ${v.boardName}`.toLowerCase().includes(s)))
      .sort(exceptionFirst);
  }, [vacancies.data, terminalId, priority, search]);
  const selected = queue.find((v) => v.id === selectedId) ?? null;
  useEffect(() => { if (!selectedId && queue.length) setSelectedId(queue[0].id); }, [queue, selectedId]);
  useEffect(() => setCandidate(null), [selectedId]);
  const sessionCall = useSessionCalls().find((c) => c.vacancyId === selected?.id);
  const callId = selected?.activeCallId ?? sessionCall?.id;

  const move = (d: 1 | -1) => {
    if (!queue.length) return;
    const i = Math.max(0, queue.findIndex((v) => v.id === selectedId));
    const n = queue[Math.min(queue.length - 1, Math.max(0, i + d))];
    setSelectedId(n.id);
    document.querySelector(`[data-vacancy="${n.id}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  const anyDialog = callOpen || helpOpen || !!quickView;
  useHotkeys({
    j: () => move(1),
    k: () => move(-1),
    arrowdown: () => move(1),
    arrowup: () => move(-1),
    enter: () => selected && nav(`/vacancies/${selected.id}`),
    c: () => { if (!selected) return; if (!online) return toast.error('Calling is disabled while offline'); if (!canCall) return toast.error('You do not have permission to start calls'); if (CALLABLE.includes(selected.status)) setCallOpen(true); else toast.message('A call is already in progress for this vacancy'); },
    '/': () => searchRef.current?.querySelector('input')?.focus(),
    '?': () => setHelpOpen(true),
    f: () => setFocus((f) => (f ? null : 'queue')),
  }, !anyDialog);

  const { items: exceptions, unavailable } = useExceptions();

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-[640px] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 flex items-center gap-2 text-lg font-semibold"><Radar className="h-5 w-5 text-primary" />Control room</h1>
        <div ref={searchRef}><SearchInput value={search} onChange={setSearch} placeholder="Filter vacancies…  ( / )" className="w-56" delay={100} /></div>
        <FilterSelect label="Priority" value={priority} onChange={setPriority} options={['CRITICAL', 'HIGH', 'NORMAL', 'LOW'].map((p) => ({ value: p, label: p }))} />
        <NativeSelect aria-label="Saved filters" className="h-9 w-44" value="" onChange={(e) => { const f = savedFilters.find((x) => x.id === e.target.value); if (f) { setSearch(f.value.search ?? ''); setPriority(f.value.priority ?? ''); } }}>
          <option value="">Saved filters…</option>
          {savedFilters.filter((f) => f.scope === 'control-room').map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </NativeSelect>
        <Button variant="ghost" size="icon-sm" aria-label="Save current filter" disabled={!search && !priority} onClick={() => { const name = [priority, search].filter(Boolean).join(' · '); saveFilter({ id: uuid(), scope: 'control-room', name, value: { search, priority } }); toast.success(`Filter “${name}” saved`); }}><BookmarkPlus /></Button>
        {savedFilters.some((f) => f.scope === 'control-room') && (
          <div className="flex flex-wrap gap-1">
            {savedFilters.filter((f) => f.scope === 'control-room').map((f) => (
              <Badge key={f.id} tone="neutral" className="gap-1 pr-1">{f.name}<button type="button" aria-label={`Delete saved filter ${f.name}`} onClick={() => removeFilter(f.id)} className="rounded hover:bg-muted"><X className="h-3 w-3" /></button></Badge>
            ))}
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {!online && <Badge tone="danger">Offline — calling disabled</Badge>}
          <Button variant="outline" size="sm" onClick={() => setHelpOpen(true)}><Keyboard /> Shortcuts</Button>
          {canCall && <Button size="sm" disabled={!selected || !online || !CALLABLE.includes(selected?.status ?? '')} onClick={() => setCallOpen(true)}><PhoneCall /> Call crew <kbd className="ml-1 rounded bg-primary-foreground/20 px-1 text-[10px]">C</kbd></Button>}
        </div>
      </div>

      <div className={cn('grid min-h-0 flex-1 gap-3', focus ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-[1fr_1.15fr_1.15fr] xl:grid-rows-[1fr_1fr]')}>
        <Panel k="queue" title={`Vacancy queue (${queue.length})`} icon={<Siren />} sources={['vacancies.listOpen']} focus={focus} setFocus={setFocus} className="xl:row-span-2">
          {vacancies.isLoading ? <TableSkeleton rows={6} cols={2} /> : vacancies.isError ? <ErrorState error={vacancies.error} compact onRetry={() => vacancies.refetch()} /> : !queue.length ? <EmptyState title="No open vacancies" compact /> : (
            <ul className="space-y-1.5" role="listbox" aria-label="Open vacancies, exceptions first">
              {queue.map((v) => {
                const m = minutesUntil(v.startAt);
                return (
                  <li key={v.id}>
                    <button type="button" role="option" aria-selected={v.id === selectedId} data-vacancy={v.id} onClick={() => setSelectedId(v.id)} onDoubleClick={() => nav(`/vacancies/${v.id}`)}
                      className={cn('w-full rounded-lg border p-2.5 text-left transition-colors hover:bg-muted/60', v.id === selectedId && 'border-primary bg-primary/5 ring-1 ring-primary', v.status === 'ESCALATED' && 'border-l-4 border-l-destructive')}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{v.trainNumber ?? v.jobName ?? v.jobId}</span>
                        <StatusBadge status={v.status} pulse={v.status === 'CALLING'} />
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{[v.position, v.boardName ?? v.boardId].filter(Boolean).join(' · ')}</p>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className={cn('tabular', m != null && m < 120 ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{fmtDayTime(v.startAt)}{m != null && m > 0 ? ` · in ${fmtMinutes(m)}` : ''}</span>
                        <StatusBadge status={v.priority} dot={false} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel k="crew" title="Eligible crew (backend ranked)" icon={<ListOrdered />} sources={['vacancies.eligibleCrew']} focus={focus} setFocus={setFocus}
          actions={selected && <Link to={`/vacancies/${selected.id}`} className="text-xs font-medium text-primary hover:underline">Open</Link>}>
          {selected && <p className="mb-2 text-xs text-muted-foreground">{selected.id} · requires {selected.requiredQualifications.join(', ') || 'no specific qualifications'}</p>}
          <EligibleCrewList vacancyId={selected?.id ?? null} selectedId={candidate} onSelect={(c) => { setCandidate(c.employeeId); setQuickView(c.employeeId); }} />
        </Panel>

        <Panel k="calls" title="Live calling" icon={<PhoneCall />} focus={focus} setFocus={setFocus}>
          {callId ? <CallPanel callId={callId} showLink /> : (
            <EmptyState title={selected ? 'No call for this vacancy' : 'Select a vacancy'} description={selected && canCall ? 'Press C or use “Call crew” to start.' : undefined} compact />
          )}
        </Panel>

        <Panel k="boards" title="Boards" icon={<ListOrdered />} sources={['boards.get']} focus={focus} setFocus={setFocus}
          actions={endpointAvailable('boards.list')
            ? <NativeSelect aria-label="Board" className="h-7 w-48 text-xs" value={boardId} onChange={(e) => setBoardId(e.target.value)}>{(boards.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</NativeSelect>
            : <SearchInput value={boardId} onChange={(v) => setBoardId(v.trim())} placeholder="Enter board ID" className="w-48" delay={600} />}>
          {!boardId && !endpointAvailable('boards.list') ? <EmptyState title="Enter a board ID" description="The backend cannot list boards yet." compact /> :
          board.isLoading ? <TableSkeleton rows={5} cols={3} /> : board.isError ? <ErrorState error={board.error} compact /> : !board.data?.members.length ? <EmptyState title="Board is empty" compact /> : (
            <ol className="divide-y text-sm">
              {board.data.members.slice(0, 40).map((m) => (
                <li key={m.employeeId}>
                  <button type="button" className="flex w-full items-center gap-2 py-1.5 text-left hover:bg-muted/50" onClick={() => setQuickView(m.employeeId)}>
                    <span className="w-6 text-right text-xs font-semibold tabular text-muted-foreground">{m.position}</span>
                    <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    <StatusBadge status={m.availability} />
                    {m.restStatus !== 'RESTED' && <StatusBadge status={m.restStatus} />}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel k="exceptions" title="Exceptions" icon={<AlertTriangle />} sources={['notifications.list', 'calls.overrides']} focus={focus} setFocus={setFocus}>
          {exceptions.length ? (
            <ul className="space-y-1.5">
              {exceptions.map((x) => (
                <li key={x.id}>
                  <Link to={x.href} className={cn('block rounded-lg border-l-4 bg-muted/40 p-2 text-sm hover:bg-muted', x.critical ? 'border-l-destructive' : 'border-l-warning')}>
                    <p className="font-medium">{x.title}</p>
                    <p className="text-xs text-muted-foreground">{x.body}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : unavailable ? <EmptyState title="Not available yet" description="The backend does not provide notifications or a list of override requests." compact /> : <EmptyState title="No exceptions" compact />}
        </Panel>
      </div>

      <StartCallDialog vacancy={selected} open={callOpen} onOpenChange={setCallOpen} initialEmployeeId={null} onStarted={() => vacancies.refetch()} />
      <EmployeeQuickView employeeId={quickView} onClose={() => setQuickView(null)} />
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Keyboard shortcuts</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <KeyHint keys={['J', '↓']} label="Next vacancy" />
            <KeyHint keys={['K', '↑']} label="Previous vacancy" />
            <KeyHint keys={['Enter']} label="Open vacancy detail" />
            <KeyHint keys={['C']} label="Call crew for selected vacancy" />
            <KeyHint keys={['/']} label="Filter vacancies" />
            <KeyHint keys={['F']} label="Focus vacancy queue" />
            <KeyHint keys={['Ctrl', 'K']} label="Global search" />
            <KeyHint keys={['?']} label="Show this help" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function useExceptions() {
  const notifications = useNotifications();
  const overrides = useOverrides('PENDING');
  const items = useMemo(() => [
    ...(overrides.data ?? []).filter((o) => o.status === 'PENDING').map((o) => ({ id: o.id, title: `Override pending — ${o.employeeName ?? o.employeeId}`, body: `${o.reasonCode.replace(/_/g, ' ')} · ${fmtRelative(o.requestedAt)}`, href: '/approvals', critical: !!o.hardStop })),
    ...(notifications.data ?? []).filter((n) => n.severity !== 'INFO').map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href ?? '#', critical: n.severity === 'CRITICAL' })),
  ].slice(0, 12), [notifications.data, overrides.data]);
  return { items, unavailable: notifications.isError && overrides.isError };
}
