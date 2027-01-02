import { ContractPanel } from '@/features/common/ContractPanel';
import { Button } from '@/components/ui/button';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { format, subDays } from 'date-fns';
import { History, Lock } from 'lucide-react';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { DataTable, DateRangePicker, DescriptionList, FilterSelect, PageHeader } from '@/components/common';
import { fmtDateTime } from '@/lib/format';
import type { AuditEvent } from '@/types/domain';
import { useAudit } from '../api';

const pretty = (v: unknown) => (v == null ? '—' : typeof v === 'object' ? JSON.stringify(v, null, 2) : String(v));

/** Read-only by design: there are no edit/delete affordances and the API exposes GET only. */
export function AuditLogPage() {
  const [range, setRange] = useState({ from: format(subDays(new Date(), 7), 'yyyy-MM-dd'), to: format(new Date(), 'yyyy-MM-dd') });
  const from = `${range.from}T00:00:00Z`;
  const to = `${range.to}T23:59:59Z`;
  const q = useAudit(from, to);
  const [type, setType] = useState('');
  const [actor, setActor] = useState('');
  const [sel, setSel] = useState<AuditEvent | null>(null);
  const types = useMemo(() => [...new Set((q.data ?? []).map((e) => e.eventType).filter(Boolean))].sort(), [q.data]);
  const actors = useMemo(() => [...new Set((q.data ?? []).map((e) => e.actor).filter(Boolean))].sort(), [q.data]);
  const rows = (q.data ?? []).filter((e) => (!type || e.eventType === type) && (!actor || e.actor === actor));
  const columns = useMemo<ColumnDef<AuditEvent, unknown>[]>(() => [
    { accessorKey: 'at', header: 'Time', cell: ({ getValue }) => <span className="whitespace-nowrap">{fmtDateTime(getValue() as string)}</span> },
    { accessorKey: 'eventType', header: 'Event', cell: ({ getValue }) => <code className="text-xs">{getValue() as string}</code> },
    { accessorKey: 'actor', header: 'Actor' },
    { id: 'entity', accessorFn: (e) => `${e.entityType ?? ''} ${e.entityId ?? ''}`, header: 'Entity', cell: ({ row: { original: e } }) => <span className="text-xs">{[e.entityType, e.entityId].filter(Boolean).join(' · ') || '—'}</span> },
    { accessorKey: 'employee', header: 'Employee', cell: ({ getValue }) => (getValue() as string) ?? '—' },
    { accessorKey: 'reason', header: 'Reason', cell: ({ row: { original: e } }) => <span className="line-clamp-1 max-w-xs text-xs">{e.reason ?? e.explanation ?? '—'}</span> },
  ], []);
  return (
    <div className="space-y-5">
      <PageHeader title="Audit log" description="Security-relevant and operational actions as recorded by the backend. Nothing can be changed here." icon={<History />} sources={['audit.search']} meta={<span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Lock className="h-3 w-3" /> Read-only</span>} />
      <ContractPanel name="audit" />
      {q.hasNextPage && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span role="status">Search, filters and exports cover loaded events only.</span>
          <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load more events</Button>
        </div>
      )}
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(e) => e.id} searchable exportName={`audit-${range.from}-${range.to}`} exportPermission="audit:read" caption="Audit events" initialSort={[{ id: 'at', desc: true }]} onRowClick={setSel} virtualize={rows.length > 200}
        toolbar={<><DateRangePicker value={range} onChange={setRange} /><FilterSelect label="Event" value={type} onChange={setType} options={types.map((t) => ({ value: t, label: t }))} /><FilterSelect label="Actor" value={actor} onChange={setActor} options={actors.map((a) => ({ value: a, label: a }))} /></>} />
      <Sheet open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <SheetContent className="w-full sm:max-w-lg">
          {sel && <>
            <SheetHeader><SheetTitle className="font-mono text-base">{sel.eventType || 'Audit event'}</SheetTitle><SheetDescription>{fmtDateTime(sel.at)} · {sel.id}</SheetDescription></SheetHeader>
            <SheetBody className="space-y-4">
              <DescriptionList columns={2} items={[
                { label: 'Actor', value: sel.actor || '—' }, { label: 'Approver', value: sel.approver ?? '—' },
                { label: 'Entity', value: [sel.entityType, sel.entityId].filter(Boolean).join(' · ') || '—' }, { label: 'Employee', value: sel.employee ?? '—' },
                { label: 'Rule version', value: sel.ruleVersion ?? '—' }, { label: 'Reason', value: sel.reason ?? '—' },
              ]} />
              {sel.explanation && <div><p className="mb-1 text-sm font-medium">Explanation</p><p className="text-sm">{sel.explanation}</p></div>}
              {sel.details != null && <div><p className="mb-1 text-sm font-medium">Details</p><pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-2 text-xs">{pretty(sel.details)}</pre></div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="mb-1 text-sm font-medium">Previous value</p><pre className="max-h-64 overflow-auto rounded-lg bg-muted p-2 text-xs">{pretty(sel.previousValue)}</pre></div>
                <div><p className="mb-1 text-sm font-medium">New value</p><pre className="max-h-64 overflow-auto rounded-lg bg-muted p-2 text-xs">{pretty(sel.newValue)}</pre></div>
              </div>
            </SheetBody>
          </>}
        </SheetContent>
      </Sheet>
    </div>
  );
}
