import { useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import type { ColumnDef } from '@tanstack/react-table';
import { addDays, format } from 'date-fns';
import { CalendarOff, Check, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, DataTable, EmptyState, ErrorState, FilterSelect, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { BarViz, VizCard } from '@/components/charts';
import { useTerminals } from '@/features/master-data/api';
import { calendarA11y } from '@/features/scheduling/calendarA11y';
import { toWall, wallNow } from '@/features/scheduling/tz';
import { useUiStore } from '@/stores/ui';
import { LEAVE_TYPES } from '@/lib/constants';
import { fmtDate, fmtDateTime, fmtRelative } from '@/lib/format';
import type { LeaveRequest } from '@/types/domain';
import { endpointAvailable } from '@/lib/api/client';
import { LEAVE_HISTORY_AVAILABLE, useAvailabilitySummary, useLeaveCalendar, useLeaveHistory, usePendingLeave, useSessionDecisions } from '../api';
import { RecordLeaveDialog } from '../components/RecordLeaveDialog';
import { DecisionDialog } from '../components/DecisionDialog';

const TYPE_COLOR: Record<string, string> = { VACATION: 'var(--series-1)', SICK: 'var(--series-2)', PERSONAL: 'var(--series-3)', BOOK_OFF: 'var(--series-4)', REST: 'var(--series-5)', BEREAVEMENT: 'var(--series-6)', TRAINING: 'var(--series-7)' };

const leaveType = (t: string) => (t === 'UNKNOWN' ? '—' : t.replace('_', ' '));

export function LeavePage() {
  const pending = usePendingLeave();
  const [decide, setDecide] = useState<{ r: LeaveRequest; approve: boolean } | null>(null);
  const [type, setType] = useState('');
  const [recording, setRecording] = useState(false);
  const columns = useMemo<ColumnDef<LeaveRequest, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'type', header: 'Type', cell: ({ getValue }) => leaveType(getValue() as string) },
    { accessorKey: 'from', header: 'From', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { accessorKey: 'to', header: 'To', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { accessorKey: 'note', header: 'Note', cell: ({ getValue }) => <span className="line-clamp-2 max-w-xs text-xs">{(getValue() as string) || '—'}</span> },
    { accessorKey: 'submittedAt', header: 'Submitted', cell: ({ getValue }) => fmtRelative(getValue() as string) },
    { id: 'actions', header: () => <span className="sr-only">Decide</span>, enableSorting: false, cell: ({ row: { original: r } }) => (
      <Can permission="leave:approve">
        <div className="flex gap-1">
          <Button size="sm" variant="success" className="h-7" onClick={(e) => { e.stopPropagation(); setDecide({ r, approve: true }); }}><Check /> Approve</Button>
          <Button size="sm" variant="outline" className="h-7" onClick={(e) => { e.stopPropagation(); setDecide({ r, approve: false }); }}><X /> Deny</Button>
        </div>
      </Can>
    ) },
  ], []);
  const rows = (pending.data ?? []).filter((r) => !type || r.type === type);

  return (
    <div className="space-y-5">
      <PageHeader title="Leave & availability" description="Requests, calendar and staffing availability. Approval limits are enforced by the backend." icon={<CalendarOff />} sources={['leave.pending']}
        actions={<Can permission="leave:write"><Button endpoint="leave.record" onClick={() => setRecording(true)}><Plus /> Record leave</Button></Can>} />
      <Tabs defaultValue="pending">
        <TabsList variant="line">
          <TabsTrigger value="pending">Pending ({pending.data?.length ?? '—'})</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="availability">Availability</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="pending">
          <DataTable columns={columns} data={rows} loading={pending.isLoading} error={pending.error} onRetry={() => pending.refetch()} getRowId={(r) => r.id} searchable caption="Pending leave requests"
            empty={<EmptyState title="No pending requests" compact />}
            toolbar={<FilterSelect label="Type" value={type} onChange={setType} options={LEAVE_TYPES.map((t) => ({ value: t, label: t.replace('_', ' ') }))} />} />
        </TabsContent>
        <TabsContent value="calendar"><LeaveCalendar /></TabsContent>
        <TabsContent value="availability"><Availability /></TabsContent>
        <TabsContent value="history"><History /></TabsContent>
      </Tabs>
      <DecisionDialog request={decide?.r ?? null} approve={decide?.approve ?? true} onClose={() => setDecide(null)} />
      <RecordLeaveDialog open={recording} onOpenChange={setRecording} />
    </div>
  );
}

const CALENDAR_AVAILABLE = endpointAvailable('leave.calendar');

function LeaveCalendar() {
  const globalTerminal = useUiStore((s) => s.terminalId);
  const [range, setRange] = useState({ from: format(addDays(new Date(), -35), 'yyyy-MM-dd'), to: format(addDays(new Date(), 70), 'yyyy-MM-dd') });
  const q = useLeaveCalendar({ ...range, terminalId: globalTerminal || undefined }, CALENDAR_AVAILABLE);
  const pending = usePendingLeave();
  const history = useLeaveHistory(!CALENDAR_AVAILABLE && LEAVE_HISTORY_AVAILABLE);
  const decided = useSessionDecisions();
  // Later entries win: a decision made here is newer than the lists.
  const merged = [...new Map([...(pending.data ?? []), ...(history.data ?? []), ...decided].map((l) => [l.id, l])).values()];
  const events = (CALENDAR_AVAILABLE ? q.data ?? [] : merged).filter((l) => l.from && l.to).filter((l) => l.status !== 'DENIED' && l.status !== 'CANCELLED').map((l) => ({
    id: l.id, title: `${l.employeeName} · ${l.type.replace('_', ' ')}${l.status === 'PENDING' ? ' (pending)' : ''}`, start: toWall(l.from), end: toWall(l.to), allDay: false,
    backgroundColor: TYPE_COLOR[l.type] ?? 'var(--series-8)', textColor: ['SICK', 'PERSONAL', 'BOOK_OFF', 'REST'].includes(l.type) ? '#0f172a' : '#fff', borderColor: l.status === 'PENDING' ? 'hsl(var(--foreground))' : 'transparent', classNames: l.status === 'PENDING' ? ['leave-pending'] : [],
  }));
  return (
    <Card>
      <CardContent className="crewrail-calendar p-3 sm:p-4">
        {!CALENDAR_AVAILABLE && <p role="note" className="mb-3 rounded-lg border bg-muted/40 p-3 text-sm">{LEAVE_HISTORY_AVAILABLE ? 'Built from the pending requests and the leave history, for all terminals. Leave that is in neither list is not shown, so confirm before you treat a day as free.' : 'Shows pending requests and those you decided in this session. The backend does not provide leave approved earlier, so days that look free may not be.'}</p>}
        {!CALENDAR_AVAILABLE && pending.isError && <ErrorState error={pending.error} compact onRetry={() => pending.refetch()} />}
        {!CALENDAR_AVAILABLE && history.isError && <ErrorState error={history.error} compact onRetry={() => history.refetch()} />}
        <FullCalendar plugins={[dayGridPlugin]} initialView="dayGridMonth" timeZone="UTC" now={wallNow} {...calendarA11y} height="auto" firstDay={1} dayMaxEvents={3} events={events} displayEventTime={false}
          datesSet={(a) => { const from = format(a.start, 'yyyy-MM-dd'); const to = format(a.end, 'yyyy-MM-dd'); if (from < range.from || to > range.to) setRange({ from: format(addDays(a.start, -14), 'yyyy-MM-dd'), to: format(addDays(a.end, 35), 'yyyy-MM-dd') }); }} />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {LEAVE_TYPES.map((t) => <span key={t} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: TYPE_COLOR[t] }} />{t.replace('_', ' ').toLowerCase()}</span>)}
          <span>Dashed outline = pending</span>
        </div>
      </CardContent>
    </Card>
  );
}

