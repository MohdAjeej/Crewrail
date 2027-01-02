import { useApiList } from '@/lib/api/hooks';
import { env } from '@/lib/env';
import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, Palmtree, Plus, Send, Trash2, Undo2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Can, ConfirmDialog, DataTable, EmptyState, ErrorState, Field, FormGrid, MockBadge, PageHeader, StatusBadge, TableSkeleton } from '@/components/common';
import { useTerminalName, useTerminals } from '@/features/master-data/api';
import { usePermission } from '@/lib/auth/store';
import { CRAFTS } from '@/lib/constants';
import { fmtDate, fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { VacationAllocation, VacationRun } from '@/types/domain';
import { endpointAvailable } from '@/lib/api/client';
import { vacationRunPayload } from '@/lib/api/payloads';
import { CRITERIA, criteriaOrder, moveCriterion } from '../allocation';
import { RUN_LIST_AVAILABLE, normalizeRun, useManualAllocate, useSessionRuns, usePreviewRun, usePublishRun, useReverseRun, useSaveVacationSettings, useVacationPreferences, useVacationRuns, useVacationSettings, type VacationSettings } from '../api';

export function VacationAdminPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Vacation administration" description="Entitlements, periods, preferences and seniority-based allocation runs. Allocation is computed by the backend." icon={<Palmtree />} sources={[RUN_LIST_AVAILABLE ? 'vacation.runs' : 'vacation.previewRun']} />
      <Tabs defaultValue="runs">
        <TabsList variant="line">
          <TabsTrigger value="runs">Allocation runs</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="settings">Entitlements & periods</TabsTrigger>
        </TabsList>
        <TabsContent value="runs"><Runs /></TabsContent>
        <TabsContent value="preferences"><Preferences /></TabsContent>
        <TabsContent value="settings"><Settings /></TabsContent>
      </Tabs>
    </div>
  );
}

function Runs() {
  const q = useVacationRuns();
  const termName = useTerminalName();
  const [selected, setSelected] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const session = useSessionRuns();
  const [typedId, setTypedId] = useState('');
  const [opened, setOpened] = useState<string[]>([]);
  // Without a list API: runs created in this session, plus runs opened by ID (details unknown).
  const runs = RUN_LIST_AVAILABLE ? q.data ?? [] : [...session, ...opened.filter((id) => !session.some((r) => r.id === id)).map((id) => normalizeRun({ id }))];
  const active = runs.find((r) => r.id === selected) ?? runs[0];
  const allocations = useApiList<VacationAllocation>(['vacation', 'runs', active?.id, 'allocations'], 'vacation.allocations', { enabled: env.apiMode === 'live' && !!active?.id, params: { id: active?.id ?? '' } });
  const run = active && allocations.data ? normalizeRun({ ...active, allocations: allocations.data }) : active;
  if (q.isLoading) return <TableSkeleton rows={6} cols={4} />;
  if (q.isError && RUN_LIST_AVAILABLE) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Runs</CardTitle><Can permission="vacation:admin"><Button size="sm" onClick={() => setCreateOpen(true)}><Wand2 /> Preview</Button></Can></CardHeader>
        <CardContent className="space-y-1.5">
          {!RUN_LIST_AVAILABLE && (
            <form className="space-y-2 pb-2" onSubmit={(e) => { e.preventDefault(); const id = typedId.trim(); setOpened((o) => [...new Set([...o, id])]); setSelected(id); setTypedId(''); }}>
              <p className="text-xs text-muted-foreground">The backend cannot list runs yet. Runs created in this session appear here; open others by ID.</p>
              <div className="flex gap-2"><Input aria-label="Vacation run ID" placeholder="Enter the run ID" value={typedId} onChange={(e) => setTypedId(e.target.value)} autoComplete="off" /><Button type="submit" variant="outline" disabled={!typedId.trim()}>Open</Button></div>
            </form>
          )}
          {!runs.length ? <EmptyState title={RUN_LIST_AVAILABLE ? 'No runs yet' : 'No run open'} compact /> : runs.map((r) => (
            <button key={r.id} type="button" onClick={() => setSelected(r.id)} className={cn('w-full rounded-lg border p-2.5 text-left hover:bg-muted/60', run?.id === r.id && 'border-primary bg-primary/5 ring-1 ring-primary')}>
              <div className="flex items-center justify-between"><span className="font-mono text-xs font-semibold">{r.id}</span><StatusBadge status={r.status} /></div>
              <p className="text-sm font-medium">{[r.year, r.craft].filter(Boolean).join(' · ') || 'Details not provided'}</p>
              <p className="text-xs text-muted-foreground">{termName(r.terminalId)} · {fmtRelative(r.createdAt)}</p>
            </button>
          ))}
        </CardContent>
      </Card>
      {allocations.isLoading ? <TableSkeleton /> : allocations.isError ? <ErrorState error={allocations.error} onRetry={() => allocations.refetch()} /> : run ? <RunDetail run={run} /> : <EmptyState title="Select a run" />}
      <CreateRunDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={setSelected} />
    </div>
  );
}

