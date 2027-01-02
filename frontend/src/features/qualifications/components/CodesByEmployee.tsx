import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, FilterSelect, KpiCard } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { usePermission } from '@/lib/auth/store';
import type { Employee } from '@/types/domain';
import { EditCodesDialog } from './EditCodesDialog';

/** Who holds which qualification, from the codes the backend returns with each employee. */
export function CodesByEmployee() {
  const q = useEmployees();
  const canWrite = usePermission('qualifications:write');
  const [code, setCode] = useState('');
  const [holding, setHolding] = useState('');
  const [craft, setCraft] = useState('');
  const [editing, setEditing] = useState<Employee | null>(null);
  const all = useMemo(() => q.data ?? [], [q.data]);
  const codes = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of all) for (const c of new Set(e.qualifications)) m.set(c, (m.get(c) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [all]);
  const crafts = useMemo(() => [...new Set(all.map((e) => e.craft).filter(Boolean))].sort(), [all]);
  const rows = useMemo(() => all.filter((e) => (!craft || e.craft === craft) && (!code || e.qualifications.includes(code) !== (holding === 'missing')) && (code || holding !== 'missing' || !e.qualifications.length)), [all, code, holding, craft]);
  const columns = useMemo<ColumnDef<Employee, unknown>[]>(() => [
    { accessorKey: 'name', header: 'Employee', cell: ({ row: { original: e } }) => <Link className="font-medium hover:underline" to={`/employees/${encodeURIComponent(e.id)}`}>{e.name}</Link> },
    { accessorKey: 'number', header: 'Number', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'craft', header: 'Classification', cell: ({ getValue }) => (getValue() as string) || '—' },
    { id: 'qualifications', accessorFn: (e) => e.qualifications.join('; '), header: 'Qualifications', cell: ({ row: { original: e } }) => (e.qualifications.length ? <div className="flex flex-wrap gap-1">{e.qualifications.map((c) => <Badge key={c} tone="outline">{c}</Badge>)}</div> : <span className="text-xs text-muted-foreground">None on file</span>) },
    ...(canWrite ? [{ id: 'edit', header: () => <span className="sr-only">Edit</span>, enableSorting: false, meta: { className: 'w-10' }, cell: ({ row: { original: e } }) => <Button variant="ghost" size="icon-sm" aria-label={`Edit qualifications of ${e.name}`} onClick={() => setEditing(e)}><Pencil /></Button> } as ColumnDef<Employee, unknown>] : []),
  ], [canWrite]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <KpiCard label="Employees with qualifications" value={all.filter((e) => e.qualifications.length).length} tone="success" loading={q.isLoading} error={q.isError} />
        <KpiCard label="None on file" value={all.filter((e) => !e.qualifications.length).length} tone="warning" loading={q.isLoading} error={q.isError} />
        <KpiCard label="Different qualifications held" value={codes.length} loading={q.isLoading} error={q.isError} />
      </div>
      <DataTable
        columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(e) => e.id}
        searchable searchPlaceholder="Search employee or code…" exportName="employee-qualifications" exportTitle="Employee qualifications" exportPermission="reports:export"
        initialSort={[{ id: 'name', desc: false }]} caption="Qualifications by employee"
        toolbar={<>
          <FilterSelect label="Qualification" value={code} onChange={setCode} options={codes.map(([c, n]) => ({ value: c, label: `${c} (${n})` }))} />
          <FilterSelect label="Show" value={holding} onChange={setHolding} allLabel={null} options={[{ value: '', label: code ? 'Employees who hold it' : 'All employees' }, { value: 'missing', label: code ? 'Employees who lack it' : 'None on file' }]} />
          <FilterSelect label="Classification" value={craft} onChange={setCraft} options={crafts.map((c) => ({ value: c, label: c }))} />
        </>}
      />
      <EditCodesDialog employee={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
