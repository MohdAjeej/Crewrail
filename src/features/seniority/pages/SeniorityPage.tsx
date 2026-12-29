import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, Medal, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, ConfirmDialog, DataTable, ErrorState, Field, FilterSelect, MockBadge, PageHeader, TableSkeleton } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { usePermission } from '@/lib/auth/store';
import { CRAFTS } from '@/lib/constants';
import { fmtDate } from '@/lib/format';
import { seniorityPayload } from '@/lib/api/payloads';
import type { SeniorityEntry, TieBreakerRule } from '@/types/domain';
import { useDistricts, useRoster, useSaveTieBreakers, useTieBreakers, useUpdateSeniority } from '../api';

const TB_LABEL: Record<TieBreakerRule['field'], string> = {
  HIRE_TIMESTAMP: 'Hire timestamp',
  BIRTH_DATE: 'Date of birth',
  EMPLOYEE_NUMBER: 'Employee number',
  PRIOR_SERVICE: 'Prior railway service',
  LOTTERY: 'Recorded lottery draw',
};

export function SeniorityPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Seniority" description="Rosters by district, terminal and classification. Ranking is authoritative from the backend." icon={<Medal />} sources={['seniority.roster']} />
      <Tabs defaultValue="roster">
        <TabsList variant="line">
          <TabsTrigger value="roster">Rosters</TabsTrigger>
          <TabsTrigger value="tiebreakers">Tie-breakers</TabsTrigger>
        </TabsList>
        <TabsContent value="roster"><Roster /></TabsContent>
        <TabsContent value="tiebreakers"><TieBreakers /></TabsContent>
      </Tabs>
    </div>
  );
}

