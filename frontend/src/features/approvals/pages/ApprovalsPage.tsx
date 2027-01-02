import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckSquare, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable, EmptyState, FilterSelect, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { fmtRelative } from '@/lib/format';
import type { ApprovalItem, ApprovalKind } from '@/types/domain';
import { useApprovals } from '../api';
import { ApprovalDrawer } from '../components/ApprovalDrawer';

const KINDS: ApprovalKind[] = ['LEAVE', 'TIME_RECORD', 'RULE', 'ASSIGNMENT_OVERRIDE', 'VACATION', 'BID', 'CALL_OVERRIDE'];

export function ApprovalsPage() {
  const q = useApprovals();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<'open' | 'decided'>('open');
  const [kind, setKind] = useState('');
  const selected = q.data?.find((a) => a.id === params.get('id')) ?? null;
  const rows = (q.data ?? []).filter((a) => (scope === 'open' ? a.status === 'PENDING' || a.status === 'ESCALATED' : a.status !== 'PENDING' && a.status !== 'ESCALATED') && (!kind || a.kind === kind));
  const open = (q.data ?? []).filter((a) => a.status === 'PENDING' || a.status === 'ESCALATED');
  const columns = useMemo<ColumnDef<ApprovalItem, unknown>[]>(() => [
    { accessorKey: 'kind', header: 'Type', cell: ({ getValue }) => <Badge tone="outline">{(getValue() as string).replace(/_/g, ' ')}</Badge> },
    { accessorKey: 'title', header: 'Request', cell: ({ row: { original: a } }) => <div className="flex items-center gap-1.5 font-medium">{a.hardStop && <ShieldAlert className="h-4 w-4 text-destructive" aria-label="Hard stop" />}{a.title}</div> },
    { accessorKey: 'employee', header: 'Employee', cell: ({ getValue }) => (getValue() as string) ?? '—' },
    { accessorKey: 'requestedBy', header: 'Requested by' },
    { id: 'level', accessorFn: (a) => a.level, header: 'Level', cell: ({ row: { original: a } }) => `${a.level}/${a.levelsRequired}`, meta: { className: 'tabular' } },
    { accessorKey: 'submittedAt', header: 'Submitted', cell: ({ getValue }) => fmtRelative(getValue() as string) },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
  ], []);
  return (
    <div className="space-y-5">
      <PageHeader title="Approvals" description="One queue for leave, time, overrides, rules, vacation and bids. Every decision needs a reason and is audited." icon={<CheckSquare />} sources={['approvals.list']} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Open" value={q.isError ? '—' : open.length} tone="primary" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Escalated" value={q.isError ? '—' : open.filter((a) => a.status === 'ESCALATED').length} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Hard-stop requests" value={q.isError ? '—' : open.filter((a) => a.hardStop).length} tone="danger" loading={q.isLoading} error={q.isError} footer="Cannot be approved" />
        <KpiCard label="Multi-level" value={q.isError ? '—' : open.filter((a) => a.levelsRequired > 1).length} loading={q.isLoading} error={q.isError} />
      </div>
      <Tabs value={scope} onValueChange={(v) => setScope(v as 'open' | 'decided')}><TabsList><TabsTrigger value="open">Open ({open.length})</TabsTrigger><TabsTrigger value="decided">Decided</TabsTrigger></TabsList><TabsContent value={scope} className="mt-5">
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(a) => a.id} searchable caption="Approval queue"
        onRowClick={(a) => setParams({ id: a.id })} initialSort={[{ id: 'submittedAt', desc: false }]}
        empty={<EmptyState icon={<CheckSquare />} title={scope === 'open' ? 'Queue is clear' : 'No decided items'} compact />}
        toolbar={<FilterSelect label="Type" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: k.replace(/_/g, ' ').toLowerCase() }))} />} />
      </TabsContent></Tabs>
      <ApprovalDrawer item={selected} onClose={() => setParams({})} />
    </div>
  );
}
