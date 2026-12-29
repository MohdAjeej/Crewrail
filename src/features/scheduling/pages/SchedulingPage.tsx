import { useCallback, useMemo, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import type { DateSelectArg, DatesSetArg, EventClickArg, EventDropArg, EventInput } from '@fullcalendar/core';
import type { EventResizeDoneArg } from '@fullcalendar/interaction';
import { addDays, addHours, startOfDay } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, ConfirmDialog, ErrorState, FilterSelect, PageHeader, TableSkeleton } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { useOnline } from '@/hooks';
import { endpointAvailable } from '@/lib/api/client';
import { usePermission } from '@/lib/auth/store';
import { useUiStore } from '@/stores/ui';
import { TZ, TZ_LABEL, fmtDateTime } from '@/lib/format';
import type { Assignment, ScheduleValidation } from '@/types/domain';
import { useAssignments, useUpdateAssignment, validateAssignment } from '../api';
import { AssignmentDrawer, type DrawerSeed } from '../components/AssignmentDrawer';
import { ScheduleTimeline, type TimelineGroup } from '../components/ScheduleTimeline';
import { TemplatesPanel } from '../components/TemplatesPanel';
import { fromWall, toWall, tzStartOfToday, wallNow } from '../tz';

const KIND_COLOR: Record<Assignment['kind'], string> = {
  REGULAR: 'hsl(var(--primary))',
  TEMPORARY: 'hsl(var(--cyan))',
  RELIEF: 'var(--series-3)',
  DEADHEAD: 'hsl(var(--muted-foreground))',
  EXTRA: 'var(--series-4)',
};

interface PendingMove { a: Assignment; start: string; end: string; employeeId: string | null; validation: ScheduleValidation; revert: () => void }

