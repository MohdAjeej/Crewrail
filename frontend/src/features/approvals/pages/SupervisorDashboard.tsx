import { Link } from 'react-router-dom';
import { AlertTriangle, CheckSquare, ClipboardCheck, HeartPulse, LayoutDashboard, PhoneCall, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { KpiCard, PageHeader } from '@/components/common';
import { AreaViz, BarViz, VizCard } from '@/components/charts';
import { OperationalAlerts, PendingApprovals, RecentActivity, UpcomingAssignments } from '@/features/dashboards/components/Widgets';
import { useAttendance } from '@/features/attendance/api';
import { useDashboard } from '@/features/reports/api';
import { useOverrides } from '@/features/calling/api';
import { useUiStore } from '@/stores/ui';
import { fmtDate } from '@/lib/format';
import { endpointAvailable } from '@/lib/api/client';
import { usePendingLeave } from '@/features/leave/api';
import { useOpenVacancies } from '@/features/vacancies/api';
import { useDutyOverview } from '@/features/duty-rest/api';
import { countStates } from '@/features/duty-rest/summary';
import { DutyWatch } from '@/features/dashboards/components/LiveWidgets';
import { useApprovals } from '../api';

const QUEUE = endpointAvailable('approvals.list');

/** First three figures: from the approval queue when it exists, otherwise from the calls the backend has. */
function QueueKpis() {
  const approvals = useApprovals();
  const overrides = useOverrides('PENDING');
  const attendance = useAttendance();
  const open = (approvals.data ?? []).filter((a) => a.status === 'PENDING' || a.status === 'ESCALATED');
  const pendingTime = (attendance.data ?? []).filter((a) => a.approval === 'PENDING').length;
  return (
    <>
      <KpiCard label="Approvals waiting" value={open.length} icon={<CheckSquare />} tone="primary" loading={approvals.isLoading} error={approvals.isError} href="/approvals" />
      <KpiCard label="Override requests" value={overrides.data?.length ?? 0} icon={<PhoneCall />} tone="warning" loading={overrides.isLoading} error={overrides.isError} href="/calling" />
      <KpiCard label="Time records to approve" value={pendingTime} icon={<ClipboardCheck />} loading={attendance.isLoading} error={attendance.isError} href="/attendance" />
    </>
  );
}
function LiveKpis() {
  const leave = usePendingLeave();
  const vacancies = useOpenVacancies(60_000);
  const duty = useDutyOverview({}, 60_000);
  const stopped = countStates(duty.data, 'HARD_STOP');
  return (
    <>
      <KpiCard label="Leave to approve" value={leave.data?.length ?? 0} icon={<CheckSquare />} tone="primary" loading={leave.isLoading} error={leave.isError} href="/leave" />
      <KpiCard label="Open vacancies" value={vacancies.data?.length ?? 0} icon={<PhoneCall />} tone="warning" loading={vacancies.isLoading} error={vacancies.isError} href="/vacancies" />
      <KpiCard label="At a hard stop" value={stopped ?? '—'} icon={<ClipboardCheck />} tone={stopped == null ? 'default' : stopped ? 'danger' : 'success'} footer={stopped == null && !duty.isLoading ? 'Not provided' : undefined} loading={duty.isLoading} error={duty.isError} href="/duty-rest" />
    </>
  );
}

export function SupervisorDashboard() {
  const terminalId = useUiStore((s) => s.terminalId) || undefined;
  const d = useDashboard({ terminalId });
  const r = d.data;
  const compliance = (r?.compliance ?? []).map((c) => ({ ...c, label: fmtDate(c.date).replace(/, \d{4}$/, '') }));
  const availability = (r?.availabilityTrend ?? []).map((c) => ({ ...c, label: fmtDate(c.date).replace(/, \d{4}$/, '') }));
  return (
    <div className="space-y-5">
      <PageHeader title="Supervisor dashboard" description="Approvals, crew status and compliance for your terminal." icon={<LayoutDashboard />} sources={['reports.dashboard', 'approvals.list']}
        actions={<Button asChild><Link to={QUEUE ? '/approvals' : '/leave'}><CheckSquare /> {QUEUE ? 'Open approval queue' : 'Decide leave requests'}</Link></Button>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {QUEUE ? <QueueKpis /> : <LiveKpis />}
        <KpiCard label="Available crew" value={r?.availableCrew ?? '—'} icon={<Users />} tone="success" loading={d.isLoading} error={d.isError} />
        <KpiCard label="On duty" value={r?.onDutyCrew ?? '—'} icon={<HeartPulse />} loading={d.isLoading} error={d.isError} />
        <KpiCard label="Compliance alerts" value={r?.complianceAlerts ?? '—'} icon={<AlertTriangle />} tone={r?.complianceAlerts == null ? 'default' : r.complianceAlerts ? 'danger' : 'success'} loading={d.isLoading} error={d.isError} href="/duty-rest" />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <PendingApprovals className="xl:col-span-1" limit={6} />
        <VizCard className="xl:col-span-2" title="Compliance trend" description="Employees compliant, warning and at hard stop (backend-evaluated)" data={compliance} x="label" series={[{ key: 'compliant', label: 'Compliant' }, { key: 'warning', label: 'Warning' }, { key: 'hardStop', label: 'Hard stop' }]} loading={d.isLoading} error={d.error} onRetry={() => d.refetch()} sources={['reports.dashboard']}>
          <BarViz stacked data={compliance} x="label" series={[{ key: 'compliant', label: 'Compliant' }, { key: 'warning', label: 'Warning', color: 'hsl(var(--warning))' }, { key: 'hardStop', label: 'Hard stop', color: 'hsl(var(--destructive))' }]} />
        </VizCard>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <VizCard title="Crew availability" description="Daily availability mix" data={availability} x="label" series={[{ key: 'available', label: 'Available' }, { key: 'onDuty', label: 'On duty' }, { key: 'resting', label: 'Resting' }, { key: 'leave', label: 'Leave' }]} loading={d.isLoading} error={d.error}>
          <AreaViz data={availability} x="label" series={[{ key: 'available', label: 'Available' }, { key: 'onDuty', label: 'On duty' }, { key: 'resting', label: 'Resting' }, { key: 'leave', label: 'Leave' }]} />
        </VizCard>
        <OperationalAlerts />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <UpcomingAssignments terminalId={terminalId} />
        {!QUEUE && <DutyWatch terminalId={terminalId} />}
        <RecentActivity terminalId={terminalId} />
      </div>
    </div>
  );
}
