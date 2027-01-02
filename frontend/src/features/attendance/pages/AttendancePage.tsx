import { ContractPanel, liveContract } from '@/features/common/ContractPanel';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { format, subDays } from 'date-fns';
import { Check, ClipboardCheck, Clock, Download, FileSpreadsheet, FileUp, PenLine, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, DataTable, EmptyState, Field, FilterSelect, KpiCard, MockBadge, PageHeader, StatPill, StatusBadge } from '@/components/common';
import { BarViz, VizCard } from '@/components/charts';
import { usePermission } from '@/lib/auth/store';
import { useAuthStore } from '@/lib/auth/store';
import { useTransferStore } from '@/stores/transfers';
import { exportRows } from '@/lib/export';
import { fmtDate, fmtDateTime, fmtMinutes, fmtNumber, fmtRelative } from '@/lib/format';
import type { AttendanceRecord, EqualizationRow, MileageRecord, OvertimeRecord, PayrollEvent, PayrollExportBatch, TimeCorrection } from '@/types/domain';
import { endpointAvailable } from '@/lib/api/client';
import { RecordTimeDialog } from '@/features/duty-rest/components/RecordTimeDialog';
import { TimeImportDialog } from '../components/TimeImportDialog';
import { useSubmittedTimes, type SubmittedTime } from '../api';
import { useAttendance, useCorrections, useDecideTime, useEqualization, useMileage, useOvertime, usePayrollBatches, usePayrollPreview } from '../api';
import { CorrectionDialog, ManualEntryDialog } from '../components/AttendanceForms';


const RECORDS_AVAILABLE = endpointAvailable('attendance.list');
const MANUAL_AVAILABLE = !liveContract && endpointAvailable('attendance.manual');
const CORRECTIONS_AVAILABLE = !liveContract && endpointAvailable('attendance.requestCorrection');

const BATCHES_AVAILABLE = endpointAvailable('payroll.batches');
const TABS = ['worked', 'attendance', 'mileage', 'overtime', 'corrections', 'equalization', 'payroll'];

function ApproveButtons({ id, kind, status }: { id: string; kind: string; status: string }) {
  const decide = useDecideTime();
  const can = usePermission('attendance:approve');
  if (!can || status !== 'PENDING') return <StatusBadge status={status} />;
  return (
    <div className="flex gap-1">
      <Button endpoint="attendance.decide" size="icon-sm" variant="ghost" className="text-success" aria-label="Approve" disabled={decide.isPending} onClick={(e) => { e.stopPropagation(); decide.mutate({ params: { id }, body: { approved: true, kind } }); }}><Check /></Button>
      <Button endpoint="attendance.decide" size="icon-sm" variant="ghost" className="text-destructive" aria-label="Reject" disabled={decide.isPending} onClick={(e) => { e.stopPropagation(); decide.mutate({ params: { id }, body: { approved: false, kind } }); }}><X /></Button>
    </div>
  );
}

