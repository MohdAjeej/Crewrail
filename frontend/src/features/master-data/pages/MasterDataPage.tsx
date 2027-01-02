import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Clock, Database, MoreHorizontal, Pencil, Plus, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Can, ConfirmDialog, DataTable, Field, PageHeader } from '@/components/common';
import { usePermission } from '@/lib/auth/store';
import type { Train } from '@/types/domain';
import { endpointAvailable } from '@/lib/api/client';
import { masterIds, useMasterList, useSaveMaster, useTerminalName, type EntityMap } from '../api';
import { ENTITY_CONFIG, ENTITY_ORDER, ENTITY_SLUG, slugToEntity, type EntityKey } from '../config';
import { EntityForm } from '../components/EntityForm';
import { toast } from 'sonner';

export function MasterDataPage() {
  const { entity: slug } = useParams();
  const nav = useNavigate();
  const entity = slugToEntity(slug);
  return (
    <div className="space-y-5">
      <PageHeader title="Master data" description="Reference data that drives boards, scheduling and calling." icon={<Database />} />
      <Tabs value={entity} onValueChange={(v) => nav(`/master/${ENTITY_SLUG[v as EntityKey]}`)}>
        <div className="overflow-x-auto overflow-y-hidden">
          <TabsList variant="line">
            {ENTITY_ORDER.map((k) => (
              <TabsTrigger key={k} value={k} className="gap-1.5 [&_svg]:h-4 [&_svg]:w-4">{ENTITY_CONFIG[k].icon}{ENTITY_CONFIG[k].label}</TabsTrigger>
            ))}
          </TabsList>
        </div>
      <TabsContent value={entity} className="mt-5">
      <EntityTable key={entity} entity={entity} />
      </TabsContent></Tabs>
    </div>
  );
}

function EntityTable<E extends EntityKey>({ entity }: { entity: E }) {
  const cfg = ENTITY_CONFIG[entity];
  const q = useMasterList(entity);
  const termName = useTerminalName();
  const canWrite = usePermission('masterdata:write') && endpointAvailable(masterIds.updateId[entity]);
  const [editing, setEditing] = useState<EntityMap[E] | undefined>();
  const [formOpen, setFormOpen] = useState(false);
  const [delayFor, setDelayFor] = useState<Train | null>(null);
  const [cancelFor, setCancelFor] = useState<Train | null>(null);

  const columns = useMemo<ColumnDef<EntityMap[E], unknown>[]>(() => {
    const base = (cfg.columns as (c: { termName: typeof termName }) => ColumnDef<EntityMap[E], unknown>[])({ termName });
    if (!canWrite) return base;
    return [
      ...base,
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        meta: { className: 'w-10 text-right' },
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${(row.original as { name?: string; number?: string }).name ?? (row.original as { number?: string }).number}`} onClick={(e) => e.stopPropagation()}><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={() => { setEditing(row.original); setFormOpen(true); }}><Pencil /> Edit</DropdownMenuItem>
              {entity === 'trains' && (row.original as Train).status !== 'CANCELLED' && (
                <>
                  <DropdownMenuItem onSelect={() => setDelayFor(row.original as Train)}><Clock /> Record delay</DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onSelect={() => setCancelFor(row.original as Train)}><XCircle /> Cancel train</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ];
  }, [cfg, termName, canWrite, entity]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{cfg.description}</p>
      </div>
      <DataTable
        columns={columns}
        data={q.data as EntityMap[E][] | undefined}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(r) => (r as { id: string }).id}
        onRowClick={canWrite ? (r) => { setEditing(r); setFormOpen(true); } : undefined}
        searchable
        searchPlaceholder={`Search ${cfg.label.toLowerCase()}…`}
        exportName={`master-${ENTITY_SLUG[entity]}`}
        exportTitle={cfg.label}
        caption={cfg.label}
        actions={<Can permission="masterdata:write"><Button size="sm" endpoint={masterIds.createId[entity]} onClick={() => { setEditing(undefined); setFormOpen(true); }}><Plus /> Add {cfg.singular.toLowerCase()}</Button></Can>}
      />
      <EntityForm entity={entity} open={formOpen} onOpenChange={setFormOpen} record={editing} />
      {entity === 'trains' && <TrainActions delayFor={delayFor} setDelayFor={setDelayFor} cancelFor={cancelFor} setCancelFor={setCancelFor} />}
    </>
  );
}

function TrainActions({ delayFor, setDelayFor, cancelFor, setCancelFor }: { delayFor: Train | null; setDelayFor: (t: Train | null) => void; cancelFor: Train | null; setCancelFor: (t: Train | null) => void }) {
  const save = useSaveMaster('trains');
  const [minutes, setMinutes] = useState('30');
  const mins = Number(minutes);
  return (
    <>
      <ConfirmDialog
        open={!!delayFor}
        onOpenChange={(o) => !o && setDelayFor(null)}
        title={`Record delay — ${delayFor?.number ?? ''}`}
        description="Downstream assignments and duty projections are recalculated by the backend."
        confirmLabel="Record delay"
        requireReason
        loading={save.isPending}
        onConfirm={async ({ reason }) => {
          if (!Number.isFinite(mins) || mins < 1) { toast.error('Enter a delay of at least 1 minute'); return; }
          await save.mutateAsync({ id: delayFor!.id, values: { delayMinutes: mins, status: 'DELAYED', cancellationReason: undefined, ...({ reason } as object) } });
          toast.success(`Delay of ${mins} min recorded for ${delayFor!.number}`);
          setDelayFor(null);
        }}
      >
        <Field label="Delay (minutes)" required htmlFor="delay-min">
          <Input id="delay-min" type="number" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={!!cancelFor}
        onOpenChange={(o) => !o && setCancelFor(null)}
        title={`Cancel train ${cancelFor?.number ?? ''}?`}
        description="Crew assigned to this train will need to be released or reassigned. This is recorded in the audit log."
        confirmLabel="Cancel train"
        destructive
        requireReason
        loading={save.isPending}
        onConfirm={async ({ reason }) => {
          await save.mutateAsync({ id: cancelFor!.id, values: { status: 'CANCELLED', cancellationReason: reason } });
          toast.success(`Train ${cancelFor!.number} cancelled`);
          setCancelFor(null);
        }}
      />
    </>
  );
}
