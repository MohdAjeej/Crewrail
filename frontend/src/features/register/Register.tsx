import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ConfirmDialog, DataTable, DescriptionList, EmptyState, FilterSelect, KpiCard, MockBadge, StatusBadge, Timeline } from '@/components/common';
import { useOnline } from '@/hooks';
import { hasPermission, useAuthStore, usePermission } from '@/lib/auth/store';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { titleCase } from '@/lib/utils';
import { RegisterForm } from './RegisterForm';
import { useFieldOptions, useRegister, useTransition } from './api';
import { expiryState } from './model';
import type { Option, RegisterConfig, RegisterField, RegisterRecord, Transition } from './types';

const EXPIRY_LABEL = { EXPIRED: 'Expired', EXPIRING: 'Expires soon', VALID: 'Valid' };

function text(f: RegisterField, v: unknown, options: Option[], record: RegisterRecord): string {
  if (f.type === 'switch') return v === true ? 'Yes' : v === false ? 'No' : '—';
  if (v === undefined || v === null || v === '') return '—';
  const label = (x: unknown) => options.find((o) => o.value === String(x))?.label ?? String(x);
  if (Array.isArray(v)) return v.length ? v.map(label).join(', ') : '—';
  if (f.type === 'date') return fmtDate(String(v));
  if (f.type === 'datetime') return fmtDateTime(String(v));
  // "employeeId" reads better as the name the backend sent next to it.
  const named = f.key.endsWith('Id') ? record[f.key.replace(/Id$/, 'Name')] : undefined;
  const shown = label(v);
  return shown === String(v) && typeof named === 'string' && named ? named : shown;
}

function Value({ f, record, options }: { f: RegisterField; record: RegisterRecord; options: Option[] }) {
  const v = record[f.key];
  const shown = text(f, v, options, record);
  const state = f.expiry ? expiryState(v) : null;
  if (state) return <span className="inline-flex flex-wrap items-center gap-1.5">{shown}{state !== 'VALID' && <StatusBadge status={state} label={EXPIRY_LABEL[state]} />}</span>;
  if (f.type === 'select' && f.options && v) return <Badge tone="outline">{shown}</Badge>;
  return <span className={f.type === 'textarea' ? 'whitespace-pre-line' : undefined}>{shown}</span>;
}

/** List, filters, entry form, detail panel, status steps and history for one kind of record. */
export function Register({ config, query, canCreate = true }: { config: RegisterConfig; query?: Record<string, string>; canCreate?: boolean }) {
  const q = useRegister(config.key, query);
  const options = useFieldOptions(config.fields);
  const canWrite = usePermission(config.write);
  const canAdd = usePermission(config.create ?? config.write) && canCreate;
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<{ open: boolean; record?: RegisterRecord }>({ open: false });
  const rows = useMemo(() => q.data?.filter((r) => Object.entries(filters).every(([k, v]) => !v || (Array.isArray(r[k]) ? (r[k] as unknown[]).includes(v) : String(r[k] ?? '') === v))), [q.data, filters]);
  const record = q.data?.find((r) => r.id === selected);
  const statuses = useMemo(() => [...new Set([...Object.keys(config.transitions ?? {}), ...Object.values(config.transitions ?? {}).flat().map((t) => t.to)])], [config.transitions]);
  const noun = config.singular.toLowerCase();

  const optionKey = JSON.stringify(options);
  const columns = useMemo<ColumnDef<RegisterRecord, unknown>[]>(() => {
    const opt = JSON.parse(optionKey) as Record<string, Option[]>;
    return [
      ...config.fields.filter((f) => !f.hideInTable && f.type !== 'textarea').map<ColumnDef<RegisterRecord, unknown>>((f) => ({
        id: f.key,
        // Dates and numbers sort by value, everything else by the text on screen.
        accessorFn: (r) => (['date', 'datetime', 'number'].includes(f.type) ? r[f.key] ?? undefined : text(f, r[f.key], opt[f.key], r)),
        sortUndefined: 'last',
        header: f.label,
        meta: { className: f.type === 'number' ? 'tabular' : undefined, exportValue: (r: RegisterRecord) => text(f, r[f.key], opt[f.key], r) },
        cell: ({ row: { original: r } }) => f.key === config.titleField
          ? <button type="button" className="text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); setSelected(r.id); }}>{text(f, r[f.key], opt[f.key], r)}</button>
          : <Value f={f} record={r} options={opt[f.key]} />,
      })),
      ...(statuses.length ? [{ accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> } satisfies ColumnDef<RegisterRecord, unknown>] : []),
    ];
  }, [config, optionKey, statuses.length]);

  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{config.description} <MockBadge sources={[`${config.key}.list`]} /></p>
      {config.kpis && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {config.kpis.map((k) => <KpiCard key={k.label} label={k.label} tone={k.tone} value={q.data ? k.count(q.data) : '—'} loading={q.isLoading} error={q.isError} />)}
        </div>
      )}
      <DataTable
        columns={columns}
        data={rows}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(r) => r.id}
        onRowClick={(r) => setSelected(r.id)}
        searchable
        searchPlaceholder={`Search ${config.label.toLowerCase()}…`}
        exportName={config.key.replace(/\W/g, '-').toLowerCase()}
        exportTitle={config.label}
        caption={config.label}
        empty={<EmptyState title={`No ${config.label.toLowerCase()}`} compact />}
        toolbar={<>
          {config.fields.filter((f) => f.filter).map((f) => <FilterSelect key={f.key} label={f.label} value={filters[f.key] ?? ''} onChange={(v) => setFilters((x) => ({ ...x, [f.key]: v }))} options={options[f.key]} />)}
          {statuses.length > 0 && <FilterSelect label="Status" value={filters.status ?? ''} onChange={(v) => setFilters((x) => ({ ...x, status: v }))} options={statuses.map((s) => ({ value: s, label: titleCase(s) }))} />}
        </>}
        actions={canAdd && <Button size="sm" endpoint={`${config.key}.create`} onClick={() => setForm({ open: true })}><Plus /> Add {noun}</Button>}
      />
      {config.note && <p className="text-xs text-muted-foreground">{config.note}</p>}
      <Detail config={config} record={record} options={options} canWrite={canWrite} onClose={() => setSelected(null)} onEdit={(r) => { setSelected(null); setForm({ open: true, record: r }); }} />
      <RegisterForm config={config} open={form.open} record={form.record} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} />
    </div>
  );
}