export function AttendancePage() {
  const [manualOpen, setManualOpen] = useState(false);
  const [corrOpen, setCorrOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [search, setSearch] = useSearchParams();
  const first = RECORDS_AVAILABLE ? 'attendance' : 'worked';
  const tab = TABS.includes(search.get('tab') ?? '') ? search.get('tab')! : first;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance, mileage & overtime"
        description="Time records, approvals and payroll export status. CrewRail does not calculate pay — it previews the events sent to payroll."
        icon={<ClipboardCheck />}
        sources={['attendance.list']}
        actions={
          <div className="flex flex-wrap gap-2">
            <Can permission="time:write"><Button variant="outline" onClick={() => setImportOpen(true)}><FileUp /> Import time</Button></Can>
            <Can permission="attendance:write">{CORRECTIONS_AVAILABLE && <Button variant="outline" onClick={() => setCorrOpen(true)}><PenLine /> Request correction</Button>}</Can>
            <Can permission={MANUAL_AVAILABLE ? 'attendance:write' : 'time:write'}><Button onClick={() => setManualOpen(true)}><Clock /> {MANUAL_AVAILABLE ? 'Manual entry' : 'Record time'}</Button></Can>
          </div>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setSearch(v === first ? {} : { tab: v }, { replace: true })}>
        <div className="overflow-x-auto">
          <TabsList variant="line">
            <TabsTrigger value="worked">Time worked</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="mileage">Mileage</TabsTrigger>
            <TabsTrigger value="overtime">Overtime</TabsTrigger>
            <TabsTrigger value="corrections">Corrections</TabsTrigger>
            <TabsTrigger value="equalization">Equalization</TabsTrigger>
            <TabsTrigger value="payroll">Payroll export</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="worked"><TimeWorkedTab onRecord={() => setManualOpen(true)} /></TabsContent>
        <TabsContent value="attendance">{liveContract ? <ContractPanel name="attendance" /> : <AttendanceTab />}</TabsContent>
        <TabsContent value="mileage">{liveContract ? <ContractPanel name="mileage" /> : <MileageTab />}</TabsContent>
        <TabsContent value="overtime"><OvertimeTab /></TabsContent>
        <TabsContent value="corrections">{liveContract ? <ContractPanel name="corrections" /> : <CorrectionsTab />}</TabsContent>
        <TabsContent value="equalization">{liveContract ? <ContractPanel name="equalization" /> : <EqualizationTab />}</TabsContent>
        <TabsContent value="payroll"><PayrollTab /></TabsContent>
      </Tabs>
      {MANUAL_AVAILABLE ? <ManualEntryDialog open={manualOpen} onOpenChange={setManualOpen} /> : <RecordTimeDialog open={manualOpen} onOpenChange={setManualOpen} />}
      <TimeImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <CorrectionDialog open={corrOpen} onOpenChange={setCorrOpen} />
    </div>
  );
}

