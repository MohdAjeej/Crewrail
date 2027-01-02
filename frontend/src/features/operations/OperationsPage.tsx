import { Action, ContractPanel, liveContract } from '@/features/common/ContractPanel';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Clock, RadioTower, TrainFront, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Can, DataTable, EmptyState, FilterSelect, StatusBadge } from '@/components/common';
import { trainRoute, useTerminalName, useTrains } from '@/features/master-data/api';
import { fmtDayTime, fmtMinutes } from '@/lib/format';
import { titleCase } from '@/lib/utils';
import type { Train, TrainStatus } from '@/types/domain';
import { RegisterForm } from '../register/RegisterForm';
import { RegisterTabs } from '../register/RegisterTabs';
import { OPERATIONAL_EVENTS } from './config';

const STATUSES: TrainStatus[] = ['SCHEDULED', 'RUNNING', 'DELAYED', 'CANCELLED', 'COMPLETED'];
const ACTIONS = [
  { type: 'ARRIVAL', label: 'Arrival', icon: <TrainFront /> },
  { type: 'DELAY', label: 'Delay', icon: <Clock /> },
  { type: 'CANCELLATION', label: 'Cancel', icon: <XCircle /> },
];

function TrainBoard() {
  const q = useTrains();
  const termName = useTerminalName();
  const [status, setStatus] = useState('');
  const [preset, setPreset] = useState<Record<string, unknown> | null>(null);
  const rows = useMemo(() => q.data?.filter((t) => !status || t.status === status), [q.data, status]);
  const columns = useMemo<ColumnDef<Train, unknown>[]>(() => [
    { accessorKey: 'number', header: 'Train', cell: ({ row: { original: t } }) => <span className="font-medium">{t.number} <span className="text-xs text-muted-foreground">{t.symbol}</span></span> },
    { id: 'route', accessorFn: (t) => trainRoute(t, termName), header: 'Route' },
    { accessorKey: 'departureAt', header: 'Scheduled departure', cell: ({ getValue }) => fmtDayTime(getValue() as string) },
    { accessorKey: 'arrivalAt', header: 'Scheduled arrival', cell: ({ getValue }) => fmtDayTime(getValue() as string) },
    { accessorKey: 'delayMinutes', header: 'Delay', cell: ({ getValue }) => (getValue() ? <span className="font-semibold text-warning">{fmtMinutes(getValue() as number)}</span> : '—') },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { id: 'record', header: () => <span className="sr-only">Record an event</span>, enableSorting: false, cell: ({ row: { original: t } }) => !['CANCELLED', 'COMPLETED'].includes(t.status) && (
      <Can permission="ops:write"><div className="flex gap-1">{ACTIONS.map((a) => (
        <Button key={a.type} size="sm" variant="outline" className="h-7" endpoint="ops.events.create" aria-label={`${a.label}: train ${t.number}`}
          onClick={() => setPreset({ type: a.type, trainId: t.id, occurredAt: new Date().toISOString(), severity: a.type === 'ARRIVAL' ? 'LOW' : 'HIGH' })}>{a.icon}{a.label}</Button>
      ))}</div></Can>
    ) },
  ], [termName]);
  return (
    <>
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(t) => t.id} searchable searchPlaceholder="Search trains…" exportName="train-status" caption="Train status"
        initialSort={[{ id: 'departureAt', desc: false }]} empty={<EmptyState title="No trains" compact />}
        toolbar={<FilterSelect label="Status" value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: titleCase(s) }))} />} />
      {liveContract ? (preset && <Action id="ops.events.create" preset={{ trainId: String(preset.trainId), eventType: preset.type === 'DELAY' ? 'TRAIN_DELAY' : String(preset.type) }} onClose={() => setPreset(null)} />) : <RegisterForm config={OPERATIONAL_EVENTS} open={!!preset} preset={preset ?? undefined} onOpenChange={(o) => !o && setPreset(null)} title="Record train event" />}
    </>
  );
}

export function OperationsPage() {
  return (
    <RegisterTabs title="Operational updates" description="Record what happens on the railway and see which crews and assignments it affects." icon={<RadioTower />} base="/operations"
      tabs={[liveContract ? { slug: 'events', label: 'Events', content: <ContractPanel name="events" /> } : { slug: 'events', label: 'Events', register: OPERATIONAL_EVENTS }, { slug: 'trains', label: 'Train status', content: <TrainBoard /> }]} />
  );
}
