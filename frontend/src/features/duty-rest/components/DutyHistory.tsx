import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable, DateRangePicker, EmptyState, StatusBadge, presetRange } from '@/components/common';
import { useApiList } from '@/lib/api/hooks';
import { normalizeDutyDay, type DutyDay as Day } from '../history';
import { fmtDate, fmtMinutes } from '@/lib/format';

/** What the compliance service recorded at the time, not a recalculation. */
export function DutyHistory({ employeeId }: { employeeId: string }) {
  const [range, setRange] = useState(() => presetRange(30));
  const q = useApiList<Day>(['duty-rest', 'history', employeeId], 'dutyRest.history', { params: { id: employeeId }, map: normalizeDutyDay });
  // The API takes no dates. Rows without a date stay visible, so nothing is hidden silently.
  const rows = useMemo(() => q.data?.filter((d) => !d.date || (d.date >= range.from && d.date <= range.to)), [q.data, range]);
  const columns = useMemo<ColumnDef<Day, unknown>[]>(() => [
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: 'dutyMinutes', header: 'Duty', cell: ({ getValue }) => fmtMinutes(getValue() as number | null), meta: { className: 'tabular' } },
    { accessorKey: 'restMinutes', header: 'Rest', cell: ({ getValue }) => fmtMinutes(getValue() as number | null), meta: { className: 'tabular' } },
    { accessorKey: 'state', header: 'Decision', cell: ({ getValue }) => <StatusBadge status={(getValue() as string) || 'UNKNOWN'} /> },
    { accessorKey: 'ruleVersion', header: 'Rule version', cell: ({ getValue }) => <span className="font-mono text-xs">{(getValue() as string) || '—'}</span> },
    { accessorKey: 'note', header: 'Note', cell: ({ getValue }) => (getValue() as string) || '—' },
  ], []);
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Duty and rest history</h2>
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} exportName={`duty-rest-${employeeId}`} exportPermission="reports:export" caption="Duty and rest history"
        initialSort={[{ id: 'date', desc: true }]} empty={<EmptyState title="No duty or rest recorded in this period" compact />} toolbar={<DateRangePicker value={range} onChange={setRange} presets={[7, 28, 90]} />} />
    </section>
  );
}