/** Hours worked for any period as the backend reports them to payroll, plus what was entered in this session. */
function TimeWorkedTab({ onRecord }: { onRecord: () => void }) {
  const canEvents = usePermission('payroll:export');
  const canWrite = usePermission('time:write') && !MANUAL_AVAILABLE;
  const [from, setFrom] = useState(format(subDays(new Date(), 13), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const valid = !!from && !!to && from <= to;
  const q = usePayrollPreview(from, to, canEvents && valid);
  const submitted = useSubmittedTimes();
  const totals = useMemo(() => {
    const m = new Map<string, { employee: string; days: Set<string>; hours: number; missing: number }>();
    for (const e of q.data ?? []) {
      const key = e.employeeNumber || e.employeeName;
      const t = m.get(key) ?? { employee: [e.employeeName, e.employeeNumber].filter(Boolean).join(' · ') || 'Not provided', days: new Set<string>(), hours: 0, missing: 0 };
      t.days.add(e.date.slice(0, 10));
      if (e.hours == null) t.missing++; else t.hours += e.hours;
      m.set(key, t);
    }
    return [...m.entries()].map(([id, t]) => ({ id, employee: t.employee, days: t.days.size, hours: t.hours, missing: t.missing }));
  }, [q.data]);
  type Total = (typeof totals)[number];
  const totalColumns = useMemo<ColumnDef<Total, unknown>[]>(() => [
    { accessorKey: 'employee', header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'days', header: 'Days', meta: { className: 'text-right tabular' } },
    { accessorKey: 'hours', header: 'Hours', cell: ({ row: { original: r } }) => <span>{fmtNumber(r.hours, { maximumFractionDigits: 2 })}{r.missing > 0 && <span className="text-xs text-muted-foreground"> ({r.missing} without hours)</span>}</span>, meta: { className: 'text-right tabular' } },
  ], []);
  const columns = useMemo<ColumnDef<SubmittedTime, unknown>[]>(() => [
    { id: 'employee', accessorFn: (r) => r.employeeName ?? r.employeeId, header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'onDuty', header: 'On duty', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { accessorKey: 'offDuty', header: 'Off duty', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { id: 'worked', accessorFn: (r) => (Date.parse(r.offDuty) - Date.parse(r.onDuty)) / 60_000, header: 'Worked', cell: ({ getValue }) => fmtMinutes(getValue() as number), meta: { className: 'text-right tabular' } },
    { accessorKey: 'submittedAt', header: 'Submitted', cell: ({ getValue }) => fmtRelative(getValue() as string) },
  ], []);
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Hours worked per employee</h2>
        {canEvents ? (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <Field label="From" required htmlFor="tw-from" error={!from ? 'Start is required' : undefined}><Input id="tw-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="To" required htmlFor="tw-to" error={!to ? 'End is required' : from && to < from ? 'End before start' : undefined}><Input id="tw-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
            </div>
            <DataTable columns={totalColumns} data={valid ? totals : []} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable exportName={`hours-worked-${from}-${to}`} exportPermission="payroll:export" caption="Hours worked per employee" />
          </>
        ) : <p className="text-sm text-muted-foreground">Showing recorded hours needs the payroll export permission.</p>}
      </section>
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Entered in this session</h2>
        {submitted.length ? <DataTable columns={columns} data={submitted} getRowId={(r) => r.id} caption="Time records entered in this session" /> : <EmptyState title="No time entered yet" compact action={canWrite ? <Button size="sm" variant="outline" onClick={onRecord}><Clock /> Record time</Button> : undefined} />}
      </section>
    </div>
  );
}

function AttendanceTab() {
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const q = useAttendance(date || undefined);
  const rows = (q.data ?? []).filter((r) => !status || r.status === status);
  const columns = useMemo<ColumnDef<AttendanceRecord, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee', cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'orderedAt', header: 'Ordered', cell: ({ getValue }) => fmtDateTime(getValue() as string | null) },
    { accessorKey: 'onDutyAt', header: 'On duty', cell: ({ getValue }) => fmtDateTime(getValue() as string | null) },
    { accessorKey: 'offDutyAt', header: 'Off duty', cell: ({ getValue }) => fmtDateTime(getValue() as string | null) },
    { accessorKey: 'workedMinutes', header: 'Worked', cell: ({ getValue }) => fmtMinutes(getValue() as number), meta: { className: 'text-right tabular' } },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'source', header: 'Source', cell: ({ getValue }) => <span className="text-xs">{getValue() as string}</span> },
    { accessorKey: 'approval', header: 'Approval', cell: ({ row: { original: r } }) => <ApproveButtons id={r.id} kind="ATTENDANCE" status={r.approval} /> },
  ], []);
  return (
    <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable exportName="attendance" exportPermission="reports:export" initialSort={[{ id: 'date', desc: true }]} caption="Attendance records"
      toolbar={<><Input type="date" aria-label="Filter by date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-40" /><FilterSelect label="Status" value={status} onChange={setStatus} options={['PRESENT', 'ABSENT', 'LATE', 'LEAVE', 'BOOKED_OFF'].map((s) => ({ value: s, label: s.replace('_', ' ') }))} /></>} />
  );
}

function MileageTab() {
  const q = useMileage();
  const columns = useMemo<ColumnDef<MileageRecord, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'trainNumber', header: 'Train' },
    { accessorKey: 'miles', header: 'Miles', cell: ({ getValue }) => fmtNumber(getValue() as number), meta: { className: 'text-right tabular' } },
    { accessorKey: 'approval', header: 'Approval', cell: ({ row: { original: r } }) => <ApproveButtons id={r.id} kind="MILEAGE" status={r.approval} /> },
  ], []);
  const total = (q.data ?? []).reduce((s, r) => s + r.miles, 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2"><StatPill label="Records" value={q.data?.length ?? '—'} /><StatPill label="Total miles" value={q.data ? fmtNumber(total) : '—'} tone="primary" /><StatPill label="Pending" value={q.data ? q.data.filter((r) => r.approval === 'PENDING').length : '—'} tone="warning" /></div>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable exportName="mileage" exportPermission="reports:export" initialSort={[{ id: 'date', desc: true }]} caption="Mileage records" />
    </div>
  );
}

