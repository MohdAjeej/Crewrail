import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addDays, format, subDays } from 'date-fns';
import { ArrowLeft, CalendarClock, FlaskConical, Copy, Pencil, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, NativeSelect } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Can, ConfirmDialog, DescriptionList, EmptyState, ErrorState, Field, KpiCard, MockBadge, PageHeader, QueryState, StatusBadge, TableSkeleton, Timeline } from '@/components/common';
import { BarViz, STATUS, VizCard } from '@/components/charts';
import { useAudit } from '@/features/admin/api';
import { endpointAvailable } from '@/lib/api/client';
import { ruleSchedulePayload, simulationPayload } from '@/lib/api/payloads';
import { useAuthStore } from '@/lib/auth/store';
import { RULE_CATEGORIES } from '@/lib/constants';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Rule, RuleSimulation } from '@/types/domain';
import { RULE_CATALOGUE_AVAILABLE, normalizeSimulation, useApproveRule, useRule, useRuleVersions, useScheduleRule, useSimulateRule } from '../api';
import { Lifecycle } from '../components/Lifecycle';
import { RuleSwitch } from '../components/RuleSwitch';
import { OP_LABEL, OUTCOME_LABEL, conditionText } from '../utils';

export function RuleDetailPage() {
  const { id = '' } = useParams();
  const q = useRule(id);
  const me = useAuthStore((s) => s.user?.userId);
  const [sim, setSim] = useState<RuleSimulation | null>(null);
  const [confirm, setConfirm] = useState<'approve' | 'schedule' | null>(null);
  const today = format(new Date(), 'yyyy-MM-dd');
  const [effectiveFrom, setEffectiveFrom] = useState(() => format(addDays(new Date(), 1), 'yyyy-MM-dd'));
  const [simRange, setSimRange] = useState({ from: format(subDays(new Date(), 30), 'yyyy-MM-dd'), to: format(subDays(new Date(), 1), 'yyyy-MM-dd') });
  const simulate = useSimulateRule();
  const approve = useApproveRule();
  const schedule = useScheduleRule();

  if (q.isLoading) return <TableSkeleton rows={8} cols={3} />;
  if (q.isError || !q.data) return <ErrorState page error={q.error ?? new Error('Rule not found')} onRetry={() => q.refetch()} />;
  const r = q.data;
  const editable = endpointAvailable('rules.update') && ['DRAFT', 'SIMULATED'].includes(r.status);
  // Without a "get rule" API the UI may not see that a rule was simulated or approved, so the backend decides.
  const blind = !endpointAvailable('rules.get');
  const canApprove = r.status === 'SIMULATED' || (blind && ['DRAFT', 'UNKNOWN'].includes(r.status));
  const ownRule = !!me && r.createdBy === me;

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/rules"><ArrowLeft /> Business rules</Link></Button>
      <PageHeader
        title={r.name}
        description={`${r.id} · ${r.type} · ${r.version == null ? 'version not provided' : `v${r.version}`}`}
        sources={[!blind ? 'rules.get' : RULE_CATALOGUE_AVAILABLE ? 'rules.all' : 'rules.active']}
        meta={<StatusBadge status={r.status} />}
        actions={
          <div className="flex flex-wrap gap-2">
            {editable && <Can permission="rules:write"><Button asChild variant="outline"><Link to={`/rules/${r.id}/edit`}><Pencil /> Edit draft</Link></Button></Can>}
            {!editable && r.status !== 'UNKNOWN' && <Can permission="rules:write"><Button asChild variant="outline"><Link to={`/rules/new?from=${encodeURIComponent(r.id)}`}><Copy /> Revise</Link></Button></Can>}
            {canApprove && <Can permission="rules:approve"><Button onClick={() => setConfirm('approve')} disabled={ownRule} title={ownRule ? 'Segregation of duties: you authored this rule' : undefined}><ShieldCheck /> Approve</Button></Can>}
            {(r.status === 'APPROVED' || (blind && r.status === 'UNKNOWN')) && <Can permission="rules:approve"><Button endpoint="rules.schedule" onClick={() => setConfirm('schedule')}><CalendarClock /> Schedule activation</Button></Can>}
            <Can permission="rules:approve"><RuleSwitch rule={r} /></Can>
          </div>
        }
      />
      {blind && r.status === 'UNKNOWN' && <p className="rounded-lg border bg-muted/40 p-3 text-sm">{r.type ? 'The backend did not send the status of this rule.' : `This rule is not in the ${RULE_CATALOGUE_AVAILABLE ? 'rule catalogue' : 'active list'}, and there is no API for reading a rule by ID.`} You can still simulate or approve it; the backend checks the ID {r.id}.</p>}
      <Card><CardContent className="p-4"><Lifecycle status={r.status} /></CardContent></Card>
      {ownRule && canApprove && <p className="text-sm text-muted-foreground">You authored this rule. Approval must be given by another rules approver (segregation of duties is enforced by the backend).</p>}

      <Tabs defaultValue="overview">
        <TabsList variant="line">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="simulate">Simulation</TabsTrigger>
          <TabsTrigger value="versions">Versions & diff</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Rule</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg bg-muted/60 p-3 font-mono text-sm"><b>IF</b> {conditionText(r)} <b>THEN</b> {OUTCOME_LABEL[r.outcome] ?? r.outcome}</div>
              <DescriptionList items={[
                { label: 'Category', value: RULE_CATEGORIES.find((c) => c.value === r.category)?.label ?? '—' },
                { label: 'Scope', value: <Badge tone="outline">{r.scope}</Badge> },
                { label: 'Outcome', value: OUTCOME_LABEL[r.outcome] ?? r.outcome },
                { label: 'Priority', value: r.priority ?? '—' },
                { label: 'Effective', value: r.effectiveFrom ? `${fmtDate(r.effectiveFrom)}${r.effectiveTo ? ` – ${fmtDate(r.effectiveTo)}` : ' onward'}` : '—' },
                { label: 'Version', value: r.version == null ? '—' : `v${r.version}` },
              ]} />
              {r.description && <p className="text-sm text-muted-foreground">{r.description}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Governance</CardTitle></CardHeader>
            <CardContent>
              <DescriptionList columns={1} items={[
                { label: 'Created by', value: `${r.createdBy ?? '—'} · ${fmtDateTime(r.createdAt)}` },
                { label: 'Approved by', value: r.approvedBy ? `${r.approvedBy} · ${fmtDateTime(r.approvedAt)}` : r.status === 'UNKNOWN' || r.status === 'ACTIVE' ? 'Not provided' : 'Not approved' },
                { label: 'Condition payload', value: <code className="text-xs">{JSON.stringify(r.condition)}</code> },
              ]} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="simulate" className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <Field label="From" htmlFor="sim-from"><Input id="sim-from" type="date" value={simRange.from} onChange={(e) => setSimRange((s) => ({ ...s, from: e.target.value }))} /></Field>
              <Field label="To" htmlFor="sim-to"><Input id="sim-to" type="date" value={simRange.to} onChange={(e) => setSimRange((s) => ({ ...s, to: e.target.value }))} /></Field>
              <Can permission="rules:simulate">
                <Button disabled={simRange.to < simRange.from || ['ACTIVE', 'DISABLED', 'RETIRED'].includes(r.status)} loading={simulate.isPending} onClick={async () => setSim(normalizeSimulation(await simulate.mutateAsync({ params: { id: r.id }, body: simulationPayload(simRange) })))}><FlaskConical /> Run simulation</Button>
              </Can>
              <MockBadge sources={['rules.simulate']} />
              <p className="basis-full text-xs text-muted-foreground">The backend replays historical assignments against this rule version. Nothing is changed.</p>
            </CardContent>
          </Card>
          {sim ? <SimulationResults sim={sim} /> : <EmptyState icon={<FlaskConical />} title="No simulation run yet" description="Choose a historical period and run a simulation." />}
        </TabsContent>

        <TabsContent value="versions"><Versions rule={r} /></TabsContent>
        <TabsContent value="audit"><RuleAudit id={r.id} /></TabsContent>
      </Tabs>

      <ConfirmDialog open={confirm === 'approve'} onOpenChange={(o) => !o && setConfirm(null)} title={`Approve ${r.name}?`} description="Approval is recorded with your identity. The backend enforces segregation of duties." confirmLabel="Approve rule" loading={approve.isPending}
        onConfirm={async () => { await approve.mutateAsync({ params: { id: r.id } }); setConfirm(null); }} />
      <ConfirmDialog open={confirm === 'schedule'} onOpenChange={(o) => !o && setConfirm(null)} title="Schedule activation" description="The rule engine starts applying this rule on the chosen date." confirmLabel="Schedule" loading={schedule.isPending}
        onConfirm={async () => { if (!effectiveFrom || effectiveFrom < today) return; await schedule.mutateAsync({ params: { id: r.id }, body: ruleSchedulePayload(effectiveFrom) }); setConfirm(null); }}>
        <Field label="Effective from" required htmlFor="act-at" error={!effectiveFrom || effectiveFrom < today ? 'Choose today or a later date' : undefined}><Input id="act-at" type="date" min={today} value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} /></Field>
      </ConfirmDialog>
    </div>
  );
}

