import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { BellRing, Clock, HeartPulse, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Can, DataTable, FilterSelect, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { Progress } from '@/components/ui/misc';
import { AlertSettingsDialog } from '@/features/common/components/AlertSettingsDialog';
import { useAlertSettings } from '@/features/common/localNotifications';
import { dutyLevel } from '@/features/common/alerts';
import { useTerminals } from '@/features/master-data/api';
import { useUiStore } from '@/stores/ui';
import { fmtDayTime, fmtMinutes, fmtRelative } from '@/lib/format';
import type { DutyRestStatus, RestState } from '@/types/domain';
import { countStates, notRated } from '../summary';
import { OVERVIEW_AVAILABLE, knowsTerminals, useDutyOverview } from '../api';
import { windowCodes, windowLabel } from '../windows';
import { ConfiguredLimits } from '../components/ConfiguredLimits';
import { RecordTimeDialog } from '../components/RecordTimeDialog';

const STATES = ['RESTED', 'ON_DUTY', 'RESTING', 'WARNING', 'HARD_STOP', 'UNKNOWN'] as const;

export function DutyRestPage() {
  const nav = useNavigate();
  const globalTerminal = useUiStore((s) => s.terminalId);
  const [term, setTerm] = useState('');
  const [state, setState] = useState('');
  const [recordOpen, setRecordOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { settings } = useAlertSettings();
  const terminals = useTerminals();
  const q = useDutyOverview({ terminalId: (term || globalTerminal) || undefined }, 60_000);
  const rows = useMemo(() => (q.data ?? []).filter((r) => !state || (state === 'NEAR' ? !!dutyLevel(r, settings) : r.state === state)), [q.data, state, settings]);
  const near = (q.data ?? []).filter((r) => dutyLevel(r, settings)).length;
  const failed = (q.data ?? []).filter((r) => r.loadError).length;
  const noTerminals = !OVERVIEW_AVAILABLE && !!q.data?.length && !knowsTerminals(q.data);
  const codes = useMemo(() => windowCodes(q.data ?? []).join(), [q.data]);
  const count = (s: RestState) => countStates(q.data, s) ?? '—';
  const unrated = (q.data ?? []).filter((r) => !r.loadError && notRated(r)).length;

  const columns = useMemo<ColumnDef<DutyRestStatus, unknown>[]>(() => [
    { id: 'employee', accessorFn: (r) => r.employeeName ?? r.employeeId, header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'state', header: 'State', cell: ({ row: { original: r } }) => <div><StatusBadge status={r.state} label={r.loadError ? 'Not checked' : undefined} />{r.loadError && <p className="mt-0.5 max-w-[14rem] truncate text-[11px] text-muted-foreground" title={r.loadError}>{r.loadError}</p>}</div>, meta: { exportValue: (r: DutyRestStatus) => (r.loadError ? 'Not checked' : r.state) } },
    ...codes.split(',').map<ColumnDef<DutyRestStatus, unknown>>((w) => ({
      id: `w${w}`,
      accessorFn: (r) => { const x = r.windows.find((y) => y.window === w); return x && x.limitMinutes ? x.usedMinutes / x.limitMinutes : undefined; },
      header: `${windowLabel(w)} used`,
      meta: { exportValue: (r: DutyRestStatus) => { const x = r.windows.find((y) => y.window === w); return x?.limitMinutes ? `${Math.round((x.usedMinutes / x.limitMinutes) * 100)}% (${fmtMinutes(x.usedMinutes)} of ${fmtMinutes(x.limitMinutes)})` : ''; } },
      cell: ({ row: { original: r } }) => {
        const x = r.windows.find((y) => y.window === w);
        if (!x) return '—';
        const pct = x.limitMinutes ? (x.usedMinutes / x.limitMinutes) * 100 : 0;
        return <div className="w-28 space-y-0.5"><Progress value={pct} label={`${windowLabel(w)} ${Math.round(pct)}%`} indicatorClassName={pct >= 100 ? 'bg-destructive' : pct >= settings.limitPercent ? 'bg-warning' : 'bg-primary'} /><p className="text-[10px] tabular text-muted-foreground">{fmtMinutes(x.usedMinutes)} / {fmtMinutes(x.limitMinutes)}</p></div>;
      },
    })),
    { accessorKey: 'remainingDutyMinutes', header: 'Remaining duty', cell: ({ getValue }) => fmtMinutes(getValue() as number), meta: { className: 'tabular' } },
    { accessorKey: 'timeToLimitMinutes', header: 'Time to limit', cell: ({ getValue }) => { const v = getValue() as number | null; return v == null ? '—' : <span className={v <= settings.limitMinutes ? 'font-semibold text-destructive' : ''}>{fmtMinutes(v)}</span>; }, meta: { className: 'tabular' } },
    { accessorKey: 'projectedAvailableAt', header: 'Available at', cell: ({ getValue }) => fmtDayTime(getValue() as string | null) },
    { accessorKey: 'ruleVersion', header: 'Rule version', cell: ({ getValue }) => <span className="font-mono text-[11px]">{getValue() as string}</span> },
    { accessorKey: 'evaluatedAt', header: 'Evaluated', cell: ({ getValue }) => <span className="text-xs text-muted-foreground">{fmtRelative(getValue() as string)}</span> },
  ], [codes, settings.limitPercent, settings.limitMinutes]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Duty & rest compliance"
        description="All values are calculated by the backend compliance service. Limits shown are the ones it returns — CrewRail does not apply its own."
        icon={<HeartPulse />}
        sources={[OVERVIEW_AVAILABLE ? 'dutyRest.overview' : 'dutyRest.status']}
        meta={!OVERVIEW_AVAILABLE && q.dataUpdatedAt ? <span>Loaded {fmtRelative(new Date(q.dataUpdatedAt).toISOString())}; refreshes every 5 minutes</span> : undefined}
        actions={<>
          <Button variant="outline" onClick={() => q.refetch()} loading={q.isFetching && !q.isLoading}><RefreshCw /> Refresh</Button>
          <Button variant="outline" onClick={() => setAlertsOpen(true)}><BellRing /> Alert settings</Button>
          <Button asChild variant="outline"><Link to="/duty-rest/exceptions"><ShieldAlert /> Exceptions</Link></Button>
          <Can permission="time:write"><Button onClick={() => setRecordOpen(true)}><Clock /> Record time</Button></Can>
        </>}
      />
      {failed > 0 && <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">The status of {failed} employee{failed === 1 ? '' : 's'} could not be loaded. They are listed as unknown and are not counted as compliant.</p>}
      {unrated > 0 && <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">The backend sent no limits or compliance state for {unrated} employee{unrated === 1 ? '' : 's'}. They are not counted as compliant; check rest with the crew office.</p>}
      {noTerminals && globalTerminal && <p className="text-xs text-muted-foreground">The backend does not return home terminals, so employees of all terminals are shown.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Rested" value={count('RESTED')} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="On duty" value={count('ON_DUTY')} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Resting" value={count('RESTING')} tone="cyan" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Warning" value={count('WARNING')} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Hard stop" value={count('HARD_STOP')} tone="danger" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Needs attention" value={near} tone={near ? 'warning' : unrated ? 'default' : 'success'} hint="At a hard stop, in warning, or past the thresholds in your alert settings." loading={q.isLoading} error={q.isError} />
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(r) => r.employeeId}
        onRowClick={(r) => nav(`/duty-rest/${encodeURIComponent(r.employeeId)}`)}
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
            {!noTerminals && <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />}
            <FilterSelect label="State" value={state} onChange={setState} options={[{ value: 'NEAR', label: 'Needs attention' }, ...STATES.map((s) => ({ value: s as string, label: s.replace('_', ' ') }))]} />
          </>
        }
      />
      <Can permission="rules:read"><ConfiguredLimits /></Can>
      <RecordTimeDialog open={recordOpen} onOpenChange={setRecordOpen} />
      <AlertSettingsDialog open={alertsOpen} onOpenChange={setAlertsOpen} />
    </div>
  );
}