function OvertimeTab() {
  const q = useOvertime();
  const columns = useMemo<ColumnDef<OvertimeRecord, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'hours', header: 'Hours', cell: ({ getValue }) => fmtNumber(getValue() as number, { maximumFractionDigits: 2 }), meta: { className: 'text-right tabular' } },
    { accessorKey: 'reason', header: 'Reason', cell: ({ getValue }) => <span className="text-xs">{getValue() as string}</span> },
    { accessorKey: 'approval', header: 'Approval', cell: ({ row: { original: r } }) => <ApproveButtons id={r.id} kind="OVERTIME" status={r.approval} /> },
  ], []);
  return <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable exportName="overtime" exportPermission="reports:export" initialSort={[{ id: 'date', desc: true }]} caption="Overtime records" />;
}

function CorrectionsTab() {
  const q = useCorrections();
  const columns = useMemo<ColumnDef<TimeCorrection, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'recordDate', header: 'Record date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'field', header: 'Field', cell: ({ getValue }) => (getValue() as string).replace('_', ' ') },
    { accessorKey: 'previous', header: 'Recorded', cell: ({ getValue }) => <span className="line-through opacity-70">{fmtDateTime(getValue() as string)}</span> },
    { accessorKey: 'requested', header: 'Requested', cell: ({ getValue }) => <span className="font-medium">{fmtDateTime(getValue() as string)}</span> },
    { accessorKey: 'reason', header: 'Reason', cell: ({ getValue }) => <span className="line-clamp-2 max-w-xs text-xs">{getValue() as string}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row: { original: r } }) => <ApproveButtons id={r.id} kind="CORRECTION" status={r.status} /> },
  ], []);
  return <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} searchable caption="Time corrections" empty={<EmptyState title="No correction requests" compact />} />;
}

function EqualizationTab() {
  const q = useEqualization();
  const columns = useMemo<ColumnDef<EqualizationRow, unknown>[]>(() => [
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'boardName', header: 'Board' },
    { accessorKey: 'overtimeHours', header: 'Overtime (h)', cell: ({ getValue }) => fmtNumber(getValue() as number, { maximumFractionDigits: 1 }), meta: { className: 'text-right tabular' } },
    { accessorKey: 'mileage', header: 'Mileage', cell: ({ getValue }) => fmtNumber(getValue() as number), meta: { className: 'text-right tabular' } },
    { accessorKey: 'deviationPct', header: 'Deviation from board avg', cell: ({ getValue }) => { const v = getValue() as number; return <span className={Math.abs(v) >= 20 ? 'font-semibold text-warning' : ''}>{v > 0 ? '+' : ''}{v}%</span>; }, meta: { className: 'text-right tabular' } },
  ], []);
  const top = [...(q.data ?? [])].sort((a, b) => b.overtimeHours - a.overtimeHours).slice(0, 12);
  return (
    <div className="space-y-4">
      <VizCard title="Overtime distribution" description="Top 12 by overtime hours, as computed by the backend equalization service" data={top} x="employeeName" series={[{ key: 'overtimeHours', label: 'Overtime hours' }]} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} sources={['equalization.summary']}>
        <BarViz horizontal data={top} x="employeeName" series={[{ key: 'overtimeHours', label: 'Overtime hours' }]} />
      </VizCard>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} getRowId={(r) => r.employeeId} searchable exportName="equalization" exportPermission="reports:export" initialSort={[{ id: 'deviationPct', desc: true }]} caption="Overtime and mileage equalization" />
    </div>
  );
}

