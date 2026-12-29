import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { FileBarChart, LineChart as LineIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DateRangePicker, FilterSelect, KpiCard, PageHeader } from '@/components/common';
import { AreaViz, BarViz, LineViz, VizCard } from '@/components/charts';
import { useTerminals } from '@/features/master-data/api';
import { fmtDate, fmtNumber, fmtPercent } from '@/lib/format';
import { ANALYTICS_SOURCE, DASHBOARD_FILTERS_AVAILABLE, useAnalytics } from '../api';

const short = (d: string) => fmtDate(d).replace(/, \d{4}$/, '');

export function ManagerDashboard() {
  const terminals = useTerminals();
  const [range, setRange] = useState({ from: format(subDays(new Date(), 13), 'yyyy-MM-dd'), to: format(new Date(), 'yyyy-MM-dd') });
  const [terminalId, setTerminalId] = useState('');
  const q = useAnalytics({ from: range.from, to: range.to, terminalId: terminalId || undefined });
  const a = q.data;
  const fillRate = a && a.filledVacancies != null && a.openVacancies != null && a.filledVacancies + a.openVacancies > 0 ? a.filledVacancies / (a.filledVacancies + a.openVacancies) : null;
  const calls = a?.callingPerformance ?? [];
  const accepted = calls.reduce((s, c) => s + c.accepted, 0);
  const attempts = calls.reduce((s, c) => s + c.accepted + c.refused + c.noAnswer, 0);
  const otTotal = a?.overtime.length ? a.overtime.reduce((s, o) => s + o.hours, 0) : null;
  const common = { loading: q.isLoading, error: q.error, onRetry: () => q.refetch(), sources: [ANALYTICS_SOURCE as 'reports.analytics' | 'reports.dashboard'] };
  const resp = (a?.responseTimes ?? []).map((r) => ({ ...r, label: short(r.date) }));
  const demand = (a?.demand ?? []).map((r) => ({ ...r, label: short(r.date) + (r.forecast ? ' (f)' : '') }));
  const ot = (a?.overtime ?? []).map((r) => ({ ...r, label: short(r.date) }));
  const miles = (a?.mileage ?? []).map((r) => ({ ...r, label: short(r.date) }));
  const ovr = (a?.overrides ?? []).map((r) => ({ ...r, label: short(r.date) }));
  return (
    <div className="space-y-5">
      <PageHeader title="Management analytics" description="Workforce, calling, overtime and compliance trends." icon={<LineIcon />} sources={common.sources}
        actions={<Button asChild variant="outline"><Link to="/reports"><FileBarChart /> All reports</Link></Button>} />
      <div className="flex flex-wrap items-center gap-2">
        <fieldset disabled={!DASHBOARD_FILTERS_AVAILABLE} className="contents">
        <DateRangePicker value={range} onChange={setRange} />
        <FilterSelect label="Terminal" value={terminalId} onChange={setTerminalId} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
        </fieldset>
        {!DASHBOARD_FILTERS_AVAILABLE && <p className="text-xs text-muted-foreground">The backend does not filter these figures yet.</p>}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Workforce" value={fmtNumber(a?.totalEmployees)} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Vacancy fill rate" value={fmtPercent(fillRate)} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Call acceptance" value={fmtPercent(attempts ? accepted / attempts : null)} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Overtime hours" value={fmtNumber(otTotal)} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Compliance alerts" value={fmtNumber(a?.complianceAlerts)} tone={a?.complianceAlerts == null ? 'default' : a.complianceAlerts ? 'danger' : 'success'} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Quals expiring" value={fmtNumber(a?.expiringQualifications)} loading={q.isLoading} error={q.isError} href="/qualifications" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <VizCard title="Crew demand vs supply" description="(f) = forecast supplied by the backend" data={demand} x="label" series={[{ key: 'demand', label: 'Demand' }, { key: 'supply', label: 'Supply' }]} {...common}>
          <LineViz data={demand} x="label" series={[{ key: 'demand', label: 'Demand' }, { key: 'supply', label: 'Supply' }]} />
        </VizCard>
        <VizCard title="Call response time" description="Median and 90th percentile minutes" data={resp} x="label" series={[{ key: 'p50', label: 'Median' }, { key: 'p90', label: 'P90' }]} {...common}>
          <LineViz data={resp} x="label" unit="min" series={[{ key: 'p50', label: 'Median' }, { key: 'p90', label: 'P90' }]} />
        </VizCard>
        <VizCard title="Overtime hours" data={ot} x="label" series={[{ key: 'hours', label: 'Overtime hours' }]} {...common}>
          <BarViz data={ot} x="label" series={[{ key: 'hours', label: 'Overtime hours' }]} />
        </VizCard>
        <VizCard title="Mileage" data={miles} x="label" series={[{ key: 'miles', label: 'Miles' }]} {...common}>
          <AreaViz data={miles} x="label" series={[{ key: 'miles', label: 'Miles' }]} />
        </VizCard>
        <VizCard title="Overrides requested vs approved" data={ovr} x="label" series={[{ key: 'requested', label: 'Requested' }, { key: 'approved', label: 'Approved' }]} {...common}>
          <BarViz data={ovr} x="label" series={[{ key: 'requested', label: 'Requested' }, { key: 'approved', label: 'Approved' }]} />
        </VizCard>
        <VizCard title="Qualification expiries ahead" data={a?.qualificationExpiry} x="month" series={[{ key: 'expiring', label: 'Expiring' }]} {...common}>
          <BarViz data={a?.qualificationExpiry ?? []} x="month" series={[{ key: 'expiring', label: 'Expiring' }]} />
        </VizCard>
      </div>
    </div>
  );
}
