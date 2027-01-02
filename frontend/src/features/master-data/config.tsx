import type { ColumnDef } from '@tanstack/react-table';
import { Building2, Warehouse, TramFront, Briefcase, IdCard, Tags } from 'lucide-react';
import { StatusBadge } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { fmtDayTime, fmtMinutes } from '@/lib/format';
import { CRAFTS } from '@/lib/constants';
import type { EndpointId } from '@/lib/api/endpoints';
import type { ReactNode } from 'react';
import { trainRoute, type EntityMap } from './api';

export type EntityKey = keyof EntityMap;

export type FieldType = 'text' | 'number' | 'select' | 'multi' | 'time' | 'datetime' | 'switch' | 'textarea';
export type OptionSource = 'terminals' | 'trains' | 'positions' | 'qualifications' | 'crafts' | 'days' | 'jobTypes' | 'status' | 'trainStatus' | 'timezones';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  min?: number;
  options?: OptionSource;
  hint?: string;
  full?: boolean;
  /** Field cannot change after creation (natural key). */
  immutable?: boolean;
}

export interface EntityConfig<E extends EntityKey = EntityKey> {
  key: E;
  label: string;
  singular: string;
  description: string;
  icon: ReactNode;
  listId: EndpointId;
  columns: (ctx: { termName: (id?: string | null) => string }) => ColumnDef<EntityMap[E], unknown>[];
  fields: FieldDef[];
  defaults: Partial<EntityMap[E]>;
  /** Fields the backend's contract accepts. The others stay visible but disabled when the contract is used. */
  contractFields?: string[];
}

export const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const chips = (v: string[] = []) => (
  <div className="flex max-w-[260px] flex-wrap gap-1">{v.slice(0, 4).map((x) => <Badge key={x} tone="outline" className="text-[10px]">{x}</Badge>)}{v.length > 4 && <span className="text-xs text-muted-foreground">+{v.length - 4}</span>}</div>
);
const statusCol = { accessorKey: 'status', header: 'Status', cell: ({ getValue }: { getValue: () => unknown }) => <StatusBadge status={getValue() as string} /> };