function SimulationResults({ sim }: { sim: RuleSimulation }) {
  const delta = sim.violationsAfter == null || sim.violationsBefore == null ? null : sim.violationsAfter - sim.violationsBefore;
  const nothing = [sim.evaluatedAssignments, sim.affectedEmployees, sim.violationsBefore, sim.violationsAfter, sim.hardStopsAfter, sim.matchedEvents].every((x) => x == null);
  return (
    <div className="space-y-4">
      {nothing && <p className="text-sm text-muted-foreground">The backend accepted the simulation but returned no figures that this page recognizes.</p>}
      {sim.matchedEvents != null && <p className="text-sm"><span className="font-semibold">{fmtNumber(sim.matchedEvents)}</span> past events match this rule.</p>}
      {sim.notes.length > 0 && <ul className="list-inside list-disc text-sm">{sim.notes.map((x) => <li key={x}>{x}</li>)}</ul>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard label="Assignments evaluated" value={fmtNumber(sim.evaluatedAssignments)} />
        <KpiCard label="Employees affected" value={fmtNumber(sim.affectedEmployees)} tone="primary" />
        <KpiCard label="Violations before" value={fmtNumber(sim.violationsBefore)} />
        <KpiCard label="Violations after" value={fmtNumber(sim.violationsAfter)} tone={delta == null ? 'default' : delta > 0 ? 'warning' : 'success'} footer={delta == null ? undefined : `${delta >= 0 ? '+' : ''}${delta} vs current rules`} />
        <KpiCard label="Hard stops after" value={fmtNumber(sim.hardStopsAfter)} tone={sim.hardStopsAfter == null ? 'default' : sim.hardStopsAfter ? 'danger' : 'success'} />
      </div>
      <VizCard title="Violations per day" description={`${fmtDate(sim.from)} – ${fmtDate(sim.to)}`} data={sim.byDay} x="date" series={[{ key: 'before', label: 'Current rules' }, { key: 'after', label: 'With this rule' }]}>
        <BarViz data={sim.byDay} x="date" series={[{ key: 'before', label: 'Current rules' }, { key: 'after', label: 'With this rule', color: delta != null && delta > 0 ? STATUS.warning : undefined }]} />
      </VizCard>
      <Card>
        <CardHeader><CardTitle>Sample impacts</CardTitle><CardDescription>Examples returned by the simulator.</CardDescription></CardHeader>
        <CardContent>
          {!sim.samples.length ? <p className="text-sm text-muted-foreground">No samples.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Assignment</TableHead><TableHead>Before</TableHead><TableHead>After</TableHead></TableRow></TableHeader>
              <TableBody>{sim.samples.map((s, i) => <TableRow key={i}><TableCell className="font-medium">{s.employeeName}</TableCell><TableCell>{s.assignment}</TableCell><TableCell>{s.before}</TableCell><TableCell className="font-medium">{s.after}</TableCell></TableRow>)}</TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Versions({ rule }: { rule: Rule }) {
  const q = useRuleVersions(rule.id);
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);
  const versions = useMemo(() => [...(q.data ?? [])].sort((x, y) => (y.version ?? 0) - (x.version ?? 0)), [q.data]);
  const left = versions.find((v) => v.version === (a ?? versions[1]?.version));
  const right = versions.find((v) => v.version === (b ?? versions[0]?.version));
  if (q.isLoading) return <TableSkeleton rows={4} cols={3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!versions.length) return <EmptyState title="No versions" compact />;
  const rows: [string, (r: Rule) => string][] = [
    ['Condition', (r) => r.conditions.map((c) => `${c.field} ${OP_LABEL[c.operator] ?? c.operator} ${c.threshold}`).join(' AND ')],
    ['Outcome', (r) => OUTCOME_LABEL[r.outcome]],
    ['Scope', (r) => r.scope],
    ['Priority', (r) => String(r.priority)],
    ['Effective from', (r) => r.effectiveFrom],
    ['Effective to', (r) => r.effectiveTo ?? '—'],
    ['Status', (r) => r.status],
  ];
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-end gap-3 space-y-0">
        <div className="mr-auto"><CardTitle>Compare versions</CardTitle><CardDescription>{versions.length} version(s)</CardDescription></div>
        <NativeSelect aria-label="Left version" className="w-28" value={left?.version ?? ''} onChange={(e) => setA(Number(e.target.value))}>{versions.map((v) => <option key={v.version} value={v.version ?? ''}>v{v.version}</option>)}</NativeSelect>
        <span className="pb-2 text-muted-foreground">→</span>
        <NativeSelect aria-label="Right version" className="w-28" value={right?.version ?? ''} onChange={(e) => setB(Number(e.target.value))}>{versions.map((v) => <option key={v.version} value={v.version ?? ''}>v{v.version}</option>)}</NativeSelect>
      </CardHeader>
      <CardContent>
        {left && right ? (
          <Table>
            <TableHeader><TableRow><TableHead className="w-40">Field</TableHead><TableHead>v{left.version}</TableHead><TableHead>v{right.version}</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(([label, get]) => {
                const changed = get(left) !== get(right);
                return (
                  <TableRow key={label} className={cn(changed && 'bg-warning/5')}>
                    <TableCell className="font-medium">{label}{changed && <Badge tone="warning" className="ml-2">changed</Badge>}</TableCell>
                    <TableCell className={cn('font-mono text-xs', changed && 'text-destructive line-through')}>{get(left)}</TableCell>
                    <TableCell className={cn('font-mono text-xs', changed && 'font-semibold text-success')}>{get(right)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : <p className="text-sm text-muted-foreground">Only one version exists.</p>}
      </CardContent>
    </Card>
  );
}

function RuleAudit({ id }: { id: string }) {
  const from = useMemo(() => subDays(new Date(), 365).toISOString(), []);
  const to = useMemo(() => new Date().toISOString(), []);
  const q = useAudit(from, to);
  const scoped = useMemo(() => ({ ...q, data: q.data?.filter((e) => e.entityId === id) }), [q, id]);
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0"><CardTitle>Audit trail</CardTitle><MockBadge sources={['audit.search']} /></CardHeader>
      <CardContent>
        {q.hasNextPage && <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load more audit events</Button>}
        <QueryState query={scoped} isEmpty={(d) => !d.length} empty={<EmptyState title={q.hasNextPage ? 'No matches in loaded events' : 'No audit events for this rule'} compact />}>
          {(rows) => <Timeline items={rows.map((e) => ({ id: e.id, title: e.eventType.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), time: fmtDateTime(e.at), body: <span className="text-xs text-muted-foreground">{[e.actor, e.ruleVersion, e.approver && `approver ${e.approver}`, e.explanation].filter(Boolean).join(' · ')}</span> }))} />}
        </QueryState>
      </CardContent>
    </Card>
  );
}