function RunDetail({ run }: { run: VacationRun }) {
  const publish = usePublishRun();
  const reverse = useReverseRun();
  const canPublish = usePermission('vacation:publish');
  const [confirm, setConfirm] = useState<'publish' | 'reverse' | null>(null);
  const [manual, setManual] = useState<VacationAllocation | null>(null);
  const honoured = run.allocations.map((a) => a.preferenceHonouredPct).filter((x): x is number => x != null);
  const avg = honoured.length ? Math.round(honoured.reduce((s, x) => s + x, 0) / honoured.length) : null;
  // A run whose status is unknown may still be a preview; the backend refuses a second publish.
  const publishable = run.status === 'PREVIEW' || run.status === 'UNKNOWN';
  const columns = useMemo<ColumnDef<VacationAllocation, unknown>[]>(() => [
    { accessorKey: 'seniorityRank', header: 'Rank', meta: { className: 'w-14 tabular font-semibold' } },
    { accessorKey: 'employeeName', header: 'Employee' },
    { id: 'weeks', accessorFn: (a) => a.weeks.map((w) => w.start).join(','), header: 'Allocated weeks', enableSorting: false, cell: ({ row: { original: a } }) => (
      <div className="flex flex-wrap gap-1">{a.weeks.map((w) => <Badge key={w.start} tone={w.choice ? (w.choice === 1 ? 'success' : 'info') : 'warning'} className="text-[10px]">{fmtDate(w.start).replace(/, \d{4}$/, '')}{w.choice ? ` · #${w.choice}` : ' · assigned'}</Badge>)}</div>
    ) },
    { accessorKey: 'preferenceHonouredPct', header: 'Preference honoured', cell: ({ getValue }) => (getValue() == null ? '—' : `${getValue()}%`), meta: { className: 'tabular' } },
    { accessorKey: 'note', header: 'Explanation', cell: ({ getValue }) => <span className="text-xs text-muted-foreground">{(getValue() as string) ?? '—'}</span> },
    ...(run.status === 'PREVIEW' && endpointAvailable('vacation.allocate') ? [{ id: 'manual', header: () => <span className="sr-only">Manual</span>, enableSorting: false, cell: ({ row }: { row: { original: VacationAllocation } }) => <Can permission="vacation:admin"><Button size="sm" variant="ghost" className="h-7" onClick={() => setManual(row.original)}>Adjust</Button></Can> } as ColumnDef<VacationAllocation, unknown>] : []),
  ], [run.status]);
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="mr-auto">
            <p className="text-lg font-semibold">{run.year ? `${run.year} vacation — ${run.craft}` : `Vacation run ${run.id}`}</p>
            <p className="text-sm text-muted-foreground">{run.allocations.length ? `${run.allocations.length} employees` : 'No allocations returned by the backend'}{avg == null ? '' : ` · ${avg}% of first choices honoured on average`}</p>
          </div>
          <MockBadge sources={['vacation.publishRun']} />
          {publishable && (
            <>
              <Can permission="vacation:admin"><Button variant="outline" endpoint="vacation.reverse" onClick={() => setConfirm('reverse')}><Undo2 /> Discard preview</Button></Can>
              {canPublish && <Button onClick={() => setConfirm('publish')}><Send /> Publish</Button>}
            </>
          )}
        </CardContent>
      </Card>
      {run.conflicts.length > 0 && (
        <Card className="border-warning/40"><CardHeader><CardTitle>Conflicts ({run.conflicts.length})</CardTitle><CardDescription>Reported by the allocation engine — resolve with manual adjustments before publishing.</CardDescription></CardHeader>
          <CardContent><ul className="list-inside list-disc space-y-1 text-sm">{run.conflicts.map((c) => <li key={c}>{c}</li>)}</ul></CardContent></Card>
      )}
      <DataTable columns={columns} data={run.allocations} getRowId={(a) => a.employeeId} searchable exportName={`vacation-${run.id}`} exportTitle={`Vacation allocation ${run.year} — ${run.craft}`} initialSort={[{ id: 'seniorityRank', desc: false }]} caption="Vacation allocations" />
      <ConfirmDialog open={confirm === 'publish'} onOpenChange={(o) => !o && setConfirm(null)} title={run.year ? `Publish ${run.year} allocation?` : `Publish vacation run ${run.id}?`} description="Employees are notified and allocations become binding. Published runs cannot be reversed from CrewRail." confirmLabel="Publish" loading={publish.isPending}
        onConfirm={async () => { await publish.mutateAsync({ params: { id: run.id } }); setConfirm(null); }} />
      <ConfirmDialog open={confirm === 'reverse'} onOpenChange={(o) => !o && setConfirm(null)} title="Discard this preview?" confirmLabel="Discard" destructive loading={reverse.isPending}
        onConfirm={async () => { await reverse.mutateAsync({ params: { id: run.id } }); setConfirm(null); }} />
      <ManualAllocation run={run} allocation={manual} onClose={() => setManual(null)} />
    </div>
  );
}

