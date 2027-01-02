import { ContractPanel } from '@/features/common/ContractPanel';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Plug, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/misc';
import { CardsSkeleton, DataTable, EmptyState, ErrorState, PageHeader, StatusBadge } from '@/components/common';
import { usePermission } from '@/lib/auth/store';
import { fmtNumber, fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { FailedMessage } from '@/types/domain';
import { endpointAvailable } from '@/lib/api/client';
import { FileInterfaces } from '../components/FileInterfaces';
import { useFailedMessages, useIntegrations, useRetryMessage } from '../api';

/** The hub needs connector APIs the backend does not have yet; the file interfaces work without them. */
export function IntegrationsPage() {
  if (endpointAvailable('integrations.list')) return <Hub />;
  return (
    <div className="space-y-5">
      <PageHeader title="Integrations" description="Exchange HR, time and payroll data as files. Automatic connections are not available yet." icon={<Plug />} />
      <ContractPanel name="batches" />
      <FileInterfaces />
    </div>
  );
}

function Hub() {
  const q = useIntegrations();
  const failed = useFailedMessages();
  const retry = useRetryMessage();
  const canAdmin = usePermission('integrations:admin');
  const columns = useMemo<ColumnDef<FailedMessage, unknown>[]>(() => [
    { accessorKey: 'integration', header: 'Integration' },
    { accessorKey: 'reference', header: 'Reference', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'error', header: 'Error', cell: ({ getValue }) => <span className="text-xs text-destructive">{getValue() as string}</span> },
    { accessorKey: 'attempts', header: 'Attempts', meta: { className: 'tabular' } },
    { accessorKey: 'at', header: 'Failed', cell: ({ getValue }) => fmtRelative(getValue() as string) },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { id: 'retry', header: () => <span className="sr-only">Retry</span>, enableSorting: false, cell: ({ row: { original: m } }) => canAdmin && m.status === 'FAILED' ? <Button endpoint="integrations.retry" size="sm" variant="outline" className="h-7" disabled={retry.isPending} onClick={() => retry.mutate({ params: { id: m.id } })}><RotateCcw /> Retry</Button> : null },
  ], [canAdmin, retry]);
  return (
    <div className="space-y-5">
      <PageHeader title="Integration hub" description="Health, configuration and message flow for connected systems. Credentials are held in the backend secret store and are never shown here." icon={<Plug />} sources={['integrations.list']} />
      {q.isLoading ? <CardsSkeleton count={5} className="md:grid-cols-3" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState title="No integrations" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data.map((i) => (
            <Link key={i.key} to={`/integrations/${i.key.toLowerCase()}`} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className={cn('h-full group-hover:shadow-md', i.status === 'DEGRADED' && 'border-warning/50', i.status === 'DISCONNECTED' && 'border-destructive/50')}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2"><div><p className="font-semibold group-hover:text-primary">{i.name}</p><p className="text-sm text-muted-foreground">{i.description}</p></div><StatusBadge status={i.status} /></div>
                  <div className="space-y-1"><div className="flex justify-between text-xs"><span>Health</span><span className="tabular">{i.healthScore}%</span></div><Progress value={i.healthScore} label={`Health ${i.healthScore}%`} indicatorClassName={i.healthScore < 80 ? 'bg-warning' : undefined} /></div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-md bg-muted/60 p-1.5"><p className="font-semibold tabular">{fmtNumber(i.processed24h)}</p><p className="text-muted-foreground">processed</p></div>
                    <div className="rounded-md bg-muted/60 p-1.5"><p className="font-semibold tabular">{fmtNumber(i.rejected24h)}</p><p className="text-muted-foreground">rejected</p></div>
                    <div className="rounded-md bg-muted/60 p-1.5"><p className={cn('font-semibold tabular', i.errors24h > 0 && 'text-destructive')}>{fmtNumber(i.errors24h)}</p><p className="text-muted-foreground">errors</p></div>
                  </div>
                  <p className="text-xs text-muted-foreground">Last sync {i.lastSyncAt ? fmtRelative(i.lastSyncAt) : 'never'}{i.nextSyncAt ? ` · next ${fmtRelative(i.nextSyncAt)}` : ''} · 24h</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">File interfaces</h2>
        <FileInterfaces />
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Failed message queue</h2>
        <DataTable columns={columns} data={failed.data} loading={failed.isLoading} error={failed.error} onRetry={() => failed.refetch()} getRowId={(m) => m.id} searchable caption="Failed integration messages" empty={<EmptyState title="No failed messages" compact />} initialSort={[{ id: 'at', desc: true }]} />
      </section>
    </div>
  );
}
