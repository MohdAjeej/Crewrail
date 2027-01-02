import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ClipboardList, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, DataTable, FilterSelect, PageHeader, StatusBadge } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { useLiveEvent } from '@/lib/realtime';
import { useUiStore } from '@/stores/ui';
import { fmtDayTime, fmtMinutes, fmtRelative, minutesUntil } from '@/lib/format';
import type { Vacancy } from '@/types/domain';
import { ALL_VACANCIES_AVAILABLE, useAllVacancies } from '../api';
import { VacancyForm } from '../components/VacancyForm';

const STATUSES = ['OPEN', 'CALLING', 'ESCALATED', 'FILLED', 'UNFILLED', 'CANCELLED'] as const;

export function VacanciesPage() {
  const nav = useNavigate();
  const q = useAllVacancies();
  useLiveEvent('vacancy', () => void q.refetch());
  const terminals = useTerminals();
  const globalTerminal = useUiStore((s) => s.terminalId);
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [priority, setPriority] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const terminalId = term || globalTerminal;
  const all = useMemo(() => q.data ?? [], [q.data]);
  const rows = useMemo(
    () => all.filter((v) => (status === 'ALL' || (status === 'ACTIVE' ? ['OPEN', 'CALLING', 'ESCALATED', 'UNKNOWN'].includes(v.status) : v.status === status)) && (!terminalId || !v.terminalId || v.terminalId === terminalId) && (!priority || v.priority === priority)),
    [all, status, terminalId, priority],
  );
  const count = (s: string) => all.filter((v) => (s === 'ACTIVE' ? ['OPEN', 'CALLING', 'ESCALATED', 'UNKNOWN'].includes(v.status) : s === 'ALL' || v.status === s)).length;

  const columns = useMemo<ColumnDef<Vacancy, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Vacancy', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
    { id: 'job', accessorFn: (v) => `${v.trainNumber ?? ''} ${v.jobName ?? v.jobId}`, header: 'Job / train', cell: ({ row: { original: v } }) => <div><p className="font-medium">{v.trainNumber ?? v.jobName ?? v.jobId}</p><p className="text-xs text-muted-foreground">{v.position ?? '—'}</p></div> },
    { accessorKey: 'boardName', header: 'Board', cell: ({ row: { original: v } }) => <span className="text-sm">{v.boardName ?? v.boardId}</span> },
    { accessorKey: 'startAt', header: 'Starts', cell: ({ row: { original: v } }) => { const m = minutesUntil(v.startAt); return <div><p>{fmtDayTime(v.startAt)}</p><p className={`text-xs ${m != null && m < 120 && m > -60 ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>{m != null && m > 0 ? `in ${fmtMinutes(m)}` : fmtRelative(v.startAt)}</p></div>; } },
    { accessorKey: 'expectedMinutes', header: 'Duration', cell: ({ getValue }) => fmtMinutes(getValue() as number) },
    { accessorKey: 'requiredQualifications', header: 'Qualifications', enableSorting: false, cell: ({ getValue }) => <div className="flex max-w-[200px] flex-wrap gap-1">{(getValue() as string[]).map((q) => <Badge key={q} tone="outline" className="text-[10px]">{q}</Badge>)}</div> },
    { accessorKey: 'priority', header: 'Priority', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'status', header: 'Status', cell: ({ row: { original: v } }) => <div className="space-y-0.5"><StatusBadge status={v.status} pulse={v.status === 'CALLING'} />{v.filledBy && <p className="text-[11px] text-muted-foreground">{v.filledBy}</p>}</div> },
  ], []);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vacancies"
        description="Open positions that need crew. Eligibility and ranking are calculated by the backend."
        icon={<ClipboardList />}
        sources={[ALL_VACANCIES_AVAILABLE ? 'vacancies.all' : 'vacancies.listOpen']}
        actions={<Can permission="vacancies:write"><Button onClick={() => setCreateOpen(true)}><Plus /> Create vacancy</Button></Can>}
      />
      <Tabs value={status} onValueChange={setStatus}>
        <TabsList variant="line">
          {(ALL_VACANCIES_AVAILABLE ? ['ACTIVE', ...STATUSES, 'ALL'] : ['ACTIVE', 'OPEN', 'CALLING', 'ESCALATED']).map((s) => <TabsTrigger key={s} value={s}>{s === 'ACTIVE' ? 'Active' : s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()} <Badge tone="neutral" className="ml-1.5">{count(s)}</Badge></TabsTrigger>)}
        </TabsList>
      <TabsContent value={status} className="mt-5">
      <DataTable
        columns={columns}
        data={rows}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(v) => v.id}
        onRowClick={(v) => nav(`/vacancies/${v.id}`)}
        searchable
        searchPlaceholder="Search vacancies…"
        exportName="vacancies"
        exportTitle="Vacancies"
        initialSort={[{ id: 'startAt', desc: false }]}
        rowClassName={(v) => (v.status === 'ESCALATED' || v.priority === 'CRITICAL' ? 'bg-destructive/5' : undefined)}
        caption="Vacancies"
        toolbar={
          <>
            <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
            <FilterSelect label="Priority" value={priority} onChange={setPriority} options={['CRITICAL', 'HIGH', 'NORMAL', 'LOW'].map((p) => ({ value: p, label: p }))} />
          </>
        }
      />
      </TabsContent></Tabs>
      <VacancyForm open={createOpen} onOpenChange={setCreateOpen} onCreated={(id) => nav(`/vacancies/${encodeURIComponent(id)}`)} />
    </div>
  );
}