function PayrollTab() {
  const canExport = usePermission('payroll:export');
  const batches = usePayrollBatches();
  const [from, setFrom] = useState(format(subDays(new Date(), 14), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(subDays(new Date(), 1), 'yyyy-MM-dd'));
  const [run, setRun] = useState(false);
  const preview = usePayrollPreview(from, to, run && canExport);
  const by = useAuthStore((s) => s.user?.userId ?? '');
  const log = useTransferStore((s) => s.add);
  const download = async (fmt: 'CSV' | 'XLSX') => {
    const rows = (preview.data ?? []).map(({ row: _row, ...e }) => ({ ...e, miles: e.miles ?? null }));
    const name = `payroll-events-${from}-to-${to}`;
    await exportRows(fmt, rows, (['employeeNumber', 'employeeName', 'date', 'code', 'hours', 'miles'] as const).map((k) => ({ key: k, label: k })), name, 'Payroll events');
    log({ by, kind: 'PAYROLL', direction: 'OUT', file: `${name}.${fmt.toLowerCase()}`, records: rows.length, rejected: 0 });
  };
  const evColumns = useMemo<ColumnDef<PayrollEvent, unknown>[]>(() => [
    { accessorKey: 'employeeNumber', header: 'Employee #', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'code', header: 'Event code', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'hours', header: 'Hours', cell: ({ getValue }) => fmtNumber(getValue() as number | null, { maximumFractionDigits: 2 }), meta: { className: 'text-right tabular' } },
    { accessorKey: 'miles', header: 'Miles', cell: ({ getValue }) => (getValue() == null ? '—' : fmtNumber(getValue() as number)), meta: { className: 'text-right tabular' } },
  ], []);
  const bColumns = useMemo<ColumnDef<PayrollExportBatch, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Batch', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { id: 'period', accessorFn: (b) => b.from, header: 'Period', meta: { exportValue: (b: { from: string; to: string }) => `${b.from} to ${b.to}` }, cell: ({ row: { original: b } }) => `${fmtDate(b.from)} – ${fmtDate(b.to)}` },
    { accessorKey: 'records', header: 'Records', meta: { className: 'text-right tabular' } },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'createdBy', header: 'Created by' },
    { accessorKey: 'createdAt', header: 'Created', cell: ({ getValue }) => fmtRelative(getValue() as string) },
  ], []);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2"><CardTitle>Export preview</CardTitle><MockBadge sources={['payroll.export']} /></div>
          <CardDescription>The time events the backend sends to payroll, for review and file export. No pay amounts are calculated here.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!canExport ? <p className="text-sm text-muted-foreground">You need the payroll export permission to preview exports.</p> : (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="From" required htmlFor="pe-from" error={!from ? 'Start is required' : undefined}><Input id="pe-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setRun(false); }} /></Field>
              <Field label="To" required htmlFor="pe-to" error={!to ? 'End is required' : to < from ? 'End before start' : undefined}><Input id="pe-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); setRun(false); }} /></Field>
              <Button disabled={!from || !to || to < from} loading={preview.isFetching} onClick={() => { setRun(true); if (run) void preview.refetch(); }}><FileSpreadsheet /> Preview events</Button>
            </div>
          )}
          {run && canExport && (
            <>
              {preview.data && <div className="flex flex-wrap gap-2"><StatPill label="Events" value={preview.data.length} /><StatPill label="Hours" value={fmtNumber(preview.data.reduce((s, e) => s + (e.hours ?? 0), 0), { maximumFractionDigits: 1 })} tone="primary" /><StatPill label="Employees" value={new Set(preview.data.map((e) => e.employeeNumber)).size} />
                <div className="ml-auto flex items-center gap-2"><Button variant="outline" size="sm" disabled={!preview.data.length} onClick={() => download('CSV')}><Download /> CSV for payroll</Button><Button variant="outline" size="sm" disabled={!preview.data.length} onClick={() => download('XLSX')}><Download /> Excel</Button></div></div>}
              <DataTable columns={evColumns} data={preview.data} loading={preview.isLoading} error={preview.error} onRetry={() => preview.refetch()} getRowId={(e) => String(e.row)} searchable caption="Payroll export preview" />
            </>
          )}
        </CardContent>
      </Card>
      {BATCHES_AVAILABLE && <><div className="grid gap-3 md:grid-cols-4">
        {(['QUEUED', 'SENT', 'ACKNOWLEDGED', 'FAILED'] as const).map((s) => <KpiCard key={s} label={`Batches ${s.toLowerCase()}`} value={(batches.data ?? []).filter((b) => b.status === s).length} tone={s === 'FAILED' ? 'danger' : s === 'ACKNOWLEDGED' ? 'success' : 'default'} loading={batches.isLoading} error={batches.isError} />)}
      </div>
      <DataTable columns={bColumns} data={batches.data} loading={batches.isLoading} error={batches.error} onRetry={() => batches.refetch()} getRowId={(b) => b.id} caption="Payroll export batches" initialSort={[{ id: 'createdAt', desc: true }]} /></>}
    </div>
  );
}
