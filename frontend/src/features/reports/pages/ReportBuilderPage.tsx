import { recipientError } from '@/lib/formValidation';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Play, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Checkbox, Switch } from '@/components/ui/misc';
import { EmptyState, ErrorState, Field, MockBadge, PageHeader, TableSkeleton } from '@/components/common';
import type { SavedReport } from '@/types/domain';
import { useAuthStore } from '@/lib/auth/store';
import { builderDatasets, datasetByKey } from '../datasets';
import { REPORT_SERVICE_AVAILABLE, useReportQuery, useSaveReport, useSavedReports } from '../api';
import { ResultChart, ResultTable } from '../components/ResultView';

const OPS = [
  { value: 'eq', label: 'equals' }, { value: 'neq', label: 'not equal' }, { value: 'contains', label: 'contains' },
  { value: 'gt', label: '>' }, { value: 'gte', label: '≥' }, { value: 'lt', label: '<' }, { value: 'lte', label: '≤' },
];
type Def = Omit<SavedReport, 'id' | 'createdBy' | 'updatedAt'> & { id?: string };
const blank = (dataset = 'employees'): Def => ({ name: '', dataset, columns: datasetByKey(dataset)!.columns.filter((c) => c.key !== 'count').slice(0, 5).map((c) => c.key), groupBy: null, aggregation: 'COUNT', measure: 'count', chart: 'TABLE', filters: [], schedule: null });

