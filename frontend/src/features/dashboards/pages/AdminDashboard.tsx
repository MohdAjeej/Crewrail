import { useState } from 'react';
import { Users, UserCheck, Train, BedDouble, CalendarOff, ClipboardList, ClipboardCheck, TramFront, Building2, Warehouse, ShieldAlert, BadgeAlert, LayoutDashboard, PhoneCall, RefreshCw } from 'lucide-react';
import { KpiCard, PageHeader, presetRange } from '@/components/common';
import { Button } from '@/components/ui/button';
import { AreaViz, BarViz, DonutViz, STATUS, VizCard } from '@/components/charts';
import { useEmployees } from '@/features/employees/api';
import { useTerminals } from '@/features/master-data/api';
import { useDashboard } from '@/features/reports/api';
import { useUiStore } from '@/stores/ui';
import { fmtNumber, fmtRelative } from '@/lib/format';
import { DashboardFilters, type DashFilterState } from '../components/DashboardFilters';
import { DutyWatch } from '../components/LiveWidgets';
import { DASHBOARD_FILTERS_AVAILABLE } from '@/features/reports/api';
import { IntegrationHealth, OperationalAlerts, PendingApprovals, RecentActivity, UpcomingAssignments } from '../components/Widgets';

export function AdminDashboard() {
  const terminalId = useUiStore((s) => s.terminalId);
  const [f, setF] = useState<DashFilterState>({ range: presetRange(14), craft: '', boardId: '' });
  const q = useDashboard({ from: f.range.from, to: f.range.to, terminalId: terminalId || undefined, craft: f.craft || undefined, boardId: f.boardId || undefined });
  const d = q.data;
  // The dashboard service sends only a few counts; what the employee and terminal lists can answer is taken from there.
  const people = useEmployees(!!d && d.totalEmployees == null).data?.filter((e) => e.status !== 'INACTIVE');
  const terminals = useTerminals().data;
  const byCraft = d?.workforceByCraft.length ? d.workforceByCraft : [...(people ?? []).reduce((m, e) => m.set(e.craft || 'Not provided', (m.get(e.craft || 'Not provided') ?? 0) + 1), new Map<string, number>())].map(([craft, count]) => ({ craft, count }));
  const n = (v?: number | null) => fmtNumber(v);
  const fillRate = d && d.openVacancies != null && d.filledVacancies != null && d.openVacancies + d.filledVacancies ? Math.round((d.filledVacancies / (d.openVacancies + d.filledVacancies)) * 100) : null;
  const src = ['reports.dashboard'] as const;
  const common = { loading: q.isLoading, error: q.error, onRetry: () => q.refetch(), sources: [...src] };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations overview"
        description="Railway-wide workforce, coverage and compliance at a glance."
        icon={<LayoutDashboard />}
        sources={[...src]}
        meta={d && <span>Updated {fmtRelative(d.generatedAt)}</span>}
        actions={<Button variant="outline" size="sm" onClick={() => q.refetch()} loading={q.isFetching && !q.isLoading}><RefreshCw /> Refresh</Button>}
      />
      <DashboardFilters value={f} onChange={setF} />

      <section aria-label="Key indicators" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Total employees" value={n(d?.totalEmployees ?? people?.length)} icon={<Users />} tone="primary" loading={q.isLoading} error={q.isError} href="/employees" />
        <KpiCard label="Available crew" value={n(d?.availableCrew)} icon={<UserCheck />} tone="success" loading={q.isLoading} error={q.isError} href="/boards" />
        <KpiCard label="On-duty crew" value={n(d?.onDutyCrew)} icon={<Train />} tone="primary" loading={q.isLoading} error={q.isError} href="/duty-rest" />
        <KpiCard label="Resting crew" value={n(d?.restingCrew)} icon={<BedDouble />} tone="cyan" loading={q.isLoading} error={q.isError} href="/duty-rest" />
        <KpiCard label="On leave" value={n(d?.onLeave)} icon={<CalendarOff />} tone="warning" loading={q.isLoading} error={q.isError} href="/leave" />
        <KpiCard label="Open vacancies" value={n(d?.openVacancies)} icon={<ClipboardList />} tone={(d?.openVacancies ?? 0) > 5 ? 'danger' : 'warning'} loading={q.isLoading} error={q.isError} href="/vacancies" />
        {d?.activeCalls != null && <KpiCard label="Active calls" value={n(d.activeCalls)} icon={<PhoneCall />} tone="primary" href="/calling" />}
        {d?.pendingLeaveRequests != null && <KpiCard label="Leave to decide" value={n(d.pendingLeaveRequests)} icon={<CalendarOff />} tone={d.pendingLeaveRequests ? 'warning' : 'success'} href="/leave" />}
        <KpiCard label="Filled vacancies" value={n(d?.filledVacancies)} icon={<ClipboardCheck />} tone="success" loading={q.isLoading} error={q.isError} footer={fillRate != null ? `${fillRate}% fill rate` : undefined} href="/vacancies" />
        <KpiCard label="Total trains" value={n(d?.totalTrains)} icon={<TramFront />} loading={q.isLoading} error={q.isError} href="/master/trains" />
        <KpiCard label="Terminals" value={n(d?.totalTerminals ?? terminals?.length)} icon={<Building2 />} loading={q.isLoading} error={q.isError} href="/master/terminals" />
        <KpiCard label="Yards" value={n(d?.totalYards)} icon={<Warehouse />} loading={q.isLoading} error={q.isError} href="/master/yards" />
        <KpiCard label="Compliance alerts" value={n(d?.complianceAlerts)} icon={<ShieldAlert />} tone={d?.complianceAlerts == null ? 'default' : d.complianceAlerts ? 'danger' : 'success'} loading={q.isLoading} error={q.isError} hint="Employees in Warning or Hard stop, as calculated by the backend compliance service." href="/duty-rest" />
        <KpiCard label="Expiring qualifications" value={n(d?.expiringQualifications)} icon={<BadgeAlert />} tone="warning" loading={q.isLoading} error={q.isError} hint="Expiring within 90 days" href="/qualifications" />
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <VizCard title="Crew availability" description="Daily headcount by availability state" data={d?.availabilityTrend} x="date" series={[{ key: 'available', label: 'Available' }, { key: 'onDuty', label: 'On duty' }, { key: 'resting', label: 'Resting' }, { key: 'leave', label: 'On leave' }]} className="xl:col-span-2" {...common}>
          <AreaViz data={d?.availabilityTrend ?? []} x="date" series={[{ key: 'available', label: 'Available' }, { key: 'onDuty', label: 'On duty' }, { key: 'resting', label: 'Resting' }, { key: 'leave', label: 'On leave' }]} />
        </VizCard>
        <VizCard title="Workforce distribution" description="Employees by classification" data={byCraft} x="craft" series={[{ key: 'count', label: 'Employees' }]} {...common}>
          <DonutViz data={byCraft} nameKey="craft" valueKey="count" />
        </VizCard>
        <VizCard title="Vacancy trends" description="Opened, filled and unfilled per day" data={d?.vacancyTrend} x="date" series={[{ key: 'opened', label: 'Opened' }, { key: 'filled', label: 'Filled' }, { key: 'unfilled', label: 'Unfilled' }]} {...common}>
          <BarViz data={d?.vacancyTrend ?? []} x="date" series={[{ key: 'opened', label: 'Opened' }, { key: 'filled', label: 'Filled' }, { key: 'unfilled', label: 'Unfilled' }]} />
        </VizCard>
        <VizCard title="Calling performance" description="Call attempt outcomes per day" data={d?.callingPerformance} x="date" series={[{ key: 'accepted', label: 'Accepted' }, { key: 'refused', label: 'Refused' }, { key: 'noAnswer', label: 'No answer' }]} {...common}>
          <BarViz stacked data={d?.callingPerformance ?? []} x="date" series={[{ key: 'accepted', label: 'Accepted' }, { key: 'refused', label: 'Refused' }, { key: 'noAnswer', label: 'No answer' }]} />
        </VizCard>
        <VizCard title="Assignment coverage" description="Today’s required vs covered positions by terminal" data={d?.coverage} x="terminal" series={[{ key: 'required', label: 'Required' }, { key: 'covered', label: 'Covered' }]} {...common}>
          <BarViz horizontal data={d?.coverage ?? []} x="terminal" series={[{ key: 'required', label: 'Required' }, { key: 'covered', label: 'Covered' }]} />
        </VizCard>
        <VizCard title="Duty & rest compliance" description="Daily employee-state counts from the compliance service" data={d?.compliance} x="date" series={[{ key: 'compliant', label: 'Compliant' }, { key: 'warning', label: 'Warning' }, { key: 'hardStop', label: 'Hard stop' }]} className="xl:col-span-3" height={220} {...common}>
          <AreaViz height={220} data={d?.compliance ?? []} x="date" series={[{ key: 'compliant', label: 'Compliant', color: STATUS.good }, { key: 'warning', label: 'Warning', color: STATUS.warning }, { key: 'hardStop', label: 'Hard stop', color: STATUS.critical }]} />
        </VizCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <RecentActivity terminalId={terminalId || undefined} />
        <UpcomingAssignments terminalId={terminalId} />
        <OperationalAlerts />
        <PendingApprovals />
        {!DASHBOARD_FILTERS_AVAILABLE && <DutyWatch terminalId={terminalId || undefined} />}
        <IntegrationHealth className="xl:col-span-2" />
      </div>
    </div>
  );
}
