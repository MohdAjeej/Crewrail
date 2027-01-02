import { useState } from 'react';
import { CheckCircle2, Download, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FileUpload, StatPill } from '@/components/common';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { downloadBlob, parseCsv, toCsv } from '@/lib/utils';
import { withIdempotencyKey } from '@/lib/api/idempotency';
import { importPayload } from '@/lib/api/payloads';
import { useAuthStore } from '@/lib/auth/store';
import { useTransferStore } from '@/stores/transfers';
import { importRowSchema, type ImportRow } from '../schema';
import { normalizeImportResult, useBulkImport, type ImportResult } from '../api';

interface Parsed { row: number; data?: ImportRow; raw: Record<string, string>; errors: string[] }
const TEMPLATE_COLUMNS = ['externalId', 'name', 'status'] as const;

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [rows, setRows] = useState<Parsed[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const imp = useBulkImport();
  const by = useAuthStore((s) => s.user?.userId ?? '');
  const log = useTransferStore((s) => s.add);

  const onFile = async (f: File | null) => {
    setResult(null);
    if (!f) return setRows(null);
    setFileName(f.name);
    const recs = parseCsv(await f.text());
    setRows(
      recs.map((raw, i) => {
        const r = importRowSchema.safeParse(raw);
        return r.success ? { row: i + 2, data: r.data, raw, errors: [] } : { row: i + 2, raw, errors: r.error.issues.map((x) => x.message) };
      }),
    );
  };
  const valid = rows?.filter((r) => r.data) ?? [];
  const invalid = rows?.filter((r) => !r.data) ?? [];

  const submit = async () => {
    const body = importPayload(valid.map((r) => r.data!));
    const res = await withIdempotencyKey('integration.bulkEmployees', body, (idempotencyKey) => imp.mutateAsync({ body, idempotencyKey }));
    setRows(null);
    const done = normalizeImportResult(res);
    setResult(done);
    log({ by, kind: 'HR', direction: 'IN', file: fileName, records: done.processed, rejected: done.rejected == null ? (invalid.length || null) : done.rejected + invalid.length });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setRows(null); setResult(null); } onOpenChange(o); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import employees</DialogTitle>
          <DialogDescription>Upload a CSV with an ID, name and status for each employee. Other columns are ignored. Rows are validated here for format only; the backend performs the authoritative validation.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Columns: {TEMPLATE_COLUMNS.join(', ')}</p>
            <Button variant="ghost" size="sm" onClick={() => downloadBlob(toCsv([{ externalId: 'E9001', name: 'Sample Name', status: 'ACTIVE' }], TEMPLATE_COLUMNS.map((k) => ({ key: k, label: k }))), 'employee-import-template.csv', 'text/csv')}>
              <Download /> Template
            </Button>
          </div>
          <FileUpload accept=".csv,text/csv" maxSizeMb={5} onFile={onFile} label="Drop a CSV here or browse" hint="UTF-8 CSV, max 5 MB" />
          {result && (
            <div role="status" className="space-y-2 rounded-lg border p-3 text-sm">
              <p className="font-medium">The backend accepted the import request.</p>
              <div className="flex flex-wrap gap-2">
                <StatPill label="Processed" value={result.processed ?? 'Not reported'} />
                <StatPill label="Rejected" value={result.rejected ?? 'Not reported'} tone={result.rejected ? 'danger' : 'default'} />
              </div>
              {result.errors.length > 0 && <ul className="max-h-48 list-inside list-disc overflow-auto text-xs text-destructive">{result.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
            </div>
          )}
          {rows && (
            <>
              <div className="flex flex-wrap gap-2">
                <StatPill label="File" value={fileName} />
                <StatPill label="Rows" value={rows.length} />
                <StatPill label="Ready" value={valid.length} tone="success" />
                <StatPill label="With errors" value={invalid.length} tone={invalid.length ? 'danger' : 'default'} />
              </div>
              <div className="max-h-72 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow><TableHead className="w-14">Row</TableHead><TableHead>Employee</TableHead><TableHead>Status</TableHead><TableHead>Result</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, 200).map((r) => (
                      <TableRow key={r.row}>
                        <TableCell className="tabular">{r.row}</TableCell>
                        <TableCell>{r.raw.name || '—'} <span className="text-muted-foreground">{r.raw.externalId ?? r.raw.number}</span></TableCell>
                        <TableCell>{r.raw.status}</TableCell>
                        <TableCell>
                          {r.errors.length ? (
                            <span className="flex items-start gap-1 text-xs text-destructive"><XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{r.errors.join('; ')}</span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" />Ready</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setRows(null); setResult(null); onOpenChange(false); }}>{result ? 'Close' : 'Cancel'}</Button>
          <Button onClick={submit} disabled={!valid.length} loading={imp.isPending}>Import {valid.length || ''} rows</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
