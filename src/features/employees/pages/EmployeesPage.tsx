import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Upload, UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/misc';
import { Can, DataTable, FilterSelect, KpiCard, Masked, PageHeader, StatusBadge } from '@/components/common';
import { useTerminalName, useTerminals } from '@/features/master-data/api';
import { usePermission } from '@/lib/auth/store';
import { useUiStore } from '@/stores/ui';
import { fmtDate } from '@/lib/format';
import { maskEmail } from '@/lib/utils';
import { CRAFTS } from '@/lib/constants';
import type { Employee } from '@/types/domain';
import { useEmployees } from '../api';
import { EmployeeForm } from '../components/EmployeeForm';
import { ImportDialog } from '../components/ImportDialog';

export function EmployeesPage() {
  const nav = useNavigate();
  const q = useEmployees();
  const terminals = useTerminals();
  const termName = useTerminalName();
  const terminalId = useUiStore((s) => s.terminalId);
  const canPii = usePermission('pii:view');
  const [craft, setCraft] = useState('');
  const [status, setStatus] = useState('');
  const [availability, setAvailability] = useState('');
  const [term, setTerm] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const activeTerminal = term || terminalId;

  // Rows cannot be matched to a terminal when the backend sends none, so the filter must not hide them.
  const hasTerminals = useMemo(() => (q.data ?? []).some((e) => e.homeTerminalId), [q.data]);
  const rows = useMemo(
    () => (q.data ?? []).filter((e) => (!craft || e.craft === craft) && (!status || e.status === status) && (!availability || e.availability === availability) && (!activeTerminal || !hasTerminals || e.homeTerminalId === activeTerminal)),
    [q.data, craft, status, availability, activeTerminal, hasTerminals],
  );
  const counts = useMemo(() => {
    const all = q.data ?? [];
    // A count over data the backend did not send would read as zero.
    const status = all.some((e) => e.status !== 'UNKNOWN');
    const availability = all.some((e) => e.availability !== 'UNKNOWN');
    return {
      total: all.length,
      active: status ? all.filter((e) => e.status === 'ACTIVE').length : '—',
      available: availability ? all.filter((e) => e.availability === 'AVAILABLE').length : '—',
      leave: status || availability ? all.filter((e) => e.status === 'ON_LEAVE' || e.availability === 'ON_LEAVE').length : '—',
    };
  }, [q.data]);

  const columns = useMemo<ColumnDef<Employee, unknown>[]>(
    () => [
      {
        id: 'name',
        accessorFn: (e) => `${e.name} ${e.number}`,
        header: 'Employee',
        cell: ({ row: { original: e } }) => (
          <div className="flex items-center gap-3">
            <Avatar name={e.name} className="h-8 w-8 text-xs" />
            <div className="min-w-0">
              <p className="truncate font-medium">{e.name}</p>
              <p className="text-xs text-muted-foreground">{e.number}</p>
            </div>
          </div>
        ),
      },
      { accessorKey: 'craft', header: 'Classification' },
      { id: 'terminal', accessorFn: (e) => e.homeTerminalName ?? termName(e.homeTerminalId), header: 'Home terminal' },
      { accessorKey: 'seniorityRank', header: 'Rank', cell: ({ getValue }) => (getValue() as number | null) ?? '—', meta: { className: 'text-right tabular' } },
      { accessorKey: 'seniorityDate', header: 'Seniority date', cell: ({ getValue }) => fmtDate(getValue() as string) },
      { id: 'email', accessorFn: (e) => e.email ?? '', header: 'Email', cell: ({ row }) => <Masked value={row.original.email} mask={maskEmail} canView={canPii} />, enableSorting: false },
      { accessorKey: 'availability', header: 'Availability', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
      { id: 'quals', accessorFn: (e) => e.qualifications.length, header: 'Quals', meta: { className: 'text-right tabular' } },
    ],
    [termName, canPii],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employees"
        description="Employee directory, profiles and effective-dated history."
        icon={<Users />}
        sources={['employees.list']}
        actions={
          <>
            <Can permission="employees:import"><Button variant="outline" onClick={() => setImportOpen(true)}><Upload /> Import</Button></Can>
            <Can permission="employees:write"><Button onClick={() => setFormOpen(true)}><UserPlus /> Add employee</Button></Can>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Employees" value={counts.total} loading={q.isLoading} error={q.isError} tone="primary" />
        <KpiCard label="Active" value={counts.active} loading={q.isLoading} error={q.isError} tone="success" />
        <KpiCard label="Available now" value={counts.available} loading={q.isLoading} error={q.isError} tone="cyan" />
        <KpiCard label="On leave" value={counts.leave} loading={q.isLoading} error={q.isError} tone="warning" />
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(e) => e.id}
        onRowClick={(e) => nav(`/employees/${e.id}`)}
        searchable
        searchPlaceholder="Search name or employee ID…"
        exportName="employees"
        exportTitle="Employee directory"
        exportColumns={[
          { key: 'number', label: 'Employee ID' }, { key: 'name', label: 'Name' }, { key: 'craft', label: 'Classification' },
          { key: 'homeTerminalId', label: 'Home terminal' }, { key: 'seniorityDate', label: 'Seniority date' }, { key: 'seniorityRank', label: 'Rank' },
          { key: 'status', label: 'Status' }, { key: 'availability', label: 'Availability' },
          ...(canPii ? [{ key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }] : []),
        ]}
        exportPermission="employees:read"
        initialSort={[{ id: 'seniorityRank', desc: false }]}
        virtualize={rows.length > 200}
        caption="Employee directory"
        toolbar={
          <>
            <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
            <FilterSelect label="Classification" value={craft} onChange={setCraft} options={CRAFTS.map((c) => ({ value: c, label: c }))} />
            <FilterSelect label="Availability" value={availability} onChange={setAvailability} options={['AVAILABLE', 'ON_DUTY', 'RESTING', 'ON_LEAVE', 'BOOKED_OFF', 'UNAVAILABLE'].map((s) => ({ value: s, label: s.replace('_', ' ') }))} />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE', 'TERMINATED'].map((s) => ({ value: s, label: s.replace('_', ' ') }))} />
          </>
        }
      />
      <EmployeeForm open={formOpen} onOpenChange={setFormOpen} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