export function ReportBuilderPage() {
  const [params] = useSearchParams();
  const datasets = builderDatasets(useAuthStore((s) => s.user));
  const saved = useSavedReports();
  const run = useReportQuery();
  const save = useSaveReport();
  const [def, setDef] = useState<Def>(blank());
  const ds = datasetByKey(def.dataset)!;
  const numeric = ds.columns.filter((c) => c.type === 'number');

  useEffect(() => {
    const id = params.get('saved');
    const r = saved.data?.find((x) => x.id === id);
    if (r) setDef({ ...r, filters: r.filters ?? [], schedule: r.schedule ?? null });
  }, [params, saved.data]);

  const errors = useMemo(() => {
    const e: string[] = [];
    if (!def.groupBy && !def.columns.length) e.push('Choose at least one column');
    if (def.groupBy && def.aggregation !== 'COUNT' && !def.measure) e.push('Choose a measure to aggregate');
    if (def.chart !== 'TABLE' && !def.groupBy) e.push('Charts need a group-by field');
    if (def.filters.some((f) => !f.field || String(f.value).trim() === '')) e.push('Complete or remove empty filters');
    if (def.schedule) {
      const error = recipientError(def.schedule.recipients);
      if (error) e.push(error);
      if (!['DAILY', 'WEEKLY', 'MONTHLY'].includes(def.schedule.frequency)) e.push('Choose a valid frequency');
      if (!['CSV', 'XLSX', 'PDF'].includes(def.schedule.format)) e.push('Choose a valid format');
    }
    return e;
  }, [def]);
  const query = () => ({ dataset: def.dataset, columns: def.columns, filters: def.filters, groupBy: def.groupBy, aggregation: def.groupBy ? def.aggregation : null, measure: def.groupBy ? (def.aggregation === 'COUNT' ? 'count' : def.measure) : null, limit: 500 });
  const set = (patch: Partial<Def>) => setDef((d) => ({ ...d, ...patch }));

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/reports"><ArrowLeft /> Reports</Link></Button>
      <PageHeader title="Report builder" description="Choose a dataset, columns, filters and grouping. " sources={REPORT_SERVICE_AVAILABLE ? ['reports.run', 'reports.save'] : undefined} />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">1 · Dataset & columns</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Field label="Dataset" htmlFor="rb-ds" hint={ds.description}><NativeSelect id="rb-ds" value={def.dataset} onChange={(e) => setDef({ ...blank(e.target.value), name: def.name, id: def.id })}>{datasets.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</NativeSelect></Field>
              <fieldset disabled={!!def.groupBy}><legend className="mb-1.5 text-sm font-medium">Columns {def.groupBy && <span className="font-normal text-muted-foreground">(ignored when grouped)</span>}</legend>
                <div className="grid grid-cols-2 gap-1.5">{ds.columns.filter((c) => c.key !== 'count').map((c) => (
                  <label key={c.key} className="flex items-center gap-2 text-sm"><Checkbox checked={def.columns.includes(c.key)} onCheckedChange={(v) => set({ columns: v === true ? [...def.columns, c.key] : def.columns.filter((x) => x !== c.key) })} />{c.label}</label>
                ))}</div>
              </fieldset>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">2 · Filters</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {def.filters.map((f, i) => (
                <div key={i} className="grid grid-cols-[1fr_90px_1fr_auto] gap-1.5">
                  <NativeSelect aria-label="Filter field" value={f.field} onChange={(e) => set({ filters: def.filters.map((x, k) => (k === i ? { ...x, field: e.target.value } : x)) })}><option value="">Field…</option>{ds.columns.filter((c) => c.key !== 'count').map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</NativeSelect>
                  <NativeSelect aria-label="Operator" value={f.op} onChange={(e) => set({ filters: def.filters.map((x, k) => (k === i ? { ...x, op: e.target.value } : x)) })}>{OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</NativeSelect>
                  <Input aria-label="Value" value={f.value} onChange={(e) => set({ filters: def.filters.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) })} />
                  <Button variant="ghost" size="icon-sm" aria-label="Remove filter" onClick={() => set({ filters: def.filters.filter((_, k) => k !== i) })}><Trash2 /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => set({ filters: [...def.filters, { field: '', op: 'eq', value: '' }] })}><Plus /> Add filter</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">3 · Group, aggregate & chart</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <Field label="Group by" htmlFor="rb-gb" className="col-span-2"><NativeSelect id="rb-gb" value={def.groupBy ?? ''} onChange={(e) => set({ groupBy: e.target.value || null, chart: e.target.value ? (def.chart === 'TABLE' ? 'BAR' : def.chart) : 'TABLE' })}><option value="">No grouping (detail rows)</option>{ds.columns.filter((c) => c.type === 'string' || c.type === 'date').map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</NativeSelect></Field>
              <Field label="Aggregation" htmlFor="rb-agg"><NativeSelect id="rb-agg" disabled={!def.groupBy} value={def.aggregation ?? 'COUNT'} onChange={(e) => set({ aggregation: e.target.value as Def['aggregation'] })}>{['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'].map((a) => <option key={a}>{a}</option>)}</NativeSelect></Field>
              <Field label="Measure" htmlFor="rb-m"><NativeSelect id="rb-m" disabled={!def.groupBy || def.aggregation === 'COUNT'} value={def.measure ?? ''} onChange={(e) => set({ measure: e.target.value })}><option value="">Select…</option>{numeric.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</NativeSelect></Field>
              <Field label="Visualization" htmlFor="rb-chart" className="col-span-2"><NativeSelect id="rb-chart" value={def.chart} onChange={(e) => set({ chart: e.target.value as Def['chart'] })}><option value="TABLE">Table only</option><option value="BAR" disabled={!def.groupBy}>Bar chart</option><option value="LINE" disabled={!def.groupBy}>Line chart</option><option value="PIE" disabled={!def.groupBy}>Donut chart</option></NativeSelect></Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">{REPORT_SERVICE_AVAILABLE ? '4 · Save & schedule' : '4 · Run'}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Field label="Report name" htmlFor="rb-name" required={REPORT_SERVICE_AVAILABLE} hint={REPORT_SERVICE_AVAILABLE ? undefined : 'Used as the title and file name of the export. Reports cannot be saved yet.'}><Input id="rb-name" value={def.name} onChange={(e) => set({ name: e.target.value })} /></Field>
              {REPORT_SERVICE_AVAILABLE && <label className="flex items-center justify-between text-sm"><span>Email on a schedule</span><Switch checked={!!def.schedule} onCheckedChange={(c) => set({ schedule: c ? { frequency: 'WEEKLY', recipients: [], format: 'XLSX' } : null })} /></label>}
              {def.schedule && (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Frequency" htmlFor="rb-f"><NativeSelect id="rb-f" value={def.schedule.frequency} onChange={(e) => set({ schedule: { ...def.schedule!, frequency: e.target.value as 'DAILY' } })}><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></NativeSelect></Field>
                  <Field label="Format" htmlFor="rb-fmt"><NativeSelect id="rb-fmt" value={def.schedule.format} onChange={(e) => set({ schedule: { ...def.schedule!, format: e.target.value as 'CSV' } })}><option>CSV</option><option>XLSX</option><option>PDF</option></NativeSelect></Field>
                  <Field label="Recipients (comma-separated emails)" htmlFor="rb-rcpt" error={recipientError(def.schedule.recipients)} className="col-span-2"><Input id="rb-rcpt" inputMode="email" value={def.schedule.recipients.join(',')} onChange={(e) => set({ schedule: { ...def.schedule!, recipients: e.target.value.split(',') } })} /></Field>
                </div>
              )}
              {errors.length > 0 && <ul className="list-inside list-disc text-xs text-destructive">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
              <div className="flex gap-2">
                <Button className="flex-1" variant={REPORT_SERVICE_AVAILABLE ? 'outline' : 'default'} disabled={errors.length > 0} loading={run.isPending} onClick={() => run.mutate(query())}><Play /> Preview</Button>
                {REPORT_SERVICE_AVAILABLE && <Button endpoint="reports.save" className="flex-1" disabled={errors.length > 0 || def.name.trim().length < 3} loading={save.isPending} onClick={() => { const schedule = def.schedule && { ...def.schedule, recipients: def.schedule.recipients.map((email) => email.trim()) };
                  save.mutate({ body: { ...def, name: def.name.trim(), schedule } }, { onSuccess: (r) => set({ id: r.id }) }); }}><Save /> Save</Button>}
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          {run.isError ? <ErrorState error={run.error} onRetry={() => run.mutate(query())} /> : run.isPending ? <TableSkeleton rows={8} cols={4} /> : !run.data ? <EmptyState title="Preview your report" description="Configure the report on the left, then select Preview." /> : (
            <>
              {!!run.data.notes?.length && <div role="note" className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">{run.data.notes.map((n) => <p key={n}>{n}</p>)}</div>}
              {def.groupBy && def.chart !== 'TABLE' && (
                <Card><CardHeader className="flex-row items-center gap-2 space-y-0"><div><CardTitle>{def.name || 'Preview'}</CardTitle><CardDescription>{run.data.total} groups</CardDescription></div>{REPORT_SERVICE_AVAILABLE && <MockBadge sources={['reports.run']} />}</CardHeader>
                  <CardContent>{run.data.rows.length ? <ResultChart result={run.data} chart={def.chart} /> : <EmptyState title="No data" compact />}</CardContent></Card>
              )}
              <ResultTable dataset={def.dataset} result={run.data} name={`report-${(def.name || def.dataset).toLowerCase().replace(/\W+/g, '-')}`} title={def.name || ds.label} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