export const ENTITY_CONFIG: { [K in EntityKey]: EntityConfig<K> } = {
  terminals: {
    key: 'terminals', label: 'Terminals', singular: 'Terminal', icon: <Building2 />, listId: 'terminals.list',
    description: 'Crew change points and home terminals across the network.',
    columns: () => [
      { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'region', header: 'Region', cell: ({ getValue }) => (getValue() as string) ?? '—' },
      { accessorKey: 'timezone', header: 'Time zone', cell: ({ getValue }) => (getValue() as string) ?? '—' },
      { accessorKey: 'yardCount', header: 'Yards', meta: { className: 'text-right tabular' } },
      { accessorKey: 'employeeCount', header: 'Employees', meta: { className: 'text-right tabular' } },
      statusCol,
    ],
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true, hint: 'Short unique code, e.g. NB' },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'region', label: 'Region', type: 'text' },
      { key: 'timezone', label: 'Time zone', type: 'select', options: 'timezones' },
      { key: 'status', label: 'Status', type: 'select', options: 'status', required: true },
    ],
    defaults: { status: 'ACTIVE', timezone: 'America/Toronto' },
    contractFields: ['code', 'name'],
  },
  yards: {
    key: 'yards', label: 'Yards', singular: 'Yard', icon: <Warehouse />, listId: 'yards.list',
    description: 'Yards belonging to each terminal.',
    columns: ({ termName }) => [
      { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
      { accessorKey: 'name', header: 'Name' },
      { id: 'terminal', accessorFn: (y) => termName(y.terminalId), header: 'Terminal' },
      { accessorKey: 'tracks', header: 'Tracks', cell: ({ getValue }) => (getValue() as number | null) ?? '—', meta: { className: 'text-right tabular' } },
      statusCol,
    ],
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'terminalId', label: 'Terminal', type: 'select', options: 'terminals', required: true },
      { key: 'tracks', label: 'Tracks', type: 'number', min: 0, required: true },
      { key: 'status', label: 'Status', type: 'select', options: 'status', required: true },
    ],
    defaults: { status: 'ACTIVE', tracks: 1 },
    contractFields: ['code', 'name', 'terminalId'],
  },
  trains: {
    key: 'trains', label: 'Trains', singular: 'Train', icon: <TramFront />, listId: 'trains.list',
    description: 'Train schedules, required positions and qualifications, delays and cancellations.',
    columns: ({ termName }) => [
      { accessorKey: 'number', header: 'Train', cell: ({ row: { original: t } }) => <div><p className="font-semibold">{t.number}</p><p className="text-xs text-muted-foreground">{[t.symbol, t.name].filter(Boolean).join(' · ')}</p></div> },
      { id: 'route', accessorFn: (t) => trainRoute(t, termName), header: 'Route' },
      { accessorKey: 'departureAt', header: 'Departs', cell: ({ getValue }) => fmtDayTime(getValue() as string) },
      { accessorKey: 'arrivalAt', header: 'Arrives', cell: ({ getValue }) => fmtDayTime(getValue() as string) },
      { accessorKey: 'requiredPositions', header: 'Positions', cell: ({ getValue }) => chips(getValue() as string[]), enableSorting: false },
      { accessorKey: 'requiredQualifications', header: 'Qualifications', cell: ({ getValue }) => chips(getValue() as string[]), enableSorting: false },
      { accessorKey: 'delayMinutes', header: 'Delay', cell: ({ getValue }) => ((getValue() as number) ? <span className="font-medium text-warning">+{fmtMinutes(getValue() as number)}</span> : '—'), meta: { className: 'tabular' } },
      { accessorKey: 'status', header: 'Status', cell: ({ row: { original: t } }) => <div><StatusBadge status={t.status} />{t.cancellationReason && <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-muted-foreground" title={t.cancellationReason}>{t.cancellationReason}</p>}</div> },
    ],
    fields: [
      { key: 'number', label: 'Train number', type: 'text', required: true, immutable: true },
      { key: 'symbol', label: 'Symbol', type: 'text', required: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'originTerminalId', label: 'Origin terminal', type: 'select', options: 'terminals', required: true },
      { key: 'destinationTerminalId', label: 'Destination terminal', type: 'select', options: 'terminals', required: true },
      { key: 'departureAt', label: 'Departure', type: 'datetime', required: true },
      { key: 'arrivalAt', label: 'Arrival', type: 'datetime', required: true },
      { key: 'daysOfOperation', label: 'Days of operation', type: 'multi', options: 'days', full: true },
      { key: 'requiredPositions', label: 'Required positions', type: 'multi', options: 'positions', full: true },
      { key: 'requiredQualifications', label: 'Required qualifications', type: 'multi', options: 'qualifications', full: true },
      { key: 'status', label: 'Status', type: 'select', options: 'trainStatus', required: true },
    ],
    defaults: { status: 'SCHEDULED', delayMinutes: 0, daysOfOperation: ['MON', 'TUE', 'WED', 'THU', 'FRI'], requiredPositions: [], requiredQualifications: [] },
    contractFields: ['number', 'symbol', 'name', 'originTerminalId', 'destinationTerminalId', 'status'],
  },
  jobs: {
    key: 'jobs', label: 'Jobs', singular: 'Job', icon: <Briefcase />, listId: 'jobs.list',
    description: 'Road, yard, passenger and relief jobs that generate assignments.',
    columns: ({ termName }) => [
      { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'craft', header: 'Classification', cell: ({ getValue }) => (getValue() as string) || '—' },
      { accessorKey: 'type', header: 'Type', cell: ({ getValue }) => (getValue() === 'UNKNOWN' ? '—' : <Badge tone="outline">{(getValue() as string).replace('_', ' ')}</Badge>) },
      { id: 'terminal', accessorFn: (j) => termName(j.terminalId), header: 'Terminal' },
      { accessorKey: 'startTime', header: 'On duty', cell: ({ getValue }) => (getValue() as string) || '—', meta: { className: 'tabular' } },
      { accessorKey: 'durationMinutes', header: 'Duration', cell: ({ getValue }) => fmtMinutes(getValue() as number | null) },
      { accessorKey: 'positions', header: 'Positions', cell: ({ getValue }) => chips(getValue() as string[]), enableSorting: false },
      { accessorKey: 'requiredQualifications', header: 'Qualifications', cell: ({ getValue }) => chips(getValue() as string[]), enableSorting: false },
      statusCol,
    ],
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'craft', label: 'Classification', type: 'select', options: 'crafts', required: true },
      { key: 'type', label: 'Type', type: 'select', options: 'jobTypes', required: true },
      { key: 'terminalId', label: 'Terminal', type: 'select', options: 'terminals', required: true },
      { key: 'trainId', label: 'Train (optional)', type: 'select', options: 'trains' },
      { key: 'startTime', label: 'On-duty time (local)', type: 'time', required: true },
      { key: 'durationMinutes', label: 'Scheduled duration (minutes)', type: 'number', min: 1, required: true },
      { key: 'positions', label: 'Positions', type: 'multi', options: 'positions', full: true },
      { key: 'requiredQualifications', label: 'Required qualifications', type: 'multi', options: 'qualifications', full: true },
      { key: 'status', label: 'Status', type: 'select', options: 'status', required: true },
    ],
    defaults: { status: 'ACTIVE', type: 'ROAD', startTime: '06:00', durationMinutes: 480, positions: [], requiredQualifications: [] },
    contractFields: ['code', 'name', 'craft', 'terminalId', 'requiredQualifications'],
  },
  positions: {
    key: 'positions', label: 'Positions', singular: 'Position', icon: <IdCard />, listId: 'positions.list',
    description: 'Crew positions and the qualifications they require.',
    columns: () => [
      { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'craft', header: 'Classification' },
      { accessorKey: 'requiredQualifications', header: 'Required qualifications', cell: ({ getValue }) => chips(getValue() as string[]), enableSorting: false },
      statusCol,
    ],
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'craft', label: 'Classification', type: 'select', options: 'crafts', required: true },
      { key: 'requiredQualifications', label: 'Required qualifications', type: 'multi', options: 'qualifications', full: true },
      { key: 'status', label: 'Status', type: 'select', options: 'status', required: true },
    ],
    defaults: { status: 'ACTIVE', requiredQualifications: [] },
  },
  assignmentTypes: {
    key: 'assignmentTypes', label: 'Assignment types', singular: 'Assignment type', icon: <Tags />, listId: 'assignmentTypes.list',
    description: 'Regular, temporary, relief, deadhead and other assignment categories.',
    columns: () => [
      { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'description', header: 'Description', cell: ({ getValue }) => <span className="line-clamp-2 max-w-md text-muted-foreground">{getValue() as string}</span> },
      { accessorKey: 'countsAsDuty', header: 'Counts as duty', cell: ({ getValue }) => (getValue() == null ? '—' : getValue() ? 'Yes' : 'No') },
      statusCol,
    ],
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
      { key: 'countsAsDuty', label: 'Counts as on-duty time', type: 'switch', hint: 'How the backend duty service treats this type is configured in Business Rules.' },
      { key: 'status', label: 'Status', type: 'select', options: 'status', required: true },
    ],
    defaults: { status: 'ACTIVE', countsAsDuty: true, description: '' },
    contractFields: ['code', 'name', 'countsAsDuty'],
  },
};

export const ENTITY_ORDER: EntityKey[] = ['terminals', 'yards', 'trains', 'jobs', 'positions', 'assignmentTypes'];
export const ENTITY_SLUG: Record<EntityKey, string> = { terminals: 'terminals', yards: 'yards', trains: 'trains', jobs: 'jobs', positions: 'positions', assignmentTypes: 'assignment-types' };
export const slugToEntity = (slug?: string): EntityKey => (ENTITY_ORDER.find((k) => ENTITY_SLUG[k] === slug) ?? 'terminals');
export { CRAFTS };