function Detail({ config, record, options, canWrite, onClose, onEdit }: { config: RegisterConfig; record?: RegisterRecord; options: Record<string, Option[]>; canWrite: boolean; onClose: () => void; onEdit: (r: RegisterRecord) => void }) {
  const user = useAuthStore((s) => s.user);
  const online = useOnline();
  const move = useTransition(config);
  const [step, setStep] = useState<Transition | null>(null);
  const steps = (config.transitions?.[record?.status ?? ''] ?? []).filter((t) => (t.permission ? hasPermission(user, t.permission) : canWrite));
  const title = config.fields.find((f) => f.key === config.titleField);
  const name = record && title ? text(title, record[title.key], options[title.key], record) : '';
  const editable = canWrite && record && !config.locked?.includes(record.status ?? '');
  const endpoint = `${config.key}.transition` as const;
  return (
    <>
      <Sheet open={!!record} onOpenChange={(o) => !o && !step && onClose()}>
        <SheetContent size="lg">
          {record && (
            <>
              <SheetHeader>
                <SheetTitle>{name}</SheetTitle>
                <SheetDescription asChild><div className="flex flex-wrap items-center gap-2">{config.singular} {record.id}{config.transitions && <StatusBadge status={record.status} />}</div></SheetDescription>
              </SheetHeader>
              <SheetBody className="space-y-5">
                {(steps.length > 0 || editable) && (
                  <div className="flex flex-wrap gap-2">
                    {steps.map((t) => <Button key={t.to + t.label} size="sm" endpoint={endpoint} disabled={!online} variant={t.destructive ? 'outline' : 'default'} onClick={() => setStep(t)}>{t.label}</Button>)}
                    {editable && <Button size="sm" variant="outline" endpoint={`${config.key}.update`} disabled={!online} onClick={() => onEdit(record)}><Pencil /> Edit</Button>}
                  </div>
                )}
                <DescriptionList items={config.fields.map((f) => ({ label: f.label, full: f.type === 'textarea', value: <Value f={f} record={record} options={options[f.key]} /> }))} />
                {config.Extra && <config.Extra record={record} />}
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">History</h3>
                  {record.history?.length
                    ? <Timeline items={record.history.map((h, i) => ({ id: `${h.at}-${i}`, title: titleCase(h.action), time: fmtDateTime(h.at), body: [h.actor, h.note].filter(Boolean).join(' · ') }))} />
                    : <p className="text-sm text-muted-foreground">No history was provided for this record.</p>}
                </section>
              </SheetBody>
            </>
          )}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={!!step}
        onOpenChange={(o) => !o && setStep(null)}
        title={`${step?.label ?? ''}: ${name}`}
        description="The change is recorded with your identity."
        confirmLabel={step?.label}
        destructive={step?.destructive}
        requireReason={step?.reason}
        loading={move.isPending}
        onConfirm={async ({ reason }) => {
          try {
            await move.mutateAsync({ params: { id: record!.id }, body: { status: step!.to, ...(reason ? { reason } : {}) } });
            setStep(null);
          } catch { /* The refusal is shown as a notification; the dialog stays open. */ }
        }}
      />
    </>
  );
}