function ManualAllocation({ run, allocation, onClose }: { run: VacationRun; allocation: VacationAllocation | null; onClose: () => void }) {
  const save = useManualAllocate();
  const [weeks, setWeeks] = useState<{ start: string; end: string }[]>([]);
  const [reason, setReason] = useState('');
  useEffect(() => { if (allocation) { setWeeks(allocation.weeks.map(({ start, end }) => ({ start, end }))); setReason(''); } }, [allocation]);
  const valid = reason.trim().length >= 10 && weeks.every((w) => w.start && w.end && w.end >= w.start);
  return (
    <Dialog open={!!allocation} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Adjust allocation — {allocation?.employeeName}</DialogTitle><DialogDescription>Manual changes override the seniority engine for this employee and are audited.</DialogDescription></DialogHeader>
        <div className="space-y-2">
          {weeks.map((w, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label="Start" htmlFor={`mw-s-${i}`}><Input id={`mw-s-${i}`} type="date" value={w.start} onChange={(e) => setWeeks((x) => x.map((y, k) => (k === i ? { ...y, start: e.target.value } : y)))} /></Field>
              <Field label="End" htmlFor={`mw-e-${i}`}><Input id={`mw-e-${i}`} type="date" value={w.end} onChange={(e) => setWeeks((x) => x.map((y, k) => (k === i ? { ...y, end: e.target.value } : y)))} /></Field>
              <Button variant="ghost" size="icon-sm" aria-label="Remove week" onClick={() => setWeeks((x) => x.filter((_, k) => k !== i))}><Trash2 /></Button>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setWeeks((x) => [...x, { start: '', end: '' }])}><Plus /> Add period</Button>
          <Field label="Reason" required htmlFor="mw-reason" error={reason && reason.trim().length < 10 ? 'At least 10 characters' : undefined}><Input id="mw-reason" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!valid} loading={save.isPending} onClick={async () => { await save.mutateAsync({ params: { id: run.id, employeeId: allocation!.employeeId }, body: { weeks, reason } }); onClose(); }}>Save allocation</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateRunDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const terminals = useTerminals();
  const preview = usePreviewRun();
  const [craft, setCraft] = useState(CRAFTS[0]);
  const [terminalId, setTerminalId] = useState('');
  const [year, setYear] = useState(new Date().getFullYear() + 1);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Generate allocation preview</DialogTitle><DialogDescription>POST /v1/vacation-runs — the backend allocates by seniority and preferences. Nothing is published yet.</DialogDescription></DialogHeader>
        <FormGrid cols={1}>
          <Field label="Classification" required htmlFor="vr-craft"><NativeSelect id="vr-craft" value={craft} onChange={(e) => setCraft(e.target.value)}>{CRAFTS.map((c) => <option key={c}>{c}</option>)}</NativeSelect></Field>
          <Field label="Terminal" required htmlFor="vr-term"><NativeSelect id="vr-term" value={terminalId} onChange={(e) => setTerminalId(e.target.value)}><option value="">Select…</option>{(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></Field>
          <Field label="Year" required htmlFor="vr-year"><Input id="vr-year" type="number" min={2024} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} /></Field>
        </FormGrid>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!terminalId || !(year >= 2024)} loading={preview.isPending} onClick={async () => { const r = await preview.mutateAsync({ body: vacationRunPayload({ craft, terminalId, year }) }); if (r?.id) onCreated(r.id); onOpenChange(false); }}>Generate preview</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Preferences() {
  const q = useVacationPreferences();
  type P = NonNullable<typeof q.data>[number];
  const columns = useMemo<ColumnDef<P, unknown>[]>(() => [
    { accessorKey: 'seniorityRank', header: 'Rank', meta: { className: 'w-14 tabular' } },
    { accessorKey: 'employeeName', header: 'Employee' },
    { accessorKey: 'craft', header: 'Classification' },
    { accessorKey: 'submitted', header: 'Submitted', cell: ({ getValue }) => <StatusBadge status={getValue() ? 'SUBMITTED' : 'PENDING'} label={getValue() ? 'Submitted' : 'Not yet'} /> },
    { id: 'choices', accessorFn: (p) => p.choices.length, header: 'Choices', cell: ({ row: { original: p } }) => <div className="flex flex-wrap gap-1">{p.choices.map((c) => <Badge key={c.choice} tone="outline" className="text-[10px]">#{c.choice} {fmtDate(c.start).replace(/, \d{4}$/, '')}</Badge>)}</div> },
  ], []);
  const submitted = (q.data ?? []).filter((p) => p.submitted).length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{q.data ? `${submitted} of ${q.data.length} employees have submitted preferences.` : 'Preferences are not available.'}</p>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(p) => p.employeeId} searchable exportName="vacation-preferences" initialSort={[{ id: 'seniorityRank', desc: false }]} caption="Vacation preferences" />
    </div>
  );
}

function Settings() {
  const q = useVacationSettings();
  const save = useSaveVacationSettings();
  const canEdit = usePermission('vacation:admin');
  const [s, setS] = useState<VacationSettings | null>(null);
  useEffect(() => { if (q.data) setS(structuredClone(q.data)); }, [q.data]);
  if (q.isLoading || !s) return q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <TableSkeleton rows={6} cols={3} />;
  const dirty = JSON.stringify(s) !== JSON.stringify(q.data);
  const valid = s.entitlements.every((e) => e.yearsService >= 0 && e.weeks > 0) && s.periods.every((p) => p.name && p.start && p.end && p.end >= p.start && p.maxConcurrent >= 0);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Entitlements</CardTitle><CardDescription>Weeks of vacation by years of service (as configured in the collective agreement).</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {s.entitlements.map((e, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label="Years of service ≥" htmlFor={`ent-y-${i}`}><Input id={`ent-y-${i}`} type="number" min={0} value={e.yearsService} disabled={!canEdit} onChange={(ev) => setS({ ...s, entitlements: s.entitlements.map((x, k) => (k === i ? { ...x, yearsService: Number(ev.target.value) } : x)) })} /></Field>
              <Field label="Weeks" htmlFor={`ent-w-${i}`}><Input id={`ent-w-${i}`} type="number" min={1} value={e.weeks} disabled={!canEdit} onChange={(ev) => setS({ ...s, entitlements: s.entitlements.map((x, k) => (k === i ? { ...x, weeks: Number(ev.target.value) } : x)) })} /></Field>
              {canEdit && <Button variant="ghost" size="icon-sm" aria-label="Remove tier" onClick={() => setS({ ...s, entitlements: s.entitlements.filter((_, k) => k !== i) })}><Trash2 /></Button>}
            </div>
          ))}
          {canEdit && <Button variant="outline" size="sm" onClick={() => setS({ ...s, entitlements: [...s.entitlements, { yearsService: 0, weeks: 1 }] })}><Plus /> Add tier</Button>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Periods & limits</CardTitle><CardDescription>Maximum employees off concurrently per period.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {s.periods.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_80px_auto] items-end gap-2">
              <Field label="Name" htmlFor={`per-n-${i}`}><Input id={`per-n-${i}`} value={p.name} disabled={!canEdit} onChange={(ev) => setS({ ...s, periods: s.periods.map((x, k) => (k === i ? { ...x, name: ev.target.value } : x)) })} /></Field>
              <Field label="Start" htmlFor={`per-s-${i}`}><Input id={`per-s-${i}`} type="date" value={p.start} disabled={!canEdit} onChange={(ev) => setS({ ...s, periods: s.periods.map((x, k) => (k === i ? { ...x, start: ev.target.value } : x)) })} /></Field>
              <Field label="End" htmlFor={`per-e-${i}`}><Input id={`per-e-${i}`} type="date" value={p.end} disabled={!canEdit} onChange={(ev) => setS({ ...s, periods: s.periods.map((x, k) => (k === i ? { ...x, end: ev.target.value } : x)) })} /></Field>
              <Field label="Max off" htmlFor={`per-m-${i}`}><Input id={`per-m-${i}`} type="number" min={0} value={p.maxConcurrent} disabled={!canEdit} onChange={(ev) => setS({ ...s, periods: s.periods.map((x, k) => (k === i ? { ...x, maxConcurrent: Number(ev.target.value) } : x)) })} /></Field>
              {canEdit && <Button variant="ghost" size="icon-sm" aria-label="Remove period" onClick={() => setS({ ...s, periods: s.periods.filter((_, k) => k !== i) })}><Trash2 /></Button>}
            </div>
          ))}
          {canEdit && <Button variant="outline" size="sm" onClick={() => setS({ ...s, periods: [...s.periods, { name: '', start: '', end: '', maxConcurrent: 1 }] })}><Plus /> Add period</Button>}
          <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
            <Field label="Preference deadline" htmlFor="pref-dl"><Input id="pref-dl" type="date" value={s.preferenceDeadline ?? ''} disabled={!canEdit} onChange={(ev) => setS({ ...s, preferenceDeadline: ev.target.value })} /></Field>
            <Field label="Auto-allocate non-submitters" htmlFor="auto-al"><Switch id="auto-al" checked={s.autoAllocate} disabled={!canEdit} onCheckedChange={(c) => setS({ ...s, autoAllocate: c })} /></Field>
          </div>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Automatic allocation</CardTitle><CardDescription>Which criteria the backend applies, and in what order.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Field label="Allow automatic allocation runs" htmlFor="alloc-on" hint={s.allocationEnabled === undefined ? 'The backend did not say whether this is on.' : undefined}><Switch id="alloc-on" checked={s.allocationEnabled === true} disabled={!canEdit} onCheckedChange={(c) => setS({ ...s, allocationEnabled: c })} /></Field>
          <ol className="divide-y rounded-lg border" aria-label="Allocation criteria in order">
            {criteriaOrder(s.criteria).map((c, i, all) => (
              <li key={c.key} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-5 text-muted-foreground tabular">{i + 1}</span><span className="flex-1">{CRITERIA[c.key]}</span>
                <Switch aria-label={`Use ${CRITERIA[c.key]}`} checked={c.enabled} disabled={!canEdit} onCheckedChange={(on) => setS({ ...s, criteria: all.map((x) => (x.key === c.key ? { ...x, enabled: on } : x)) })} />
                {canEdit && <><Button variant="ghost" size="icon-sm" aria-label={`Move ${CRITERIA[c.key]} up`} disabled={i === 0} onClick={() => setS({ ...s, criteria: moveCriterion(all, i, -1) })}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Move ${CRITERIA[c.key]} down`} disabled={i === all.length - 1} onClick={() => setS({ ...s, criteria: moveCriterion(all, i, 1) })}><ArrowDown /></Button></>}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      {canEdit && (
        <div className="flex items-center justify-end gap-2 lg:col-span-2">
          <MockBadge sources={['vacation.updateSettings']} />
          <Button variant="ghost" disabled={!dirty} onClick={() => setS(structuredClone(q.data!))}>Reset</Button>
          <Button disabled={!dirty || !valid} loading={save.isPending} onClick={() => save.mutate({ body: s })}>Save settings</Button>
        </div>
      )}
    </div>
  );
}
