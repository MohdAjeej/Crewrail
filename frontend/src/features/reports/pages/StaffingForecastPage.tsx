import { isMocked } from '@/lib/api/client';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { addDays, format } from 'date-fns';
import { TrendingUp } from 'lucide-react';
import { DataTable, DateRangePicker, EmptyState, FilterSelect, KpiCard, PageHeader } from '@/components/common';
import { LineViz, VizCard } from '@/components/charts';
import { useTerminals } from '@/features/master-data/api';
import { useApiList } from '@/lib/api/hooks';
import { CRAFTS } from '@/lib/constants';
import { fmtDate } from '@/lib/format';

interface Day { date: string; required: number; available: number; shortage: number }
const SERIES = [{ key: 'required', label: 'Required' }, { key: 'available', label: 'Available' }];

export function StaffingForecastPage() {
  const terminals = useTerminals();
  const [range, setRange] = useState(() => ({ from: format(new Date(), 'yyyy-MM-dd'), to: format(addDays(new Date(), 28), 'yyyy-MM-dd') }));
  const [terminalId, setTerminalId] = useState('');
  const [craft, setCraft] = useState('');
  const mock = isMocked('reports.forecast');
  const q = useApiList<Day>(['reports', 'forecast', range, terminalId, craft], 'reports.forecast', { enabled: !!range.from && !!range.to && range.from <= range.to, query: mock ? { ...range, terminalId: terminalId || undefined, craft: craft || undefined } : range });
  const short = q.data?.filter((d) => d.shortage > 0) ?? [];
  const columns = useMemo<ColumnDef<Day, unknown>[]>(() => [
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'required', header: 'Required', meta: { className: 'tabular' } },
    { accessorKey: 'available', header: 'Available', meta: { className: 'tabular' } },
    { accessorKey: 'shortage', header: 'Short', meta: { className: 'tabular' }, cell: ({ getValue }) => <span className={(getValue() as number) > 0 ? 'font-semibold text-destructive' : undefined}>{getValue() as number}</span> },
  ], []);
  return (
    <div className="space-y-5">
      <PageHeader title="Staffing forecast" description="Crew required and available per day, calculated by the backend." icon={<TrendingUp />} sources={['reports.forecast']} />
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker value={range} onChange={setRange} presets={[]} />
        {mock && <FilterSelect label="Terminal" value={terminalId} onChange={setTerminalId} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />}
        {mock && <FilterSelect label="Classification" value={craft} onChange={setCraft} options={CRAFTS.map((c) => ({ value: c, label: c }))} />}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <KpiCard label="Days short of crew" value={q.data?.length ? short.length : '—'} tone={short.length ? 'danger' : 'success'} loading={q.isLoading} error={q.isError} />
        <KpiCard label="Largest shortage" value={q.data?.length ? Math.max(0, ...short.map((d) => d.shortage)) : '—'} loading={q.isLoading} error={q.isError} />
      </div>
      <VizCard title="Required and available crew" data={q.data} x="date" series={SERIES} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} sources={['reports.forecast']} height={300}>
        <LineViz data={q.data ?? []} x="date" series={SERIES} height={300} />
      </VizCard>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(d) => d.date} exportName="staffing-forecast" exportTitle="Staffing forecast" exportPermission="reports:export" caption="Staffing forecast" empty={<EmptyState title="No forecast for this period" compact />} />
    </div>
  );
}
