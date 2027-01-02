import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { addDays, format } from 'date-fns';
import { BrainCircuit } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DataTable, DateRangePicker, EmptyState, FilterSelect, KpiCard, StatusBadge } from '@/components/common';
import { LineViz, VizCard } from '@/components/charts';
import { useTerminals } from '@/features/master-data/api';
import { useApiList } from '@/lib/api/hooks';
import { fmtDate, fmtNumber, fmtRelative } from '@/lib/format';
import { RegisterTabs } from '../register/RegisterTabs';
import { SCENARIOS } from './configs';

interface Demand { date: string; actual: number | null; forecast: number; low: number; high: number }
interface Shortage { terminalName: string; craft: string; weekOf: string; required: number; available: number; shortage: number }
interface Fatigue { employeeId: string; employeeName: string; score: number; level: string; factors: string[]; evaluatedAt: string; modelVersion?: string }
const SERIES = [{ key: 'actual', label: 'Actual' }, { key: 'forecast', label: 'Forecast' }, { key: 'low', label: 'Low' }, { key: 'high', label: 'High' }];
const day = (d: Date) => format(d, 'yyyy-MM-dd');

function DemandForecast() {
  const [range, setRange] = useState({ from: day(addDays(new Date(), -14)), to: day(addDays(new Date(), 28)) });
  const [terminalId, setTerminalId] = useState('');
  const terminals = useTerminals();
  const q = useApiList<Demand>(['analytics', 'demand', range, terminalId], 'analytics.demand', { query: { ...range, terminalId: terminalId || undefined } });
  const ahead = (q.data ?? []).filter((d) => d.actual == null);
  const peak = ahead.length ? ahead.reduce((a, b) => (b.forecast > a.forecast ? b : a)) : null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker value={range} onChange={setRange} presets={[]} />
        <FilterSelect label="Terminal" value={terminalId} onChange={setTerminalId} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <KpiCard label="Days forecast" value={ahead.length} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Highest demand" value={fmtNumber(peak?.forecast)} footer={peak ? fmtDate(peak.date) : undefined} tone="warning" loading={q.isLoading} error={q.isError} />
      </div>
      <VizCard title="Crew demand" description="Crew needed per day, with the forecast range" data={q.data} x="date" series={SERIES} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} sources={['analytics.demand']} height={320}>
        <LineViz data={q.data ?? []} x="date" series={SERIES} height={320} />
      </VizCard>
    </div>
  );
}

function Shortages() {
  const q = useApiList<Shortage>(['analytics', 'shortages'], 'analytics.shortages');
  const columns = useMemo<ColumnDef<Shortage, unknown>[]>(() => [
    { accessorKey: 'weekOf', header: 'Week of', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'terminalName', header: 'Terminal' },
    { accessorKey: 'craft', header: 'Classification' },
    { accessorKey: 'required', header: 'Required', meta: { className: 'tabular' } },
    { accessorKey: 'available', header: 'Available', meta: { className: 'tabular' } },
    { accessorKey: 'shortage', header: 'Short', cell: ({ getValue }) => <span className={(getValue() as number) > 0 ? 'font-semibold text-destructive' : undefined}>{getValue() as number}</span>, meta: { className: 'tabular' } },
  ], []);
  return <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => `${r.weekOf}|${r.terminalName}|${r.craft}`} searchable exportName="staffing-shortages" caption="Expected staffing shortages" initialSort={[{ id: 'shortage', desc: true }]} empty={<EmptyState title="No shortages expected" compact />} />;
}

const LEVEL: Record<string, string> = { HIGH: 'FAILED', MODERATE: 'WARNING', LOW: 'ACTIVE' };
function FatigueRisk() {
  const q = useApiList<Fatigue>(['analytics', 'fatigue'], 'analytics.fatigue');
  const [level, setLevel] = useState('');
  const rows = useMemo(() => q.data?.filter((r) => !level || r.level === level), [q.data, level]);
  const count = (l: string) => q.data?.filter((r) => r.level === l).length ?? '—';
  const columns = useMemo<ColumnDef<Fatigue, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'score', header: 'Score', meta: { className: 'tabular' } },
    { accessorKey: 'level', header: 'Risk', cell: ({ getValue }) => <StatusBadge status={LEVEL[getValue() as string] ?? 'UNKNOWN'} label={(getValue() as string).charAt(0) + (getValue() as string).slice(1).toLowerCase()} /> },
    { id: 'factors', accessorFn: (r) => (r.factors ?? []).join(', '), header: 'Factors', cell: ({ row: { original: r } }) => <div className="flex flex-wrap gap-1">{(r.factors ?? []).map((f) => <Badge key={f} tone="outline">{f}</Badge>)}</div> },
    { accessorKey: 'evaluatedAt', header: 'Evaluated', cell: ({ getValue }) => fmtRelative(getValue() as string) },
  ], []);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Scores come from the backend’s fatigue model{q.data?.[0]?.modelVersion ? ` (${q.data[0].modelVersion})` : ''}. They support planning and do not replace duty and rest rules.</p>
      <div className="grid grid-cols-3 gap-3">
        <KpiCard label="High risk" tone="danger" value={count('HIGH')} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Moderate risk" tone="warning" value={count('MODERATE')} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Low risk" tone="success" value={count('LOW')} loading={q.isLoading} error={q.isError} />
      </div>
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.employeeId} searchable exportName="fatigue-risk" exportPermission="reports:export" caption="Fatigue risk" initialSort={[{ id: 'score', desc: true }]}
        toolbar={<FilterSelect label="Risk" value={level} onChange={setLevel} options={['HIGH', 'MODERATE', 'LOW'].map((l) => ({ value: l, label: l.charAt(0) + l.slice(1).toLowerCase() }))} />} />
    </div>
  );
}

export function AnalyticsPage() {
  return (
    <RegisterTabs base="/analytics" title="Advanced workforce analytics" description="Demand forecast, shortages, fatigue risk and planning scenarios." icon={<BrainCircuit />}
      tabs={[{ slug: 'demand', label: 'Demand forecast', content: <DemandForecast /> }, { slug: 'shortages', label: 'Shortages', content: <Shortages /> }, { slug: 'fatigue', label: 'Fatigue risk', content: <FatigueRisk /> }, { slug: 'scenarios', label: 'Workforce planning', register: SCENARIOS }]} />
  );
}
