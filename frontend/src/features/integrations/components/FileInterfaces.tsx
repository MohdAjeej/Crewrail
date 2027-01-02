import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Clock, Download, FileUp, Users, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataTable, EmptyState } from '@/components/common';
import { ImportDialog } from '@/features/employees/components/ImportDialog';
import { TimeImportDialog } from '@/features/attendance/components/TimeImportDialog';
import { usePermission } from '@/lib/auth/store';
import { TZ, fmtDateTime } from '@/lib/format';
import { useAuthStore } from '@/lib/auth/store';
import { useTransferStore, type Transfer } from '@/stores/transfers';

const KIND = { HR: 'HR employees', TIME: 'Time records', PAYROLL: 'Payroll events' };
interface FieldDef { name: string; meaning: string; required?: boolean }
const HR: FieldDef[] = [
  { name: 'externalId', meaning: 'Employee ID in the HR system', required: true },
  { name: 'name', meaning: 'Full name', required: true },
  { name: 'status', meaning: 'Employment status, e.g. ACTIVE', required: true },
];
const TIME: FieldDef[] = [
  { name: 'employee', meaning: 'Employee ID or number', required: true },
  { name: 'onDuty', meaning: `Start of duty, YYYY-MM-DD HH:MM (${TZ}) or ISO 8601 with offset`, required: true },
  { name: 'offDuty', meaning: 'End of duty, same format', required: true },
];
const PAYROLL: FieldDef[] = [
  { name: 'employeeNumber', meaning: 'Employee number' }, { name: 'employeeName', meaning: 'Employee name' },
  { name: 'date', meaning: 'Work date' }, { name: 'code', meaning: 'Payroll event code' },
  { name: 'hours', meaning: 'Hours for the event' }, { name: 'miles', meaning: 'Miles, when the event has them' },
];

function Interface({ icon, title, direction, description, fields, action }: { icon: ReactNode; title: string; direction: string; description: string; fields: FieldDef[]; action: ReactNode }) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-center gap-2 [&>svg]:h-4 [&>svg]:w-4">{icon}<CardTitle>{title}</CardTitle></div>
        <CardDescription>{direction}. {description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <Table>
          <TableHeader><TableRow><TableHead>Column</TableHead><TableHead>Meaning</TableHead></TableRow></TableHeader>
          <TableBody>{fields.map((f) => <TableRow key={f.name}><TableCell className="font-mono text-xs">{f.name}{f.required && <span className="text-destructive"> *<span className="sr-only">required</span></span>}</TableCell><TableCell className="text-xs">{f.meaning}</TableCell></TableRow>)}</TableBody>
        </Table>
        <div className="mt-auto">{action}</div>
      </CardContent>
    </Card>
  );
}
const NoRight = ({ what }: { what: string }) => <p className="text-xs text-muted-foreground">Your role cannot {what}.</p>;

/** File exchange with HR, time and payroll systems over the import and export calls the backend provides. */
export function FileInterfaces() {
  const [hr, setHr] = useState(false);
  const [time, setTime] = useState(false);
  const canHr = usePermission('employees:import');
  const canTime = usePermission('time:write');
  const canExport = usePermission('payroll:export');
  const canAttendance = usePermission('attendance:read');
  const canPayroll = canExport && canAttendance;
  const me = useAuthStore((s) => s.user?.userId);
  const items = useTransferStore((s) => s.items);
  const own = useMemo(() => items.filter((i) => i.by === me), [items, me]);
  const columns = useMemo<ColumnDef<Transfer, unknown>[]>(() => [
    { accessorKey: 'at', header: 'When', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { id: 'kind', accessorFn: (t) => KIND[t.kind], header: 'Interface' },
    { id: 'direction', accessorFn: (t) => (t.direction === 'IN' ? 'Into CrewRail' : 'Out of CrewRail'), header: 'Direction' },
    { accessorKey: 'file', header: 'File', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { id: 'records', accessorFn: (t) => t.records ?? -1, header: 'Records', cell: ({ row: { original: t } }) => t.records ?? 'Not reported', meta: { className: 'tabular' } },
    { id: 'rejected', accessorFn: (t) => t.rejected ?? -1, header: 'Rejected', cell: ({ row: { original: t } }) => <span className={t.rejected ? 'font-semibold text-destructive' : ''}>{t.rejected ?? 'Not reported'}</span>, meta: { className: 'tabular' } },
  ], []);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 xl:grid-cols-3">
        <Interface icon={<Users />} title="HR employees" direction="CSV into CrewRail" description="Creates or updates employees from the HR system." fields={HR} action={canHr ? <Button onClick={() => setHr(true)}><FileUp /> Import employees</Button> : <NoRight what="import employees" />} />
        <Interface icon={<Clock />} title="Time records" direction="CSV into CrewRail" description="Adds on-duty and off-duty times from a time system." fields={TIME} action={canTime ? <Button onClick={() => setTime(true)}><FileUp /> Import time</Button> : <NoRight what="record time" />} />
        <Interface icon={<Wallet />} title="Payroll events" direction="CSV or Excel out of CrewRail" description="Time events for a period, checked on screen before the download." fields={PAYROLL} action={canPayroll ? <Button asChild><Link to="/attendance?tab=payroll"><Download /> Prepare export</Link></Button> : <NoRight what="export payroll events" />} />
      </div>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Files exchanged from this browser</h2>
        <DataTable columns={columns} data={own} getRowId={(t) => t.id} searchable caption="Files exchanged from this browser" initialSort={[{ id: 'at', desc: true }]} empty={<EmptyState title="No files exchanged yet" compact />} />
      </section>
      <ImportDialog open={hr} onOpenChange={setHr} />
      <TimeImportDialog open={time} onOpenChange={setTime} />
    </div>
  );
}
