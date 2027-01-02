import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, KeyRound, Plus, PlugZap, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Checkbox, Switch } from '@/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable, EmptyState, ErrorState, Field, KpiCard, MockBadge, PageHeader, StatusBadge, TableSkeleton } from '@/components/common';
import { usePermission } from '@/lib/auth/store';
import { fmtDateTime, fmtNumber, fmtRelative } from '@/lib/format';
import type { FieldMapping, Integration, SyncRun } from '@/types/domain';
import { useIntegrations, useMappings, useReconciliation, useSaveConfig, useSaveMappings, useSyncRuns, useTestConnection } from '../api';
import { SyncSchedule } from '../components/SyncSchedule';
import { isSecretKey } from '../secrets';
import { endpointAvailable } from '@/lib/api/client';

export function IntegrationDetailPage() {
  const { key = '' } = useParams();
  const q = useIntegrations();
  const i = q.data?.find((x) => x.key.toLowerCase() === key.toLowerCase());
  const test = useTestConnection();
  const canAdmin = usePermission('integrations:admin');
  if (!endpointAvailable('integrations.list')) return <EmptyState title="Automatic connections are not available yet" description="Exchange HR, time and payroll data as files instead." action={<Button asChild variant="outline"><Link to="/integrations">Open file interfaces</Link></Button>} />;
  if (q.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (q.isError) return <ErrorState page error={q.error} onRetry={() => q.refetch()} />;
  if (!i) return <EmptyState title="Integration not found" action={<Button asChild variant="outline"><Link to="/integrations">Back</Link></Button>} />;
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/integrations"><ArrowLeft /> Integration hub</Link></Button>
      <PageHeader title={i.name} description={i.description} sources={['integrations.list']} meta={<StatusBadge status={i.status} />}
        actions={canAdmin && <Button endpoint="integrations.test" variant="outline" loading={test.isPending} onClick={() => test.mutate({ params: { key: i.key } })}><PlugZap /> Test connection</Button>} />
      {test.data && (
        <Card className={test.data.ok ? 'border-success/40' : 'border-destructive/40'}><CardContent className="flex flex-wrap items-center gap-3 p-3 text-sm">
          <StatusBadge status={test.data.ok ? 'SUCCESS' : 'FAILED'} label={test.data.ok ? 'Reachable' : 'Unreachable'} /><span className="tabular">{test.data.latencyMs} ms</span><span className="text-muted-foreground">{test.data.message}</span><MockBadge sources={['integrations.test']} />
        </CardContent></Card>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Health" value={`${i.healthScore}%`} tone={i.healthScore >= 90 ? 'success' : i.healthScore >= 75 ? 'warning' : 'danger'} />
        <KpiCard label="Processed (24h)" value={fmtNumber(i.processed24h)} />
        <KpiCard label="Rejected (24h)" value={fmtNumber(i.rejected24h)} tone={i.rejected24h ? 'warning' : 'default'} />
        <KpiCard label="Last sync" value={i.lastSyncAt ? fmtRelative(i.lastSyncAt) : 'Never'} footer={i.lastSyncAt ? fmtDateTime(i.lastSyncAt) : undefined} />
      </div>
      <Tabs defaultValue="config">
        <TabsList variant="line"><TabsTrigger value="config">Configuration</TabsTrigger><TabsTrigger value="schedule">Schedule</TabsTrigger><TabsTrigger value="mapping">Field mapping</TabsTrigger><TabsTrigger value="runs">Sync history</TabsTrigger><TabsTrigger value="recon">Reconciliation</TabsTrigger></TabsList>
        <TabsContent value="config"><Config i={i} canEdit={canAdmin} /></TabsContent>
        <TabsContent value="schedule"><SyncSchedule key={JSON.stringify(i.syncSchedule)} i={i} canEdit={canAdmin} /></TabsContent>
        <TabsContent value="mapping"><Mapping integrationKey={i.key} canEdit={canAdmin} /></TabsContent>
        <TabsContent value="runs"><Runs integrationKey={i.key} /></TabsContent>
        <TabsContent value="recon"><Recon integrationKey={i.key} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Config({ i, canEdit }: { i: Integration; canEdit: boolean }) {
  const save = useSaveConfig();
  const visible = useMemo(() => Object.entries(i.config).filter(([k]) => !isSecretKey(k)), [i.config]);
  const hidden = Object.keys(i.config).filter(isSecretKey);
  const [draft, setDraft] = useState<Record<string, string | number | boolean>>({});
  useEffect(() => setDraft(Object.fromEntries(visible)), [visible]);
  const dirty = visible.some(([k, v]) => draft[k] !== v);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader><CardTitle>Settings</CardTitle><CardDescription>Non-sensitive settings only. Endpoints marked "configured server-side" are managed in deployment configuration.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {visible.map(([k, v]) => (
            <Field key={k} label={k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())} htmlFor={`cfg-${k}`}>
              {typeof v === 'boolean'
                ? <Switch id={`cfg-${k}`} disabled={!canEdit} checked={draft[k] === true} onCheckedChange={(c) => setDraft({ ...draft, [k]: c })} />
                : <Input id={`cfg-${k}`} disabled={!canEdit || String(v).includes('server-side')} type={typeof v === 'number' ? 'number' : 'text'} value={String(draft[k] ?? '')} onChange={(e) => setDraft({ ...draft, [k]: typeof v === 'number' ? Number(e.target.value) : e.target.value })} />}
            </Field>
          ))}
          {canEdit && <div className="flex justify-end gap-2"><Button variant="ghost" disabled={!dirty} onClick={() => setDraft(Object.fromEntries(visible))}>Reset</Button><Button endpoint="integrations.updateConfig" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate({ params: { key: i.key }, body: Object.fromEntries(Object.entries(draft).filter(([k]) => !isSecretKey(k))) })}>Save configuration</Button></div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><KeyRound className="h-4 w-4" /> Credentials</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>Client secrets, API keys, certificates and private keys are stored in the backend secret store (e.g. Azure Key Vault) and rotated there.</p>
          <p className="text-muted-foreground">CrewRail never receives, displays or transmits these values.{hidden.length > 0 && ` ${hidden.length} credential field(s) were withheld from this view.`}</p>
        </CardContent>
      </Card>
    </div>
  );
}

const TRANSFORMS: FieldMapping['transform'][] = ['NONE', 'TRIM', 'UPPERCASE', 'DATE_ISO', 'LOOKUP'];
const sampleValue = (m: FieldMapping) => { const raw = ` ${m.source.includes('date') ? '03/15/2019' : m.source.includes('craft') || m.source.includes('class') ? 'loco eng' : 'Sample value'} `; return m.transform === 'TRIM' ? raw.trim() : m.transform === 'UPPERCASE' ? raw.trim().toUpperCase() : m.transform === 'DATE_ISO' ? '2019-03-15' : m.transform === 'LOOKUP' ? '→ lookup table' : raw; };

function Mapping({ integrationKey, canEdit }: { integrationKey: string; canEdit: boolean }) {
  const q = useMappings(integrationKey);
  const save = useSaveMappings();
  const [rows, setRows] = useState<FieldMapping[]>([]);
  useEffect(() => { if (q.data) setRows(q.data.map((m) => ({ ...m }))); }, [q.data]);
  if (q.isLoading) return <TableSkeleton rows={6} cols={4} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const dup = rows.map((r) => r.target).filter((t, i, a) => t && a.indexOf(t) !== i);
  const invalid = rows.some((r) => !r.source.trim() || !r.target.trim()) || dup.length > 0;
  const dirty = JSON.stringify(rows) !== JSON.stringify(q.data);
  const set = (i: number, p: Partial<FieldMapping>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0"><div className="mr-auto"><CardTitle>Field mapping</CardTitle><CardDescription>Source field → CrewRail field, with the transform applied by the integration service. Preview shows an illustrative sample.</CardDescription></div><MockBadge sources={['integrations.mappings']} /></CardHeader>
      <CardContent className="space-y-2 overflow-x-auto">
        <div className="grid min-w-[760px] grid-cols-[1fr_1fr_140px_80px_1fr_40px] gap-2 px-1 text-xs font-medium text-muted-foreground"><span>Source field</span><span>CrewRail field</span><span>Transform</span><span>Required</span><span>Preview</span><span /></div>
        {rows.map((m, i) => (
          <div key={i} className="grid min-w-[760px] grid-cols-[1fr_1fr_140px_80px_1fr_40px] items-center gap-2">
            <Input aria-label="Source field" disabled={!canEdit} className="h-8 font-mono text-xs" value={m.source} onChange={(e) => set(i, { source: e.target.value })} />
            <Input aria-label="CrewRail field" disabled={!canEdit} className={`h-8 font-mono text-xs ${dup.includes(m.target) ? 'border-destructive' : ''}`} value={m.target} onChange={(e) => set(i, { target: e.target.value })} />
            <NativeSelect aria-label="Transform" disabled={!canEdit} className="h-8 text-xs" value={m.transform} onChange={(e) => set(i, { transform: e.target.value as FieldMapping['transform'] })}>{TRANSFORMS.map((t) => <option key={t}>{t}</option>)}</NativeSelect>
            <div className="flex justify-center"><Checkbox aria-label="Required" disabled={!canEdit} checked={m.required} onCheckedChange={(v) => set(i, { required: v === true })} /></div>
            <code className="truncate rounded bg-muted px-2 py-1 text-xs">{sampleValue(m)}</code>
            {canEdit ? <Button size="icon-sm" variant="ghost" aria-label="Remove mapping" onClick={() => setRows((r) => r.filter((_, k) => k !== i))}><Trash2 /></Button> : <span />}
          </div>
        ))}
        {dup.length > 0 && <p className="text-xs text-destructive">Each CrewRail field can be mapped once: {[...new Set(dup)].join(', ')}</p>}
        {canEdit && (
          <div className="flex items-center justify-between pt-2">
            <Button variant="outline" size="sm" onClick={() => setRows((r) => [...r, { source: '', target: '', transform: 'NONE', required: false }])}><Plus /> Add mapping</Button>
            <div className="flex gap-2"><Button variant="ghost" disabled={!dirty} onClick={() => setRows(q.data!.map((m) => ({ ...m })))}>Reset</Button><Button endpoint="integrations.updateMappings" disabled={!dirty || invalid} loading={save.isPending} onClick={() => save.mutate({ params: { key: integrationKey }, body: rows })}>Save mappings</Button></div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Runs({ integrationKey }: { integrationKey: string }) {
  const q = useSyncRuns(integrationKey);
  const columns = useMemo<ColumnDef<SyncRun, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Run', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'startedAt', header: 'Started', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { accessorKey: 'finishedAt', header: 'Duration', cell: ({ row: { original: r } }) => (r.finishedAt ? `${Math.max(1, Math.round((new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime()) / 1000))} s` : 'running') },
    { accessorKey: 'processed', header: 'Processed', meta: { className: 'text-right tabular' } },
    { accessorKey: 'rejected', header: 'Rejected', meta: { className: 'text-right tabular' } },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
  ], []);
  return <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} caption="Sync history" initialSort={[{ id: 'startedAt', desc: true }]} empty={<EmptyState title="No sync runs" compact />} />;
}

function Recon({ integrationKey }: { integrationKey: string }) {
  const q = useReconciliation(integrationKey);
  if (q.isLoading) return <TableSkeleton rows={4} cols={4} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Source records" value={fmtNumber(r.source)} />
        <KpiCard label="CrewRail records" value={fmtNumber(r.crewrail)} />
        <KpiCard label="Matched" value={fmtNumber(r.matched)} tone="success" />
        <KpiCard label="Exceptions" value={r.missingInCrewRail.length + r.missingInSource.length + r.mismatched.length} tone="warning" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader className="pb-2"><CardTitle className="text-base">Missing records</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
          <p className="text-xs font-medium text-muted-foreground">In source, not in CrewRail</p>{r.missingInCrewRail.length ? r.missingInCrewRail.map((x) => <Badge key={x} tone="warning" className="mr-1">{x}</Badge>) : <p className="text-muted-foreground">None</p>}
          <p className="pt-2 text-xs font-medium text-muted-foreground">In CrewRail, not in source</p>{r.missingInSource.length ? r.missingInSource.map((x) => <Badge key={x} tone="warning" className="mr-1">{x}</Badge>) : <p className="text-muted-foreground">None</p>}
        </CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-base">Field mismatches</CardTitle></CardHeader><CardContent>
          {!r.mismatched.length ? <p className="text-sm text-muted-foreground">None</p> : (
            <table className="w-full text-sm"><caption className="sr-only">Field mismatches</caption><thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Record</th><th>Field</th><th>Source</th><th>CrewRail</th></tr></thead>
              <tbody>{r.mismatched.map((m) => <tr key={m.id + m.field} className="border-t"><td className="py-1.5 font-mono text-xs">{m.id}</td><td>{m.field}</td><td className="text-xs">{m.source}</td><td className="text-xs">{m.crewrail}</td></tr>)}</tbody></table>
          )}
        </CardContent></Card>
      </div>
      <p className="text-xs text-muted-foreground">Corrections are made in the system of record; the next sync applies them.</p>
    </div>
  );
}
