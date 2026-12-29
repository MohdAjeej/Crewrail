import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Clock, HeartPulse } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Can, DataTable, FilterSelect, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { Progress } from '@/components/ui/misc';
import { NativeSelect } from '@/components/ui/input';
import { endpointAvailable } from '@/lib/api/client';
import { useEmployees } from '@/features/employees/api';
import { useTerminals } from '@/features/master-data/api';
import { useUiStore } from '@/stores/ui';
import { fmtDayTime, fmtMinutes, fmtRelative } from '@/lib/format';
import type { DutyRestStatus } from '@/types/domain';
import { useDutyOverview } from '../api';
import { RecordTimeDialog } from '../components/RecordTimeDialog';

const STATES = ['RESTED', 'ON_DUTY', 'RESTING', 'WARNING', 'HARD_STOP'] as const;

export function DutyRestPage() {
  const nav = useNavigate();
  const globalTerminal = useUiStore((s) => s.terminalId);
  const [term, setTerm] = useState('');
  const [state, setState] = useState('');
  const [recordOpen, setRecordOpen] = useState(false);
  const terminals = useTerminals();
  const q = useDutyOverview({ terminalId: (term || globalTerminal) || undefined }, 60_000);
  const rows = useMemo(() => (q.data ?? []).filter((r) => !state || r.state === state), [q.data, state]);
  const count = (s: string) => (q.data ?? []).filter((r) => r.state === s).length;

  const columns = useMemo<ColumnDef<DutyRestStatus, unknown>[]>(() => [
    { id: 'employee', accessorFn: (r) => r.employeeName ?? r.employeeId, header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'state', header: 'State', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    ...(['24H', '7D', '28D'] as const).map<ColumnDef<DutyRestStatus, unknown>>((w) => ({
      id: `w${w}`,
      accessorFn: (r) => { const x = r.windows.find((y) => y.window === w); return x && x.limitMinutes ? x.usedMinutes / x.limitMinutes : undefined; },
      header: `${w} used`,
      cell: ({ row: { original: r } }) => {
        const x = r.windows.find((y) => y.window === w);
        if (!x) return '—';
        const pct = x.limitMinutes ? (x.usedMinutes / x.limitMinutes) * 100 : 0;
        return <div className="w-28 space-y-0.5"><Progress value={pct} label={`${w} ${Math.round(pct)}%`} indicatorClassName={pct >= 100 ? 'bg-destructive' : pct >= 85 ? 'bg-warning' : 'bg-primary'} /><p className="text-[10px] tabular text-muted-foreground">{fmtMinutes(x.usedMinutes)} / {fmtMinutes(x.limitMinutes)}</p></div>;
      },
    })),
    { accessorKey: 'remainingDutyMinutes', header: 'Remaining duty', cell: ({ getValue }) => fmtMinutes(getValue() as number), meta: { className: 'tabular' } },
    { accessorKey: 'timeToLimitMinutes', header: 'Time to limit', cell: ({ getValue }) => { const v = getValue() as number | null; return v == null ? '—' : <span className={v < 60 ? 'font-semibold text-destructive' : ''}>{fmtMinutes(v)}</span>; }, meta: { className: 'tabular' } },
    { accessorKey: 'projectedAvailableAt', header: 'Available at', cell: ({ getValue }) => fmtDayTime(getValue() as string | null) },
    { accessorKey: 'ruleVersion', header: 'Rule version', cell: ({ getValue }) => <span className="font-mono text-[11px]">{getValue() as string}</span> },
    { accessorKey: 'evaluatedAt', header: 'Evaluated', cell: ({ getValue }) => <span className="text-xs text-muted-foreground">{fmtRelative(getValue() as string)}</span> },
  ], []);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Duty & rest compliance"
        description="All values are calculated by the backend compliance service. Limits shown are the ones it returns — CrewRail does not apply its own."
        icon={<HeartPulse />}
        sources={['dutyRest.overview']}
        actions={<Can permission="time:write"><Button onClick={() => setRecordOpen(true)}><Clock /> Record time</Button></Can>}
      />
      {!endpointAvailable('dutyRest.overview') && <EmployeePicker onPick={(id) => nav(`/duty-rest/${encodeURIComponent(id)}`)} />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard label="Rested" value={count('RESTED')} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="On duty" value={count('ON_DUTY')} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Resting" value={count('RESTING')} tone="cyan" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Warning" value={count('WARNING')} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Hard stop" value={count('HARD_STOP')} tone="danger" loading={q.isLoading} error={q.isError} />
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(r) => r.employeeId}
        onRowClick={(r) => nav(`/duty-rest/${r.employeeId}`)}
        searchable
        searchPlaceholder="Search employee…"
        exportName="duty-rest-compliance"
        exportTitle="Duty & rest compliance"
        exportPermission="reports:export"
        initialSort={[{ id: 'timeToLimitMinutes', desc: false }]}
        rowClassName={(r) => (r.state === 'HARD_STOP' ? 'bg-destructive/5' : r.state === 'WARNING' ? 'bg-warning/5' : undefined)}
        caption="Duty and rest compliance"
        toolbar={
          <>
            <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
            <FilterSelect label="State" value={state} onChange={setState} options={STATES.map((s) => ({ value: s, label: s.replace('_', ' ') }))} />
          </>
        }
      />
      <RecordTimeDialog open={recordOpen} onOpenChange={setRecordOpen} />
    </div>
  );
}

/** The backend returns duty/rest status for one employee at a time, so an employee is chosen first. */
function EmployeePicker({ onPick }: { onPick: (id: string) => void }) {
  const employees = useEmployees();
  return (
    <label className="block space-y-1.5 rounded-xl border bg-card p-4 text-sm font-medium">
      <span className="block">Show duty and rest for one employee</span>
      <NativeSelect value="" disabled={!employees.data?.length} onChange={(e) => e.target.value && onPick(e.target.value)} className="max-w-md">
        <option value="">{employees.isError ? 'Employees could not be loaded' : employees.isLoading ? 'Loading…' : 'Select…'}</option>
        {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.name} · {e.number}</option>)}
      </NativeSelect>
    </label>
  );
}