function Availability() {
  const globalTerminal = useUiStore((s) => s.terminalId);
  const [term, setTerm] = useState('');
  const terminals = useTerminals();
  const range = useMemo(() => ({ from: format(new Date(), 'yyyy-MM-dd'), to: format(addDays(new Date(), 27), 'yyyy-MM-dd') }), []);
  const q = useAvailabilitySummary({ ...range, terminalId: (term || globalTerminal) || undefined });
  const data = (q.data ?? []).map((d) => ({ ...d, label: fmtDate(d.date).replace(/, \d{4}$/, '') }));
  const over = data.filter((d) => d.onLeave > d.limit);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
        <span className="text-xs text-muted-foreground">Next 28 days. Daily leave limit is configured in Business Rules and returned by the backend.</span>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Avg available" value={data.length ? Math.round(data.reduce((s, d) => s + d.available, 0) / data.length) : '—'} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Peak on leave" value={data.length ? Math.max(...data.map((d) => d.onLeave)) : '—'} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Days over limit" value={over.length} tone={over.length ? 'danger' : 'success'} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Booked off (total)" value={data.reduce((s, d) => s + d.bookedOff, 0)} loading={q.isLoading} error={q.isError} />
      </div>
      <VizCard title="Absences vs limit" description="Employees on leave and booked off per day" data={data} x="label" series={[{ key: 'onLeave', label: 'On leave' }, { key: 'bookedOff', label: 'Booked off' }, { key: 'limit', label: 'Daily limit' }]} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} sources={['leave.availability']}>
        <BarViz data={data} x="label" stacked series={[{ key: 'onLeave', label: 'On leave' }, { key: 'bookedOff', label: 'Booked off' }]} />
      </VizCard>
    </div>
  );
}

function History() {
  const q = useLeaveHistory(LEAVE_HISTORY_AVAILABLE);
  const decided = useSessionDecisions();
  const columns = useMemo<ColumnDef<LeaveRequest, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'type', header: 'Type', cell: ({ getValue }) => leaveType(getValue() as string) },
    { accessorKey: 'from', header: 'From', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'to', header: 'To', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'decidedBy', header: 'Decided by', cell: ({ getValue }) => (getValue() as string) ?? '—' },
    { accessorKey: 'decisionNote', header: 'Decision note', cell: ({ getValue }) => <span className="text-xs">{(getValue() as string) ?? '—'}</span> },
  ], []);
  if (!LEAVE_HISTORY_AVAILABLE) return (
    <div className="space-y-2">
      <DataTable columns={columns} data={decided} getRowId={(r) => r.id} searchable caption="Decisions made in this session" empty={<EmptyState title="No decisions in this session" compact />} />
      <p className="text-xs text-muted-foreground">Only decisions made in this session are listed. The backend does not provide earlier ones yet.</p>
    </div>
  );
  return <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable exportName="leave-history" initialSort={[{ id: 'from', desc: true }]} caption="Leave history" />;
}
