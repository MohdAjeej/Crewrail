import { useState } from 'react';
import { CheckCircle2, Download, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FileUpload, StatPill } from '@/components/common';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { downloadBlob, parseCsv, toCsv, uuid } from '@/lib/utils';
import { importRowSchema, type ImportRow } from '../schema';
import { useBulkImport } from '../api';

interface Parsed { row: number; data?: ImportRow; raw: Record<string, string>; errors: string[] }
const TEMPLATE_COLUMNS = ['number', 'name', 'craft', 'seniorityDate', 'seniorityRank', 'status', 'email', 'homeTerminalId'] as const;

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [rows, setRows] = useState<Parsed[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [key] = useState(() => uuid());
  const imp = useBulkImport();

  const onFile = async (f: File | null) => {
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
    // Payload follows the Postman contract: { externalId, name, status } plus available fields.
    const payload = valid.map((r) => ({ externalId: r.data!.number, ...r.data! , status: r.data!.status || 'ACTIVE' }));
    const res = await imp.mutateAsync({ body: payload, idempotencyKey: key });
    setRows(null);
    onOpenChange(false);
    return res;
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setRows(null); onOpenChange(o); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import employees</DialogTitle>
          <DialogDescription>Upload a CSV in the HR feed format. Rows are validated here for format only; the backend performs the authoritative validation.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Columns: {TEMPLATE_COLUMNS.join(', ')}</p>
            <Button variant="ghost" size="sm" onClick={() => downloadBlob(toCsv([{ number: 'E9001', name: 'Sample Name', craft: 'Conductor', seniorityDate: '2020-05-01', seniorityRank: 150, status: 'ACTIVE', email: '', homeTerminalId: 'TRM-NB' }], TEMPLATE_COLUMNS.map((k) => ({ key: k, label: k }))), 'employee-import-template.csv', 'text/csv')}>
              <Download /> Template
            </Button>
          </div>
          <FileUpload accept=".csv,text/csv" maxSizeMb={5} onFile={onFile} label="Drop a CSV here or browse" hint="UTF-8 CSV, max 5 MB" />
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
                    <TableRow><TableHead className="w-14">Row</TableHead><TableHead>Employee</TableHead><TableHead>Craft</TableHead><TableHead>Result</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, 200).map((r) => (
                      <TableRow key={r.row}>
                        <TableCell className="tabular">{r.row}</TableCell>
                        <TableCell>{r.raw.name || '—'} <span className="text-muted-foreground">{r.raw.number}</span></TableCell>
                        <TableCell>{r.raw.craft}</TableCell>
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={!valid.length} loading={imp.isPending}>Import {valid.length || ''} rows</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
