import { useState } from 'react';
import { differenceInMinutes, parseISO } from 'date-fns';
import { Download } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ErrorState, FileUpload, StatPill } from '@/components/common';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEmployees } from '@/features/employees/api';
import { ApiError, type ApiErrorKind } from '@/lib/api/errors';
import { TZ, fmtDateTime, fmtMinutes } from '@/lib/format';
import { cn, downloadBlob, parseCsv, toCsv } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth/store';
import { useTransferStore } from '@/stores/transfers';
import { usePostTimeRecords } from '../api';
import { TIME_COLUMNS, checkTimeRows, type TimeRow } from '../timeImport';

type Outcome = { state: 'saved' } | { state: 'failed' | 'unknown'; message: string };
/** The backend answered and refused, so sending the row again cannot create a duplicate. */
const REFUSED: ApiErrorKind[] = ['validation', 'unauthorized', 'forbidden', 'not_found', 'rate_limited', 'not_implemented', 'insecure', 'conflict'];

/** Imports on/off-duty times from another time system, one documented time-record request per row. */
export function TimeImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const by = useAuthStore((s) => s.user?.userId ?? '');
  const log = useTransferStore((s) => s.add);
  const employees = useEmployees();
  const post = usePostTimeRecords();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<TimeRow[] | null>(null);
  const [results, setResults] = useState<Record<number, Outcome>>({});
  const [busy, setBusy] = useState(false);

  const onFile = async (f: File | null) => {
    setResults({});
    if (!f) return setRows(null);
    setFileName(f.name);
    setRows(checkTimeRows(parseCsv(await f.text()), employees.data ?? []));
  };
  const valid = (rows ?? []).filter((r) => !r.errors.length);
  const todo = valid.filter((r) => !results[r.row] || results[r.row].state === 'failed');
  const count = (s: Outcome['state']) => Object.values(results).filter((r) => r.state === s).length;
  const problems = (rows ?? []).filter((r) => r.errors.length || (results[r.row] && results[r.row].state !== 'saved'));

  const send = async () => {
    setBusy(true);
    const next = { ...results };
    try {
      for (const r of todo) {
        try {
          await post({ employeeId: r.employeeId!, onDuty: r.onDuty!, offDuty: r.offDuty! }, r.employeeName);
          next[r.row] = { state: 'saved' };
        } catch (e) {
          const refused = e instanceof ApiError && REFUSED.includes(e.kind);
          next[r.row] = refused || !navigator.onLine ? { state: 'failed', message: e instanceof Error ? e.message : 'Not saved' } : { state: 'unknown', message: 'No clear answer. Check the employee’s duty status before you enter it again.' };
          setResults({ ...next });
          if (e instanceof ApiError && ['unauthorized', 'forbidden', 'insecure', 'network'].includes(e.kind)) break;
          continue;
        }
        setResults({ ...next });
      }
    } finally {
      setBusy(false);
      const values = Object.values(next);
      // Rows saved by this attempt only; earlier attempts have their own entry.
      const before = Object.values(results).filter((v) => v.state === 'saved').length;
      log({ by, kind: 'TIME', direction: 'IN', file: fileName, records: values.filter((v) => v.state === 'saved').length - before, rejected: values.filter((v) => v.state !== 'saved').length + (rows ?? []).filter((r) => r.errors.length).length });
    }
  };
  const close = () => { if (busy) return; setRows(null); setResults({}); onOpenChange(false); };
  const saveProblems = () => downloadBlob(toCsv(problems.map((r) => ({ row: r.row, employee: r.employee, onDuty: r.onDuty ?? '', offDuty: r.offDuty ?? '', problem: [...r.errors, ...(results[r.row] && 'message' in results[r.row] ? [(results[r.row] as { message: string }).message] : [])].join('; ') }))), 'time-import-problems.csv');

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import time records</DialogTitle>
          <DialogDescription>Upload on-duty and off-duty times as CSV. Each row is sent to the backend, which recalculates duty and rest.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Columns: {TIME_COLUMNS.join(', ')}. Employee is an ID or employee number; times are YYYY-MM-DD HH:MM in {TZ}.</p>
            <Button variant="ghost" size="sm" onClick={() => downloadBlob(toCsv([{ employee: 'E1001', onDuty: '2027-01-04 07:00', offDuty: '2027-01-04 15:30' }], TIME_COLUMNS.map((k) => ({ key: k, label: k }))), 'time-import-template.csv')}><Download /> Template</Button>
          </div>
          {employees.isError ? <ErrorState error={employees.error} compact onRetry={() => employees.refetch()} /> : (
            <FileUpload accept=".csv,text/csv" maxSizeMb={5} onFile={onFile} label="Drop a CSV here or browse" hint="UTF-8 CSV, max 5 MB" disabled={busy || !employees.data} />
          )}
          {rows && !rows.length && <p role="alert" className="text-sm text-destructive">The file has no rows below the header.</p>}
          {rows && rows.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2" role="status">
                <StatPill label="Rows" value={rows.length} />
                <StatPill label="Ready to send" value={todo.length} tone="primary" />
                <StatPill label="Saved" value={count('saved')} tone={count('saved') ? 'success' : 'default'} />
                <StatPill label="With problems" value={problems.length} tone={problems.length ? 'danger' : 'default'} />
              </div>
              <div className="max-h-72 overflow-auto rounded-lg border" tabIndex={0} role="region" aria-label="Rows in the file">
                <Table>
                  <TableHeader><TableRow><TableHead className="w-14">Row</TableHead><TableHead>Employee</TableHead><TableHead>On duty</TableHead><TableHead>Off duty</TableHead><TableHead>Worked</TableHead><TableHead>Result</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {rows.slice(0, 500).map((r) => {
                      const res = results[r.row];
                      const text = r.errors.length ? r.errors.join('; ') : !res ? 'Ready' : res.state === 'saved' ? 'Saved' : res.message;
                      return (
                        <TableRow key={r.row}>
                          <TableCell className="tabular">{r.row}</TableCell>
                          <TableCell>{r.employeeName ?? r.employee}</TableCell>
                          <TableCell className="text-xs">{fmtDateTime(r.onDuty)}</TableCell>
                          <TableCell className="text-xs">{fmtDateTime(r.offDuty)}</TableCell>
                          <TableCell className="tabular">{r.onDuty && r.offDuty && r.offDuty > r.onDuty ? fmtMinutes(differenceInMinutes(parseISO(r.offDuty), parseISO(r.onDuty))) : '—'}</TableCell>
                          <TableCell className={cn('text-xs', r.errors.length || (res && res.state !== 'saved') ? 'text-destructive' : res ? 'text-success' : 'text-muted-foreground')}>{text}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          {problems.length > 0 && <Button variant="ghost" className="mr-auto" onClick={saveProblems}><Download /> Rows with problems</Button>}
          <Button variant="outline" onClick={close} disabled={busy}>{count('saved') ? 'Close' : 'Cancel'}</Button>
          <Button onClick={send} disabled={!todo.length} loading={busy}>{count('failed') ? `Try ${todo.length} again` : `Send ${todo.length || ''} rows`}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
