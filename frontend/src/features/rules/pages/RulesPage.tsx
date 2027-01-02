import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import { Plus, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, DataTable, FilterSelect, KpiCard, OpenById, PageHeader, StatusBadge } from '@/components/common';
import { RULE_CATEGORIES } from '@/lib/constants';
import { fmtDate } from '@/lib/format';
import type { Rule } from '@/types/domain';
import { RULE_CATALOGUE_AVAILABLE, useActiveRules, useAllRules, useSessionRules } from '../api';
import { OUTCOME_LABEL, conditionText } from '../utils';

const catLabel = (c: string) => RULE_CATEGORIES.find((x) => x.value === c)?.label ?? (c === 'UNKNOWN' ? '—' : c);

function useColumns() {
  return useMemo<ColumnDef<Rule, unknown>[]>(() => [
    { accessorKey: 'name', header: 'Rule', cell: ({ row: { original: r } }) => <Link to={`/rules/${r.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}><p className="font-medium">{r.name}</p><p className="font-mono text-[11px] text-muted-foreground">{r.id} · {r.type}</p></Link> },
    { accessorKey: 'category', header: 'Category', cell: ({ getValue }) => catLabel(getValue() as string) },
    { id: 'condition', accessorFn: conditionText, header: 'Condition', enableSorting: false, cell: ({ getValue }) => <code className="line-clamp-2 max-w-xs text-xs">{getValue() as string}</code> },
    { accessorKey: 'outcome', header: 'Outcome', cell: ({ getValue }) => <StatusBadge status={['BLOCK', 'HARD_STOP'].includes(getValue() as string) ? 'HARD_STOP' : getValue() === 'WARNING' || getValue() === 'UNKNOWN' ? (getValue() as string) : 'INFO'} label={OUTCOME_LABEL[getValue() as string] ?? (getValue() as string)} /> },
    { accessorKey: 'scope', header: 'Scope', cell: ({ getValue }) => <Badge tone="outline">{getValue() as string}</Badge> },
    { accessorKey: 'version', header: 'Ver.', cell: ({ getValue }) => (getValue() == null ? '—' : `v${getValue()}`), meta: { className: 'tabular' } },
    { accessorKey: 'effectiveFrom', header: 'Effective', cell: ({ row: { original: r } }) => <span className="text-xs">{fmtDate(r.effectiveFrom)}{r.effectiveTo ? ` – ${fmtDate(r.effectiveTo)}` : ''}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
  ], []);
}

export function RulesPage() {
  const nav = useNavigate();
  const q = useAllRules();
  const session = useSessionRules();
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const columns = useColumns();
  const rows = useMemo(() => (q.data ?? []).filter((r) => (!category || r.category === category) && (!status || r.status === status)), [q.data, category, status]);
  const n = (s: string) => (q.data ?? []).filter((r) => r.status === s).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Business rules"
        description="Configure, simulate and approve rules. Rules are executed only by the backend rule engine — never in the browser."
        icon={<Workflow />}
        sources={[RULE_CATALOGUE_AVAILABLE ? 'rules.all' : 'rules.active']}
        actions={<Can permission="rules:write"><Button asChild><Link to="/rules/new"><Plus /> New rule</Link></Button></Can>}
      />
      {RULE_CATALOGUE_AVAILABLE && <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard label="Active" value={n('ACTIVE')} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Scheduled" value={n('SCHEDULED')} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Approved" value={n('APPROVED')} tone="cyan" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Simulated" value={n('SIMULATED')} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Drafts" value={n('DRAFT')} loading={q.isLoading} error={q.isError} />
      </div>}
      {!RULE_CATALOGUE_AVAILABLE && <OpenById kind="rule" noun="rule" to={(id) => `/rules/${encodeURIComponent(id)}`} />}
      <Tabs defaultValue={RULE_CATALOGUE_AVAILABLE ? 'catalog' : 'active'}>
        <TabsList variant="line">
          {RULE_CATALOGUE_AVAILABLE && <TabsTrigger value="catalog">Rule catalogue</TabsTrigger>}
          <TabsTrigger value="active">In force on a date</TabsTrigger>
          {!RULE_CATALOGUE_AVAILABLE && <TabsTrigger value="session">Worked on in this session</TabsTrigger>}
        </TabsList>
        <TabsContent value="catalog">
          <DataTable
            columns={columns}
            data={rows}
            loading={q.isLoading}
            error={q.error}
            onRetry={() => q.refetch()}
            getRowId={(r) => r.id}
            onRowClick={(r) => nav(`/rules/${r.id}`)}
            searchable
            searchPlaceholder="Search rules…"
            exportName="business-rules"
            caption="Business rules"
            toolbar={
              <>
                <FilterSelect label="Category" value={category} onChange={setCategory} options={RULE_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))} />
                <FilterSelect label="Status" value={status} onChange={setStatus} options={['DRAFT', 'SIMULATED', 'APPROVED', 'SCHEDULED', 'ACTIVE', 'DISABLED', 'RETIRED'].map((s) => ({ value: s, label: s }))} />
              </>
            }
          />
        </TabsContent>
        <TabsContent value="active"><ActiveOnDate /></TabsContent>
        {!RULE_CATALOGUE_AVAILABLE && <TabsContent value="session">
          <DataTable columns={columns} data={session} getRowId={(r) => r.id} onRowClick={(r) => nav(`/rules/${encodeURIComponent(r.id)}`)} caption="Rules worked on in this session" />
          <p className="mt-2 text-xs text-muted-foreground">The backend cannot list drafts. Note the ID of a draft before you sign out.</p>
        </TabsContent>}
      </Tabs>
    </div>
  );
}

function ActiveOnDate() {
  const nav = useNavigate();
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const q = useActiveRules(date);
  const columns = useColumns();
  return (
    <DataTable
      columns={columns}
      data={q.data}
      loading={q.isLoading}
      error={q.error}
      onRetry={() => q.refetch()}
      getRowId={(r) => r.id}
      onRowClick={(r) => nav(`/rules/${r.id}`)}
      searchable
      searchPlaceholder="Search rules…"
      exportName={`rules-in-force-${date}`}
      caption={`Rules in force on ${date}`}
      toolbar={<label className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">In force on</span><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-40" /></label>}
    />
  );
}
