import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { addDays, startOfDay } from 'date-fns';
import { AlertTriangle, CalendarClock, CalendarDays, HeartPulse, LayoutDashboard, MonitorPlay, PhoneCall, UserX, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { Skeleton } from '@/components/ui/misc';
import { BarViz, VizCard } from '@/components/charts';
import { useCalls } from '@/features/calling/api';
import { useDutyOverview } from '@/features/duty-rest/api';
import { useDashboard } from '@/features/reports/api';
import { useAssignments } from '@/features/scheduling/api';
import { useOpenVacancies } from '@/features/vacancies/api';
import { useUiStore } from '@/stores/ui';
import { fmtDate, fmtDayTime, fmtRelative } from '@/lib/format';
import { OperationalAlerts, UpcomingAssignments } from '../components/Widgets';

export function DispatcherDashboard() {
  const terminalId = useUiStore((s) => s.terminalId) || undefined;
  const vac = useOpenVacancies(30_000);
  const calls = useCalls(30_000);
  const duty = useDutyOverview({ terminalId }, 60_000);
  const d = useDashboard({ terminalId });
  const open = (vac.data ?? []).filter((v) => !terminalId || v.terminalId === terminalId);
  const live = (calls.data ?? []).filter((c) => c.status === 'IN_PROGRESS' || c.status === 'AWAITING_APPROVAL');
  const urgent = [...open].sort((a, b) => a.startAt.localeCompare(b.startAt)).slice(0, 6);
  const nearLimit = (duty.data ?? []).filter((x) => x.state === 'WARNING' || x.state === 'HARD_STOP');
  return (
    <div className="space-y-5">
      <PageHeader title="Dispatcher dashboard" description="Open vacancies, live calls and crew availability." icon={<LayoutDashboard />} sources={['vacancies.listOpen', 'calls.list']}
        actions={<Button asChild><Link to="/control-room"><MonitorPlay /> Open control room</Link></Button>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Open vacancies" value={vac.isError ? '—' : open.length} icon={<UserX />} tone={vac.isError ? 'danger' : open.length ? 'warning' : 'success'} footer={vac.isError ? 'Unavailable' : undefined} loading={vac.isLoading} error={vac.isError} href="/vacancies" />
        <KpiCard label="Live calls" value={calls.isError ? '—' : live.length} icon={<PhoneCall />} tone="primary" footer={calls.isError ? 'Unavailable' : undefined} loading={calls.isLoading} error={calls.isError} href="/calling" />
        <KpiCard label="Available crew" value={d.data?.availableCrew ?? '—'} icon={<Users />} tone="success" loading={d.isLoading} error={d.isError} />
        <KpiCard label="On duty" value={d.data?.onDutyCrew ?? '—'} icon={<HeartPulse />} loading={d.isLoading} error={d.isError} />
        <KpiCard label="Resting" value={d.data?.restingCrew ?? '—'} loading={d.isLoading} error={d.isError} />
        <KpiCard label="Near duty limit" value={duty.isError ? '—' : nearLimit.length} icon={<AlertTriangle />} tone={duty.isError || nearLimit.length ? 'danger' : 'success'} footer={duty.isError ? 'Unavailable' : undefined} loading={duty.isLoading} error={duty.isError} href="/duty-rest" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2"><CardTitle>Next vacancies to fill</CardTitle><Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/vacancies">All vacancies</Link></Button></CardHeader>
          <CardContent className="space-y-1.5">
            {vac.isError ? <ErrorState compact error={vac.error} onRetry={() => vac.refetch()} /> : vac.isLoading ? <Skeleton className="h-24" /> : !urgent.length ? <EmptyState title="No open vacancies" compact /> : urgent.map((v) => (
              <Link key={v.id} to={`/vacancies/${v.id}`} className="flex items-center gap-3 rounded-lg border p-2.5 hover:bg-muted/60">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{v.trainNumber ?? v.jobName} · {v.position}</p><p className="truncate text-xs text-muted-foreground">{v.terminalName} · starts {fmtDayTime(v.startAt)} ({fmtRelative(v.startAt)})</p></div>
                <StatusBadge status={v.priority} /><StatusBadge status={v.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2"><CardTitle>Live calls</CardTitle><Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/calling">Calling</Link></Button></CardHeader>
          <CardContent className="space-y-1.5">
            {calls.isError ? <ErrorState compact error={calls.error} onRetry={() => calls.refetch()} /> : calls.isLoading ? <Skeleton className="h-24" /> : !live.length ? <EmptyState title="No calls in progress" compact /> : live.slice(0, 6).map((c) => {
              const last = c.attempts[c.attempts.length - 1];
              return (
                <Link key={c.id} to={`/calling/${c.id}`} className="flex items-center gap-3 rounded-lg border p-2.5 hover:bg-muted/60">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{c.vacancyLabel ?? c.vacancyId}</p><p className="truncate text-xs text-muted-foreground">{c.mode} · {c.attempts.length} attempt(s){last ? ` · last: ${last.employeeName}` : ''}</p></div>
                  <StatusBadge status={c.status} />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <UpcomingAssignments terminalId={terminalId} hours={12} />
        <OperationalAlerts />
      </div>
    </div>
  );
}

export function SchedulerDashboard() {
  const terminalId = useUiStore((s) => s.terminalId) || undefined;
  const range = useMemo(() => { const s = startOfDay(new Date()); return { from: s.toISOString(), to: addDays(s, 7).toISOString() }; }, []);
  const q = useAssignments({ ...range, terminalId });
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const uncovered = rows.filter((a) => !a.employeeId && a.status !== 'CANCELLED');
  const warnings = rows.filter((a) => a.warnings.length);
  const byDay = useMemo(() => {
    const m = new Map<string, { covered: number; uncovered: number }>();
    for (let i = 0; i < 7; i++) m.set(fmtDate(addDays(new Date(range.from), i)).replace(/, \d{4}$/, ''), { covered: 0, uncovered: 0 });
    for (const a of rows) {
      if (a.status === 'CANCELLED') continue;
      const k = fmtDate(a.start).replace(/, \d{4}$/, '');
      const e = m.get(k); if (!e) continue;
      if (a.employeeId) e.covered++; else e.uncovered++;
    }
    return [...m.entries()].map(([day, v]) => ({ day, ...v }));
  }, [rows, range.from]);
  return (
    <div className="space-y-5">
      <PageHeader title="Scheduler dashboard" description="Coverage, conflicts and templates for the next 7 days." icon={<LayoutDashboard />} sources={['schedule.list']}
        actions={<Button asChild><Link to="/scheduling"><CalendarDays /> Open scheduling</Link></Button>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Assignments (7 days)" value={q.isError ? '—' : rows.filter((a) => a.status !== 'CANCELLED').length} icon={<CalendarClock />} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Uncovered" value={q.isError ? '—' : uncovered.length} icon={<UserX />} tone={q.isError || uncovered.length ? 'danger' : 'success'} loading={q.isLoading} error={q.isError} />
        <KpiCard label="With warnings" value={q.isError ? '—' : warnings.length} icon={<AlertTriangle />} tone={warnings.length ? 'warning' : 'success'} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Cancelled" value={q.isError ? '—' : rows.filter((a) => a.status === 'CANCELLED').length} loading={q.isLoading} error={q.isError} />
      </div>
      <VizCard title="Coverage by day" description="Assignments with and without a crew member" data={byDay} x="day" series={[{ key: 'covered', label: 'Covered' }, { key: 'uncovered', label: 'Uncovered' }]} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} sources={['schedule.list']}>
        <BarViz stacked data={byDay} x="day" series={[{ key: 'covered', label: 'Covered' }, { key: 'uncovered', label: 'Uncovered', color: 'hsl(var(--destructive))' }]} />
      </VizCard>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle>Backend warnings</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {q.isError ? <ErrorState compact error={q.error} onRetry={() => q.refetch()} /> : !warnings.length ? <EmptyState title="No warnings" compact /> : warnings.slice(0, 8).map((a) => (
              <div key={a.id} className="rounded-lg border p-2.5 text-sm">
                <p className="font-medium">{a.jobName} · {a.position} <span className="font-normal text-muted-foreground">— {a.employeeName ?? 'uncovered'}</span></p>
                <p className="text-xs text-muted-foreground">{fmtDayTime(a.start)}</p>
                <ul className="mt-1 list-inside list-disc text-xs text-amber-700 dark:text-warning">{a.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            ))}
          </CardContent>
        </Card>
        <UpcomingAssignments terminalId={terminalId} hours={24} />
      </div>
    </div>
  );
}