function Roster() {
  const [district, setDistrict] = useState('');
  const [terminalId, setTerminalId] = useState('');
  const [craft, setCraft] = useState('Engineer');
  const q = useRoster({ district: district || undefined, terminalId: terminalId || undefined, craft: craft || undefined });
  const districts = useDistricts();
  const terminals = useTerminals();
  const canWrite = usePermission('seniority:write');
  const [editing, setEditing] = useState<SeniorityEntry | null>(null);

  const columns = useMemo<ColumnDef<SeniorityEntry, unknown>[]>(() => {
    const c: ColumnDef<SeniorityEntry, unknown>[] = [
      { accessorKey: 'rank', header: 'Rank', meta: { className: 'w-16 tabular font-semibold' } },
      { id: 'employee', accessorFn: (r) => `${r.name} ${r.number}`, header: 'Employee', cell: ({ row: { original: r } }) => <Link className="hover:underline" to={`/employees/${r.employeeId}`} onClick={(e) => e.stopPropagation()}><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.number}</p></Link> },
      { accessorKey: 'craft', header: 'Classification' },
      { accessorKey: 'seniorityDate', header: 'Seniority date', cell: ({ getValue }) => fmtDate(getValue() as string) },
      { accessorKey: 'terminalName', header: 'Terminal', cell: ({ getValue }) => (getValue() as string) ?? '—' },
      { accessorKey: 'district', header: 'District' },
      { accessorKey: 'tieBreaker', header: 'Tie-breaker applied', cell: ({ getValue }) => (getValue() as string) ?? '—' },
    ];
    if (canWrite) c.push({ id: 'edit', header: () => <span className="sr-only">Edit</span>, enableSorting: false, meta: { className: 'w-10' }, cell: ({ row }) => <Button variant="ghost" size="icon-sm" aria-label={`Edit seniority for ${row.original.name}`} onClick={() => setEditing(row.original)}><Pencil /></Button> });
    return c;
  }, [canWrite]);

  return (
    <>
      <DataTable
        columns={columns}
        data={q.data}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(r) => r.employeeId}
        searchable
        searchPlaceholder="Search roster…"
        exportName={`seniority-roster${craft ? `-${craft.toLowerCase().replace(/\s+/g, '-')}` : ''}`}
        exportTitle={`Seniority roster${craft ? ` — ${craft}` : ''}`}
        exportPermission="reports:export"
        initialSort={[{ id: 'rank', desc: false }]}
        pageSize={25}
        caption="Seniority roster"
        toolbar={
          <>
            <FilterSelect label="District" value={district} onChange={setDistrict} options={(districts.data ?? []).map((d) => ({ value: d.code, label: d.name }))} />
            <FilterSelect label="Terminal" value={terminalId} onChange={setTerminalId} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
            <FilterSelect label="Classification" value={craft} onChange={setCraft} options={CRAFTS.map((c) => ({ value: c, label: c }))} />
          </>
        }
      />
      <EditSeniority entry={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function EditSeniority({ entry, onClose }: { entry: SeniorityEntry | null; onClose: () => void }) {
  const update = useUpdateSeniority();
  const [date, setDate] = useState('');
  const [rank, setRank] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (entry) { setDate(entry.seniorityDate); setRank(String(entry.rank)); setErr(''); } }, [entry]);
  return (
    <ConfirmDialog
      open={!!entry}
      onOpenChange={(o) => !o && onClose()}
      title={`Update seniority — ${entry?.name ?? ''}`}
      description="Saved through PUT /api/employees/:id/seniority. The backend re-ranks the roster and records the change."
      confirmLabel="Save seniority"
      loading={update.isPending}
      onConfirm={async () => {
        const r = Number(rank);
        if (!date) return setErr('Seniority date is required');
        if (!Number.isInteger(r) || r < 1) return setErr('Rank must be a whole number of 1 or more');
        await update.mutateAsync({ params: { id: entry!.employeeId }, body: seniorityPayload({ seniorityDate: date, seniorityRank: r }) });
        onClose();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Seniority date" required htmlFor="s-date"><Input id="s-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Rank" required htmlFor="s-rank" error={err || undefined}><Input id="s-rank" type="number" min={1} value={rank} onChange={(e) => setRank(e.target.value)} /></Field>
      </div>
    </ConfirmDialog>
  );
}

function TieBreakers() {
  const q = useTieBreakers();
  const save = useSaveTieBreakers();
  const canWrite = usePermission('seniority:write');
  const [rules, setRules] = useState<TieBreakerRule[]>([]);
  useEffect(() => { if (q.data) setRules([...q.data].sort((a, b) => a.order - b.order)); }, [q.data]);
  const dirty = JSON.stringify(rules) !== JSON.stringify([...(q.data ?? [])].sort((a, b) => a.order - b.order));
  const unused = (Object.keys(TB_LABEL) as TieBreakerRule['field'][]).filter((f) => !rules.some((r) => r.field === f));
  const move = (i: number, d: -1 | 1) => setRules((rs) => { const n = [...rs]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n.map((r, k) => ({ ...r, order: k + 1 })); });

  if (q.isLoading) return <TableSkeleton rows={4} cols={3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <div className="flex items-center gap-2"><CardTitle>Tie-breaker order</CardTitle><MockBadge sources={['seniority.tieBreakers']} /></div>
        <CardDescription>Applied in order when two employees share a seniority date. The backend applies these when ranking; changes take effect on the next roster calculation.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ol className="space-y-2">
          {rules.map((r, i) => (
            <li key={r.field} className="flex items-center gap-2 rounded-lg border p-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{i + 1}</span>
              <span className="flex-1 text-sm font-medium">{TB_LABEL[r.field]}</span>
              <NativeSelect aria-label={`Direction for ${TB_LABEL[r.field]}`} className="h-8 w-40" value={r.direction} disabled={!canWrite} onChange={(e) => setRules((rs) => rs.map((x) => (x.field === r.field ? { ...x, direction: e.target.value as TieBreakerRule['direction'] } : x)))}>
                <option value="ASC">Earliest / lowest first</option>
                <option value="DESC">Latest / highest first</option>
              </NativeSelect>
              {canWrite && (
                <>
                  <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={i === rules.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${TB_LABEL[r.field]}`} onClick={() => setRules((rs) => rs.filter((x) => x.field !== r.field).map((x, k) => ({ ...x, order: k + 1 })))}><Trash2 /></Button>
                </>
              )}
            </li>
          ))}
        </ol>
        <Can permission="seniority:write">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="flex flex-wrap gap-1.5">
              {unused.map((f) => <Button key={f} variant="outline" size="sm" onClick={() => setRules((rs) => [...rs, { field: f, direction: 'ASC', order: rs.length + 1 }])}><Plus /> {TB_LABEL[f]}</Button>)}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" disabled={!dirty} onClick={() => setRules([...(q.data ?? [])].sort((a, b) => a.order - b.order))}>Reset</Button>
              <Button endpoint="seniority.updateTieBreakers" disabled={!dirty || !rules.length} loading={save.isPending} onClick={() => save.mutate({ body: rules })}>Save order</Button>
            </div>
          </div>
        </Can>
      </CardContent>
    </Card>
  );
}