export function SchedulingPage() {
  const globalTerminal = useUiStore((s) => s.terminalId);
  const [term, setTerm] = useState('');
  const terminalId = term || globalTerminal;
  const terminals = useTerminals();
  const canWrite = usePermission('schedule:write');
  const online = useOnline();
  const [range, setRange] = useState(() => ({ from: startOfDay(addDays(new Date(), -7)).toISOString(), to: startOfDay(addDays(new Date(), 35)).toISOString() }));
  const q = useAssignments({ from: range.from, to: range.to, terminalId: terminalId || undefined });
  const update = useUpdateAssignment();
  const [kind, setKind] = useState('');
  const [drawer, setDrawer] = useState<{ open: boolean; a?: Assignment; seed?: DrawerSeed }>({ open: false });
  const [pending, setPending] = useState<PendingMove | null>(null);
  const [tab, setTab] = useState('calendar');
  const calRef = useRef<FullCalendar>(null);

  const data = useMemo(() => (q.data ?? []).filter((a) => !kind || a.kind === kind), [q.data, kind]);
  const events = useMemo<EventInput[]>(
    () => data.map((a) => ({
      id: a.id,
      title: `${a.trainNumber ?? a.jobName} · ${a.position} · ${a.employeeName ?? 'UNCOVERED'}`,
      start: toWall(a.start),
      end: toWall(a.end),
      backgroundColor: a.status === 'CANCELLED' ? 'transparent' : !a.employeeId ? 'hsl(var(--destructive))' : KIND_COLOR[a.kind],
      borderColor: a.warnings.length ? 'hsl(var(--warning))' : 'transparent',
      textColor: a.status === 'CANCELLED' ? 'hsl(var(--muted-foreground))' : '#fff',
      classNames: [a.status === 'CANCELLED' ? 'line-through opacity-60' : '', a.warnings.length ? 'fc-event-warning' : ''],
      editable: canWrite && online && a.status !== 'CANCELLED' && a.status !== 'COMPLETED',
      extendedProps: { a },
    })),
    [data, canWrite, online],
  );

  // Fetch a padded window around what the calendar shows; only refetch when it moves outside.
  const onDatesSet = useCallback((arg: DatesSetArg) => {
    const from = fromWall(arg.start);
    const to = fromWall(arg.end);
    setRange((r) => (from >= r.from && to <= r.to ? r : { from: addDays(new Date(from), -7).toISOString(), to: addDays(new Date(to), 14).toISOString() }));
  }, []);

  const onMove = async (info: EventDropArg | EventResizeDoneArg) => {
    const a = info.event.extendedProps.a as Assignment;
    const start = fromWall(info.event.start!);
    const end = fromWall(info.event.end ?? addHours(info.event.start!, 8));
    try {
      const validation = await validateAssignment({ id: a.id, employeeId: a.employeeId ?? undefined, start, end, position: a.position, jobId: a.jobId });
      if (!validation.valid) {
        info.revert();
        toast.error('Move rejected by backend validation', { description: validation.conflicts.join(' · ') });
        return;
      }
      setPending({ a, start, end, employeeId: a.employeeId, validation, revert: info.revert });
    } catch (e) {
      info.revert();
      toast.error('Could not validate move', { description: (e as Error).message });
    }
  };

  const onSelect = (arg: DateSelectArg) => {
    if (!canWrite || !online || !endpointAvailable('schedule.create')) return;
    setDrawer({ open: true, seed: { start: fromWall(arg.start), end: fromWall(arg.end) } });
    arg.view.calendar.unselect();
  };

  const [tlStart, setTlStart] = useState(() => tzStartOfToday());
  const [tlHours, setTlHours] = useState(24);
  const [tlGroup, setTlGroup] = useState<TimelineGroup>('employee');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Scheduling"
        description="Assignments, timelines and templates. Every change is validated by the backend before it is committed."
        icon={<CalendarDays />}
        sources={['schedule.list']}
        meta={<span>All times shown in {TZ} ({TZ_LABEL})</span>}
        actions={<Can permission="schedule:write"><Button endpoint="schedule.create" onClick={() => setDrawer({ open: true, seed: { start: addHours(startOfDay(new Date()), 30).toISOString(), end: addHours(startOfDay(new Date()), 38).toISOString() } })} disabled={!online}><Plus /> New assignment</Button></Can>}
      />
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList variant="pill">
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="timeline">Timelines</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
          </TabsList>
          {tab !== 'templates' && (
            <div className="flex flex-wrap gap-2">
              <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
              <FilterSelect label="Type" value={kind} onChange={setKind} options={['REGULAR', 'TEMPORARY', 'RELIEF', 'DEADHEAD', 'EXTRA'].map((k) => ({ value: k, label: k.charAt(0) + k.slice(1).toLowerCase() }))} />
            </div>
          )}
        </div>

        <TabsContent value="calendar">
          <Card>
            <CardContent className="p-3 sm:p-4">
              {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
                <div className="crewrail-calendar relative">
                  {q.isLoading && <div className="absolute inset-0 z-10 bg-card/70"><TableSkeleton rows={8} cols={7} /></div>}
                  <FullCalendar
                    ref={calRef}
                    plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
                    initialView="timeGridWeek"
                    timeZone="UTC"
                    now={wallNow}
                    headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth,listWeek' }}
                    buttonText={{ today: 'Today', day: 'Day', week: 'Week', month: 'Month', list: 'List' }}
                    height="auto"
                    contentHeight={640}
                    expandRows
                    nowIndicator
                    firstDay={1}
                    slotDuration="01:00:00"
                    slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
                    eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
                    dayMaxEvents={4}
                    eventMaxStack={3}
                    slotEventOverlap={false}
                    events={events}
                    editable={canWrite && online}
                    selectable={canWrite && online}
                    selectMirror
                    eventDrop={onMove}
                    eventResize={onMove}
                    select={onSelect}
                    datesSet={onDatesSet}
                    eventClick={(e: EventClickArg) => setDrawer({ open: true, a: e.event.extendedProps.a as Assignment })}
                    eventDidMount={(info) => { const a = info.event.extendedProps.a as Assignment; info.el.setAttribute('title', `${info.event.title}${a.warnings.length ? `\n⚠ ${a.warnings.join('\n⚠ ')}` : ''}`); }}
                  />
                </div>
              )}
              <Legend />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label="Group timeline by">
              {(['employee', 'train', 'job'] as const).map((g) => <Button key={g} size="sm" variant={tlGroup === g ? 'default' : 'ghost'} className="h-7" onClick={() => setTlGroup(g)}>By {g}</Button>)}
            </div>
            <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label="Timeline span">
              {[24, 72].map((h) => <Button key={h} size="sm" variant={tlHours === h ? 'default' : 'ghost'} className="h-7" onClick={() => setTlHours(h)}>{h === 24 ? '1 day' : '3 days'}</Button>)}
            </div>
            <Button variant="outline" size="icon-sm" aria-label="Earlier" onClick={() => setTlStart((d) => addHours(d, -tlHours))}><ChevronLeft /></Button>
            <Button variant="outline" size="sm" onClick={() => setTlStart(tzStartOfToday())}>Today</Button>
            <Button variant="outline" size="icon-sm" aria-label="Later" onClick={() => setTlStart((d) => addHours(d, tlHours))}><ChevronRight /></Button>
            <span className="text-sm text-muted-foreground">{fmtDateTime(tlStart)} – {fmtDateTime(addHours(tlStart, tlHours))}</span>
          </div>
          {q.isLoading ? <TableSkeleton rows={8} cols={4} /> : <TimelineWindow data={data} group={tlGroup} start={tlStart} hours={tlHours} onSelect={(a) => setDrawer({ open: true, a })} setRange={setRange} range={range} />}
          <Legend />
        </TabsContent>

        <TabsContent value="templates"><TemplatesPanel /></TabsContent>
      </Tabs>

      <AssignmentDrawer open={drawer.open} onOpenChange={(o) => setDrawer((d) => ({ ...d, open: o }))} assignment={drawer.a} seed={drawer.seed} />
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => { if (!o && pending) { pending.revert(); setPending(null); } }}
        title="Confirm assignment change"
        description={pending ? <>Move <b>{pending.a.trainNumber ?? pending.a.jobName}</b> ({pending.a.employeeName ?? 'uncovered'}) to {fmtDateTime(pending.start)} – {fmtDateTime(pending.end)}.</> : undefined}
        confirmLabel="Apply change"
        loading={update.isPending}
        onConfirm={async () => {
          try {
            await update.mutateAsync({ params: { id: pending!.a.id }, body: { start: pending!.start, end: pending!.end } });
            setPending(null);
          } catch {
            pending!.revert();
            setPending(null);
          }
        }}
      >
        {pending?.validation.warnings.length ? (
          <div className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm">
            <p className="mb-1 font-semibold">Backend warnings</p>
            <ul className="list-inside list-disc">{pending.validation.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        ) : <p className="text-sm text-success">No conflicts reported by the backend.</p>}
      </ConfirmDialog>
    </div>
  );
}

function TimelineWindow({ data, group, start, hours, onSelect, range, setRange }: { data: Assignment[]; group: TimelineGroup; start: Date; hours: number; onSelect: (a: Assignment) => void; range: { from: string; to: string }; setRange: (r: { from: string; to: string }) => void }) {
  const from = start.toISOString();
  const to = addHours(start, hours).toISOString();
  if (from < range.from || to > range.to) setTimeout(() => setRange({ from: addDays(start, -7).toISOString(), to: addDays(start, 21).toISOString() }));
  return <ScheduleTimeline data={data} group={group} start={start} hours={hours} onSelect={onSelect} />;
}

function Legend() {
  const items: [string, string][] = [['Regular', KIND_COLOR.REGULAR], ['Temporary', KIND_COLOR.TEMPORARY], ['Relief', KIND_COLOR.RELIEF], ['Deadhead', KIND_COLOR.DEADHEAD], ['Extra', KIND_COLOR.EXTRA], ['Uncovered', 'hsl(var(--destructive))']];
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}
      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border-2 border-warning" />Has warnings</span>
    </div>
  );
}
