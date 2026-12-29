import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, History, Printer, Settings2, UserMinus, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Can, ConfirmDialog, DataTable, EmptyState, ErrorState, MockBadge, PageHeader, QueryState, StatusBadge, TableSkeleton, Timeline } from '@/components/common';
import { endpointAvailable } from '@/lib/api/client';
import { useLiveEvent } from '@/lib/realtime';
import { useOnline } from '@/hooks';
import { usePermission } from '@/lib/auth/store';
import { fmtDateTime, fmtDayTime, fmtNumber, fmtRelative, isoToLocalInput, localInputToIso } from '@/lib/format';
import type { Board, BoardMember } from '@/types/domain';
import { useBoard, useBoardHistory, useBoardSnapshot, useRemoveBoardMember } from '../api';
import { AddMemberDialog } from '../components/AddMemberDialog';
import { BoardForm, ORDERING_LABEL } from '../components/BoardForm';

function memberColumns(opts: { onRemove?: (m: BoardMember) => void }): ColumnDef<BoardMember, unknown>[] {
  const cols: ColumnDef<BoardMember, unknown>[] = [
    { accessorKey: 'position', header: '#', meta: { className: 'w-12 tabular font-semibold' } },
    { id: 'employee', accessorFn: (m) => `${m.name} ${m.number}`, header: 'Employee', cell: ({ row: { original: m } }) => <Link to={`/employees/${m.employeeId}`} className="hover:underline" onClick={(e) => e.stopPropagation()}><p className="font-medium">{m.name}</p><p className="text-xs text-muted-foreground">{m.number}</p></Link> },
    { accessorKey: 'craft', header: 'Classification' },
    { accessorKey: 'terminalName', header: 'Terminal', cell: ({ getValue }) => (getValue() as string) ?? '—' },
    { accessorKey: 'availability', header: 'Availability', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'restStatus', header: 'Rest', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'qualificationStatus', header: 'Qualifications', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { accessorKey: 'mileage', header: 'Mileage', cell: ({ getValue }) => fmtNumber(getValue() as number), meta: { className: 'text-right tabular' } },
    { accessorKey: 'overtimeHours', header: 'OT (h)', cell: ({ getValue }) => fmtNumber(getValue() as number, { maximumFractionDigits: 1 }), meta: { className: 'text-right tabular' } },
    { accessorKey: 'availableAt', header: 'Available at', cell: ({ getValue }) => fmtDayTime(getValue() as string | null) },
    { accessorKey: 'lastAssignment', header: 'Last assignment', cell: ({ getValue }) => <span className="text-xs">{(getValue() as string) ?? '—'}</span> },
  ];
  if (opts.onRemove)
    cols.push({
      id: 'remove', header: () => <span className="sr-only">Remove</span>, enableSorting: false, meta: { className: 'w-10' },
      cell: ({ row }) => <Button variant="ghost" size="icon-sm" aria-label={`Remove ${row.original.name}`} onClick={(e) => { e.stopPropagation(); opts.onRemove!(row.original); }}><UserMinus /></Button>,
    });
  return cols;
}

export function BoardDetailPage() {
  const { id = '' } = useParams();
  const q = useBoard(id, 60_000);
  useLiveEvent('board.updated', (e) => { if ((e.data as { boardId?: string } | undefined)?.boardId === id) void q.refetch(); });
  const canWrite = usePermission('boards:write');
  const online = useOnline();
  const remove = useRemoveBoardMember();
  const [addOpen, setAddOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [removing, setRemoving] = useState<BoardMember | null>(null);
  const columns = useMemo(() => memberColumns({ onRemove: canWrite && online && endpointAvailable('boards.removeMember') ? setRemoving : undefined }), [canWrite, online]);

  if (q.isLoading) return <TableSkeleton rows={10} cols={8} />;
  if (q.isError || !q.data) return <ErrorState error={q.error ?? new Error('Board not found')} onRetry={() => q.refetch()} />;
  const b = q.data;

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2 print:hidden"><Link to="/boards"><ArrowLeft /> Crew boards</Link></Button>
      <PageHeader
        title={b.name}
        description={`${b.terminalName ?? b.terminalId}${b.craft ? ` · ${b.craft}` : ''}`}
        icon={<Badge tone="navy" className="h-auto px-2 py-1">{b.type === 'UNKNOWN' ? 'Board' : b.type.replace('_', ' ')}</Badge>}
        sources={['boards.get']}
        meta={<span>{ORDERING_LABEL[b.ordering]} ordering {b.updatedAt ? ` · updated ${fmtRelative(b.updatedAt)}` : ''}</span>}
        actions={
          <div className="flex gap-2 print:hidden">
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer /> Print</Button>
            <Can permission="boards:write"><Button variant="outline" size="sm" endpoint="boards.update" onClick={() => setConfigOpen(true)}><Settings2 /> Configure</Button></Can>
            <Can permission="boards:write"><Button size="sm" onClick={() => setAddOpen(true)} disabled={!online} title={online ? undefined : 'Unavailable offline'}><UserPlus /> Add employee</Button></Can>
          </div>
        }
      />
      <Tabs defaultValue="members">
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="members">Members ({b.members.length})</TabsTrigger>
          <TabsTrigger value="history">Ordering history</TabsTrigger>
          <TabsTrigger value="snapshot">Historical view</TabsTrigger>
        </TabsList>
        <TabsContent value="members">
          <DataTable
            columns={columns}
            data={b.members}
            getRowId={(m) => m.employeeId}
            searchable
            searchPlaceholder="Search members…"
            exportName={`board-${b.id}`}
            exportTitle={b.name}
            initialSort={[{ id: 'position', desc: false }]}
            pageSize={50}
            rowClassName={(m) => (m.restStatus === 'HARD_STOP' || m.qualificationStatus === 'EXPIRED' ? 'bg-destructive/5' : undefined)}
            caption={`${b.name} members in board order`}
            empty={<EmptyState title="No members on this board" description={canWrite ? 'Add employees to start the board.' : undefined} compact />}
          />
          <p className="mt-2 text-xs text-muted-foreground">Board order, rest status and qualification status are provided by the backend; the UI does not re-order members.</p>
        </TabsContent>
        <TabsContent value="history"><HistoryPanel id={b.id} /></TabsContent>
        <TabsContent value="snapshot"><SnapshotPanel board={b} /></TabsContent>
      </Tabs>
      <AddMemberDialog board={b} open={addOpen} onOpenChange={setAddOpen} />
      <BoardForm open={configOpen} onOpenChange={setConfigOpen} board={b} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? ''} from the board?`}
        description="Members below will move up one position. This change is audited."
        confirmLabel="Remove"
        destructive
        requireReason
        loading={remove.isPending}
        onConfirm={async ({ reason }) => { await remove.mutateAsync({ params: { id: b.id, employeeId: removing!.employeeId }, query: { reason } }); setRemoving(null); }}
      />
    </div>
  );
}

function HistoryPanel({ id }: { id: string }) {
  const q = useBoardHistory(id);
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0"><History className="h-4 w-4" /><CardTitle>Ordering history</CardTitle><MockBadge sources={['boards.history']} /></CardHeader>
      <CardContent>
        <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No ordering changes recorded" compact />}>
          {(rows) => (
            <Timeline
              items={rows.slice(0, 100).map((h, i) => ({
                id: `${h.at}-${i}`,
                tone: h.to == null ? 'danger' : h.from == null ? 'success' : 'info',
                title: <><span className="font-medium">{h.employeeName}</span> {h.from == null ? `added at #${h.to}` : h.to == null ? `removed from #${h.from}` : `moved #${h.from} → #${h.to}`}</>,
                time: fmtDateTime(h.at),
                body: <span className="text-xs text-muted-foreground">{h.reason} · {h.actor}</span>,
              }))}
            />
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}

function SnapshotPanel({ board }: { board: Board }) {
  const [at, setAt] = useState(() => isoToLocalInput(new Date(Date.now() - 24 * 3600_000).toISOString()));
  const [applied, setApplied] = useState('');
  const q = useBoardSnapshot(board.id, applied);
  const columns = useMemo(() => memberColumns({}), []);
  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Show board as of</span>
            <Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="w-56" />
          </label>
          <Button endpoint="boards.snapshot" onClick={() => setApplied(localInputToIso(at))} disabled={!at}>View snapshot</Button>
          <MockBadge sources={['boards.snapshot']} />
          <p className="basis-full text-xs text-muted-foreground">Read-only reconstruction from the backend’s board history (America/Toronto).</p>
        </CardContent>
      </Card>
      {applied && (
        q.isLoading ? <TableSkeleton rows={8} cols={6} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
          <DataTable columns={columns} data={q.data?.members} getRowId={(m) => m.employeeId} initialSort={[{ id: 'position', desc: false }]} pageSize={50} caption={`Board snapshot at ${fmtDateTime(applied)}`} exportName={`board-${board.id}-snapshot`} />
        )
      )}
    </div>
  );
}

