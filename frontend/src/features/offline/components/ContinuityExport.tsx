import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/misc';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useOnline } from '@/hooks';
import { hasPermission, useAuthStore, usePermission } from '@/lib/auth/store';
import { fmtDateTime } from '@/lib/format';
import { downloadBlob, toCsv } from '@/lib/utils';
import { DATA_SETS, loadSets, workbook, type Loaded } from '../continuity';

/** Takes the operational data out of CrewRail in open formats, or onto paper, for use during an outage. */
export function ContinuityExport() {
  const user = useAuthStore((s) => s.user);
  const online = useOnline();
  const canDownload = usePermission('reports:export');
  const allowed = DATA_SETS.filter((d) => d.permissions.every((p) => hasPermission(user, p)));
  const [off, setOff] = useState<string[]>([]);
  const [result, setResult] = useState<{ at: string; sets: Loaded[] } | null>(null);
  const chosen = allowed.filter((d) => !off.includes(d.key));
  const run = useMutation({
    mutationFn: async (format: 'XLSX' | 'CSV' | 'SHOW') => {
      const at = new Date().toISOString();
      const sets = await loadSets(chosen);
      const good = sets.filter((s) => !s.error);
      if (!good.length) throw new Error(sets[0]?.error ?? 'Nothing could be loaded');
      const stamp = at.slice(0, 16).replace(/[:T]/g, '-');
      if (format === 'XLSX') downloadBlob(await workbook(sets, at), `crewrail-continuity-${stamp}.xlsx`);
      if (format === 'CSV') for (const s of good) downloadBlob(toCsv(s.rows, s.set.columns), `crewrail-${s.set.key}-${stamp}.csv`);
      setResult({ at, sets });
      return { format, failed: sets.filter((s) => s.error).length };
    },
    onSuccess: ({ format, failed }) => {
      if (failed) toast.warning(`${failed} of the chosen sets could not be loaded`, { description: 'They are named below and are not in the export.' });
      else if (format !== 'SHOW') toast.success('Export downloaded');
    },
  });
  const busy = (f: string) => run.isPending && run.variables === f;
  return (
    <div className="space-y-4">
      <Card className="no-print">
        <CardHeader><CardTitle>Data exports</CardTitle><CardDescription>Current data as Excel or CSV files, or as lists to print. Contact details are never included.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">Include</legend>
            {allowed.map((d) => <label key={d.key} className="flex items-center gap-2 text-sm"><Checkbox checked={!off.includes(d.key)} onCheckedChange={(v) => setOff(v === true ? off.filter((k) => k !== d.key) : [...off, d.key])} />{d.label}</label>)}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {canDownload && <>
              <Button disabled={!online || !chosen.length || run.isPending} loading={busy('XLSX')} onClick={() => run.mutate('XLSX')}><Download /> Excel workbook</Button>
              <Button variant="outline" disabled={!online || !chosen.length || run.isPending} loading={busy('CSV')} onClick={() => run.mutate('CSV')}><Download /> CSV files</Button>
            </>}
            <Button variant="outline" disabled={!online || !chosen.length || run.isPending} loading={busy('SHOW')} onClick={() => run.mutate('SHOW')}>Show lists to print</Button>
            {result && <Button variant="ghost" onClick={() => window.print()}><Printer /> Print lists</Button>}
          </div>
          {!canDownload && <p className="text-xs text-muted-foreground">Downloading files needs the export permission. You can show and print the lists.</p>}
          {!online && <p className="text-xs text-muted-foreground">You are offline. Exports need a connection; use the last one you made.</p>}
        </CardContent>
      </Card>
      {result && result.sets.map(({ set, rows, error }) => (
        <Card key={set.key} className="break-inside-avoid">
          <CardHeader className="pb-2"><CardTitle className="text-base">{set.label}</CardTitle><CardDescription>{error ? 'Not included' : `${rows.length} rows`} · {fmtDateTime(result.at)}</CardDescription></CardHeader>
          <CardContent>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : !rows.length ? <p className="text-sm text-muted-foreground">None.</p> : (
              <div className="max-h-96 overflow-auto print:max-h-none" tabIndex={0} role="region" aria-label={set.label}>
                <Table>
                  <TableHeader><TableRow>{set.columns.map((x) => <TableHead key={x.key}>{x.label}</TableHead>)}</TableRow></TableHeader>
                  <TableBody>{rows.map((r, i) => <TableRow key={i}>{set.columns.map((x) => <TableCell key={x.key} className="text-xs">{r[x.key] ?? '—'}</TableCell>)}</TableRow>)}</TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
