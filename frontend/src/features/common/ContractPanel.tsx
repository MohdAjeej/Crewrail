import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { format, startOfMonth } from 'date-fns';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { DataTable } from '@/components/common';
import { useOnline } from '@/hooks';
import { asArray, request } from '@/lib/api/client';
import { sendOnce } from '@/lib/api/hooks';
import { endpoints, type EndpointId } from '@/lib/api/endpoints';
import { operationFields, operationBody, type BodyOperation } from '@/lib/api/operationBody';
import { usePermission } from '@/lib/auth/store';
import type { Permission } from '@/lib/auth/permissions';
import { env } from '@/lib/env';

export const liveContract = env.apiMode === 'live';
type Row = Record<string, unknown>;
type Panel = { list?: EndpointId; actions: EndpointId[]; row?: EndpointId[]; range?: boolean; columns: string };
const panels = {
  attendance: {
    list: 'attendance.list',
    range: true,
    actions: ['attendance.record', 'attendance.manual'],
    columns: 'employeeName employeeId workDate clockInAt clockOutAt status miles',
  },
  corrections: {
    list: 'attendance.corrections',
    actions: ['attendance.requestCorrection'],
    row: ['attendance.approve', 'attendance.reject'],
    columns: 'employeeName employeeId requestedStartAt requestedEndAt reason status',
  },
  mileage: {
    list: 'mileage.list',
    range: true,
    actions: ['mileage.record'],
    columns: 'employeeName employeeId boardId workDate miles guaranteedMiles reason',
  },
  equalization: {
    list: 'equalization.summary',
    range: true,
    actions: [],
    columns: 'employeeName employeeId boardId miles totalMiles guaranteedMiles variance balance',
  },
  events: {
    list: 'ops.events.list',
    actions: ['ops.events.create'],
    row: ['ops.resolve'],
    columns: 'eventType trainId delayMinutes effectiveFrom description status',
  },
  templates: {
    list: 'schedule.templates',
    actions: ['schedule.createTemplate'],
    row: ['schedule.generate'],
    columns: 'code name craft daysOfWeek startTimeLocal durationMinutes timezone',
  },
  batches: {
    list: 'integration.batches',
    actions: ['integration.reconcile'],
    columns: 'id type status startedAt completedAt processed failed',
  },
  messages: {
    list: 'notifications.list',
    actions: ['notifications.send'],
    row: ['admin.retryNotification'],
    columns: 'recipientEmployeeId channel subject status createdAt',
  },
  notificationTemplates: {
    list: 'admin.templates',
    actions: ['admin.createTemplate'],
    columns: 'code channel subject bodyTemplate',
  },
  snapshots: {
    list: 'continuity.list',
    actions: ['continuity.create'],
    row: ['continuity.download'],
    columns: 'id snapshotType createdAt status',
  },
  policies: {
    list: 'privacy.retention',
    actions: ['privacy.savePolicy'],
    columns: 'dataDomain retentionDays legalHoldOverride',
  },
  holds: {
    list: 'privacy.holds',
    actions: ['privacy.createHold'],
    row: ['privacy.releaseHold'],
    columns: 'employeeId reason status createdAt releasedAt',
  },
  requests: {
    list: 'privacy.requests',
    actions: ['privacy.createRequest', 'privacy.export'],
    row: ['privacy.complete'],
    columns: 'employeeId requestType status createdAt completedAt',
  },
  reports: { actions: ['reports.run', 'reports.attendanceCsv'], columns: 'id number name craft status count' },
  audit: { actions: ['audit.verify'], columns: 'valid verified status checkedCount brokenAt' },
} satisfies Record<string, Panel>;
const lookups: Record<string, EndpointId> = {
  employeeId: 'employees.list',
  recipientEmployeeId: 'employees.list',
  terminalId: 'terminals.list',
  boardId: 'boards.list',
  jobId: 'jobs.list',
  trainId: 'trains.list',
};
const label = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
const numeric = ['limit', 'miles', 'guaranteedMiles', 'durationMinutes', 'delayMinutes', 'retentionDays'];
const instant = ['clockInAt', 'clockOutAt', 'requestedStartAt', 'requestedEndAt', 'effectiveFrom'];
const files: Partial<Record<EndpointId, string>> = {
  'reports.attendanceCsv': 'attendance.csv',
  'privacy.export': 'employee-export',
  'continuity.download': 'continuity-snapshot',
};
function Lookup({ field, value }: { field: string; value?: string }) {
  const id = lookups[field];
  const q = useQuery({
    queryKey: ['operationOptions', id],
    queryFn: ({ signal }) => request(id, { signal }).then(asArray<Row>),
  });
  return (
    <>
      <select
        className="h-9 w-full rounded-md border bg-background px-2"
        name={field}
        required
        key={q.isSuccess ? 'loaded' : 'loading'}
        defaultValue={value || ''}
      >
        <option value="">{q.isLoading ? 'Loading…' : q.data?.length ? 'Select…' : 'No options available'}</option>
        {q.data
          ?.filter((r) => r.id != null)
          .map((r) => (
            <option key={String(r.id)} value={String(r.id)}>
              {String(r.name ?? r.number ?? r.code ?? r.id)} · {String(r.number ?? r.code ?? r.id)}
            </option>
          ))}
      </select>
      {q.isError && (
        <Button type="button" variant="link" onClick={() => q.refetch()}>
          Retry loading options
        </Button>
      )}
    </>
  );
}
function Field({ field, value }: { field: string; value?: string }) {
  const type = numeric.includes(field)
    ? 'number'
    : instant.includes(field)
      ? 'datetime-local'
      : ['from', 'to', 'workDate'].includes(field)
        ? 'date'
        : field === 'startTimeLocal'
          ? 'time'
          : field === 'legalHoldOverride'
            ? 'checkbox'
            : 'text';
  return (
    <label className="grid min-w-0 gap-1 text-sm font-medium">
      {label(field)}
      {lookups[field] ? (
        <Lookup field={field} value={value} />
      ) : (
        <Input
          name={field}
          type={type}
          required={type !== 'checkbox'}
          className={type === 'checkbox' ? 'w-4' : ''}
          defaultValue={value ?? (field === 'timezone' ? env.timezone : undefined)}
          min={type === 'number' ? (['limit', 'durationMinutes', 'retentionDays'].includes(field) ? 1 : 0) : undefined}
          step={field.toLowerCase().includes('miles') ? 'any' : undefined}
          pattern={
            field === 'daysOfWeek' ? '(MON|TUE|WED|THU|FRI|SAT|SUN)(,(MON|TUE|WED|THU|FRI|SAT|SUN))*' : undefined
          }
          placeholder={field === 'daysOfWeek' ? 'MON,WED,FRI' : undefined}
        />
      )}
    </label>
  );
}
function allowedFields(id: EndpointId): readonly string[] {
  if (id === 'schedule.generate' || id === 'reports.attendanceCsv') return ['from', 'to'];
  if (id === 'privacy.export') return ['employeeId'];
  return operationFields[id as BodyOperation] ?? [];
}
export function operationOptions(id: EndpointId, data: FormData, rowId?: string) {
  const values: Row = {};
  for (const k of allowedFields(id)) {
    const v = String(data.get(k) ?? '').trim();
    if (!v && k !== 'legalHoldOverride') throw Error(label(k) + ' is required');
    if (numeric.includes(k) && (!Number.isFinite(Number(v)) || Number(v) < 0)) throw Error('Check ' + label(k));
    values[k] = numeric.includes(k)
      ? Number(v)
      : instant.includes(k)
        ? new Date(v).toISOString()
        : k === 'legalHoldOverride'
          ? data.has(k)
          : v;
  }
  for (const [a, b] of [
    ['clockInAt', 'clockOutAt'],
    ['requestedStartAt', 'requestedEndAt'],
    ['from', 'to'],
  ]) {
    if (values[a] && (String(values[a]) > String(values[b]) || (a !== 'from' && values[a] === values[b])))
      throw Error('Check the start and end of the period');
  }
  if (values.timezone) new Intl.DateTimeFormat('en', { timeZone: String(values.timezone) });
  const param = id === 'privacy.export' ? String(values.employeeId) : rowId;
  if (endpoints[id].path.includes(':id') && !param) throw Error('Missing record ID');
  return {
    params: param ? { id: param } : undefined,
    query: values.from ? { from: String(values.from), to: String(values.to) } : undefined,
    body: id in operationFields ? operationBody(id as BodyOperation, values) : undefined,
  };
}
export function Action({
  id,
  rowId,
  preset = {},
  onClose,
  onResult,
}: {
  id: EndpointId;
  rowId?: string;
  preset?: Record<string, string>;
  onClose?: () => void;
  onResult?: (r: unknown) => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const qc = useQueryClient();
  const online = useOnline();
  const def = endpoints[id];
  const can = usePermission(def.permission as Permission);
  const pii = usePermission('pii:view');
  const close = () => {
    setOpen(false);
    setError('');
    onClose?.();
  };
  const mutation = useMutation({
    mutationFn: (opts: ReturnType<typeof operationOptions>) =>
      sendOnce(id, opts, () => request<unknown>(id, { ...opts, responseType: files[id] ? 'blob' : undefined })),
    onSuccess: (r) => {
      if (files[id]) {
        if (!(r instanceof Blob) || !r.size || r.type.includes('text/html')) {
          setError('No downloadable file was returned.');
          return;
        }
        const url = URL.createObjectURL(r);
        const a = document.createElement('a');
        a.href = url;
        a.download = files[id];
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      } else if (id === 'audit.verify' || id === 'reports.run') onResult?.(r);
      else {
        for (const k of [
          'operations',
          'register',
          'operationOptions',
          id.split('.')[0],
          'attendance',
          'schedule',
          'vacancies',
          'dashboard',
          'notifications',
          'me',
          'integration',
          'audit',
        ])
          void qc.invalidateQueries({ queryKey: [k] });
        toast.success('Request completed');
      }
      close();
    },
  });
  if (!can || (id === 'privacy.export' && !pii)) return null;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!online || mutation.isPending) return;
    setError('');
    try {
      mutation.mutate(operationOptions(id, new FormData(e.currentTarget), rowId));
    } catch (err) {
      setError((err as Error).message);
    }
  }
  const fields = allowedFields(id);
  return (
    <>
      {!onClose && (
        <Button
          size="sm"
          variant="outline"
          disabled={!online}
          onClick={() => {
            mutation.reset();
            setOpen(true);
          }}
        >
          {def.summary}
        </Button>
      )}
      <Dialog
        open={!!onClose || open}
        onOpenChange={(o) => {
          if (!o && !mutation.isPending) close();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{def.summary}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {rowId && <p className="break-all text-sm">Record {rowId}</p>}
            {!fields.length && <p>Confirm this action to continue.</p>}
            {fields.some((f) => instant.includes(f)) && (
              <p className="text-sm">
                Enter times in your device time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <Field key={f} field={f} value={preset[f]} />
              ))}
            </div>
            {(error || mutation.error) && (
              <p role="alert" className="text-destructive">
                {error || mutation.error?.message}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={close}>
                Cancel
              </Button>
              <Button type="submit" loading={mutation.isPending} disabled={!online}>
                Confirm
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function ContractPanel({ name }: { name: keyof typeof panels }) {
  const p: Panel = panels[name];
  const [from, setFrom] = useState(() => format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [to, setTo] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [result, setResult] = useState<unknown>();
  const can = usePermission(p.list ? (endpoints[p.list].permission as Permission) : undefined);
  const valid = !p.range || (!!from && !!to && from <= to);
  const q = useQuery({
    queryKey: ['operations', p.list, from, to],
    enabled: liveContract && !!p.list && valid && can,
    queryFn: ({ signal }) => request(p.list!, { signal, query: p.range ? { from, to } : undefined }),
  });
  if (!liveContract || !can) return null;
  const raw = p.list ? q.data : result;
  const rows = asArray<Row>(
    name === 'reports' && raw && typeof raw === 'object' && 'rows' in raw ? raw.rows : raw,
  ).filter((r) => r && typeof r === 'object');
  const records = rows.length
    ? rows
    : !p.list && raw != null
      ? typeof raw === 'object' && !Array.isArray(raw)
        ? [raw as Row]
        : typeof raw === 'boolean'
          ? [{ valid: raw }]
          : []
      : [];
  const unexpected =
    !!p.list &&
    raw != null &&
    !Array.isArray(raw) &&
    !['content', 'items', 'data', 'results'].some((k) => Array.isArray((raw as Row)[k]));
  const keys = p.columns.split(' ').filter((k) => records.some((r) => r?.[k] != null && typeof r[k] !== 'object'));
  const columns = keys.map((k) => ({ id: k, header: label(k), accessorFn: (r: Row) => String(r[k] ?? '—') }));
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        {p.range && (
          <>
            <label className="text-sm">
              From
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="text-sm">
              To
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </>
        )}
        {p.actions.map((id) => (
          <Action key={id} id={id} onResult={setResult} />
        ))}
      </div>
      {!valid ? (
        <p role="alert">Choose a valid date range.</p>
      ) : unexpected || (records.length && !keys.length) ? (
        <p role="status">The server returned an unrecognized format.</p>
      ) : (
        (p.list || result !== undefined) && (
          <DataTable<Row>
            caption={p.list ? endpoints[p.list].summary : label(name)}
            data={records}
            loading={q.isFetching}
            error={q.error}
            onRetry={() => q.refetch()}
            searchable
            columns={[
              ...columns,
              ...(p.row
                ? [
                    {
                      id: 'actions',
                      header: 'Actions',
                      cell: ({ row }: { row: { original: Row } }) => (
                        <div className="flex gap-2">
                          {row.original.id != null &&
                            (name === 'snapshots' ||
                              (!row.original.releasedAt &&
                                !row.original.completedAt &&
                                ![
                                  'RESOLVED',
                                  'APPROVED',
                                  'REJECTED',
                                  'RELEASED',
                                  'COMPLETED',
                                  'DELIVERED',
                                  'SENT',
                                ].includes(String(row.original.status)))) &&
                            p.row?.map((id) => <Action key={id + ':' + String(row.original.id)} id={id} rowId={String(row.original.id)} />)}
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )
      )}
    </div>
  );
}
