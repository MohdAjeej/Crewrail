import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { BadgeCheck, FileUp, Lock, MoreHorizontal, Plus, ShieldCheck, ShieldX } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Can, ConfirmDialog, DataTable, Field, FileUpload, FilterSelect, FormGrid, KpiCard, PageHeader, StatusBadge } from '@/components/common';
import { endpointAvailable } from '@/lib/api/client';
import { usePermission } from '@/lib/auth/store';
import { fmtDate } from '@/lib/format';
import type { EmployeeQualification, QualificationDef } from '@/types/domain';
import { CodesByEmployee } from '../components/CodesByEmployee';
import { useCreateQualificationDef, useQualificationCatalogue, useQualificationRecords, useUploadEvidence, useVerifyQualification } from '../api';

const KINDS = ['TERRITORY', 'EQUIPMENT', 'CERTIFICATION', 'MEDICAL', 'RULES'] as const;
const daysLeft = (d: string | null) => (d ? differenceInCalendarDays(parseISO(d), new Date()) : null);
function expiryState(d: string | null) {
  const n = daysLeft(d);
  if (n == null) return { status: 'VALID', label: 'No expiry' };
  if (n < 0) return { status: 'EXPIRED', label: `Expired ${-n}d ago` };
  if (n <= 30) return { status: 'EXPIRED', label: `${n}d left` };
  if (n <= 90) return { status: 'EXPIRING', label: `${n}d left` };
  return { status: 'VALID', label: fmtDate(d) };
}

const RECORDS_AVAILABLE = endpointAvailable('qualifications.records');

export function QualificationsPage() {
  // Expiry dates, evidence and the catalogue have no API yet; holders and codes do.
  return RECORDS_AVAILABLE ? <RecordsPage /> : (
    <div className="space-y-5">
      <PageHeader title="Qualifications" description="Who holds which qualification. The backend does not provide expiry dates or evidence yet." icon={<BadgeCheck />} sources={['employees.list']} />
      <CodesByEmployee />
    </div>
  );
}

function RecordsPage() {
  const records = useQualificationRecords();
  const [tab, setTab] = useState('expiry');
  const buckets = useMemo(() => {
    const r = (records.data ?? []).filter((x) => x.code !== 'RESTRICTED');
    const n = (lo: number, hi: number) => r.filter((x) => { const d = daysLeft(x.expiresOn); return d != null && d >= lo && d <= hi; }).length;
    return { expired: r.filter((x) => (daysLeft(x.expiresOn) ?? 1) < 0).length, d30: n(0, 30), d60: n(31, 60), d90: n(61, 90), pending: r.filter((x) => x.verification === 'PENDING').length };
  }, [records.data]);

  return (
    <div className="space-y-5">
      <PageHeader title="Qualifications" description="Catalogue, employee records, evidence and expiry tracking." icon={<BadgeCheck />} sources={['qualifications.records']} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard label="Expired" value={buckets.expired} tone="danger" loading={records.isLoading} error={records.isError} />
        <KpiCard label="Expiring ≤ 30 days" value={buckets.d30} tone="danger" loading={records.isLoading} error={records.isError} />
        <KpiCard label="31–60 days" value={buckets.d60} tone="warning" loading={records.isLoading} error={records.isError} />
        <KpiCard label="61–90 days" value={buckets.d90} tone="warning" loading={records.isLoading} error={records.isError} />
        <KpiCard label="Pending verification" value={buckets.pending} tone="primary" loading={records.isLoading} error={records.isError} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="line">
          <TabsTrigger value="expiry">Expiry dashboard</TabsTrigger>
          <TabsTrigger value="records">All records</TabsTrigger>
          <TabsTrigger value="employees">By employee</TabsTrigger>
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
        </TabsList>
        <TabsContent value="expiry"><RecordsTable expiringOnly /></TabsContent>
        <TabsContent value="records"><RecordsTable /></TabsContent>
        <TabsContent value="employees"><CodesByEmployee /></TabsContent>
        <TabsContent value="catalogue"><Catalogue /></TabsContent>
      </Tabs>
    </div>
  );
}

function RecordsTable({ expiringOnly }: { expiringOnly?: boolean }) {
  const [within, setWithin] = useState(expiringOnly ? '90' : '');
  const [kind, setKind] = useState('');
  const [verification, setVerification] = useState('');
  const q = useQualificationRecords({ expiringWithinDays: within ? Number(within) : undefined, kind: kind || undefined });
  const canSensitive = usePermission('qualifications:sensitive');
  const canVerify = usePermission('qualifications:verify');
  const canWrite = usePermission('qualifications:write');
  const [uploadFor, setUploadFor] = useState<EmployeeQualification | null>(null);
  const [verifyFor, setVerifyFor] = useState<{ r: EmployeeQualification; v: 'VERIFIED' | 'REJECTED' } | null>(null);
  const verify = useVerifyQualification();
  const rows = useMemo(() => (q.data ?? []).filter((r) => !verification || r.verification === verification), [q.data, verification]);

  const columns = useMemo<ColumnDef<EmployeeQualification, unknown>[]>(() => [
    { id: 'employee', accessorFn: (r) => r.employeeName, header: 'Employee', cell: ({ row: { original: r } }) => <Link className="font-medium hover:underline" to={`/employees/${r.employeeId}`}>{r.employeeName}</Link> },
    {
      id: 'qual', accessorFn: (r) => `${r.name} ${r.code}`, header: 'Qualification',
      cell: ({ row: { original: r } }) => r.code === 'RESTRICTED' || (r.sensitive && !canSensitive)
        ? <span className="inline-flex items-center gap-1 text-muted-foreground"><Lock className="h-3.5 w-3.5" />Restricted ({r.kind.toLowerCase()})</span>
        : <div><p className="font-medium">{r.name}</p><p className="font-mono text-[11px] text-muted-foreground">{r.code}</p></div>,
    },
    { accessorKey: 'kind', header: 'Type', cell: ({ getValue }) => <Badge tone="outline">{getValue() as string}</Badge> },
    { accessorKey: 'issuedOn', header: 'Issued', cell: ({ getValue }) => (getValue() ? fmtDate(getValue() as string) : '••••') },
    { id: 'expires', accessorFn: (r) => r.expiresOn ?? '9999', header: 'Expiry', meta: { exportValue: (r: { expiresOn?: string | null }) => r.expiresOn ?? '' }, cell: ({ row: { original: r } }) => { const s = expiryState(r.expiresOn); return <StatusBadge status={s.status} label={s.label} />; } },
    { accessorKey: 'verification', header: 'Verification', cell: ({ getValue }) => <StatusBadge status={getValue() as string} /> },
    { id: 'evidence', accessorFn: (r) => r.evidence?.fileName ?? '', header: 'Evidence', cell: ({ row: { original: r } }) => (r.evidence ? <span className="text-xs">{r.evidence.fileName}</span> : <span className="text-xs text-muted-foreground">None</span>) },
    {
      id: 'actions', header: () => <span className="sr-only">Actions</span>, enableSorting: false, meta: { className: 'w-10' },
      cell: ({ row: { original: r } }) => (canVerify || canWrite) && r.code !== 'RESTRICTED' ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${r.employeeName} ${r.code}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canWrite && <DropdownMenuItem disabled={!endpointAvailable('qualifications.uploadEvidence')} onSelect={() => setUploadFor(r)}><FileUp /> Upload evidence</DropdownMenuItem>}
            {canVerify && r.verification !== 'VERIFIED' && <DropdownMenuItem disabled={!endpointAvailable('qualifications.verify')} onSelect={() => setVerifyFor({ r, v: 'VERIFIED' })}><ShieldCheck /> Verify</DropdownMenuItem>}
            {canVerify && r.verification !== 'REJECTED' && <DropdownMenuItem className="text-destructive" disabled={!endpointAvailable('qualifications.verify')} onSelect={() => setVerifyFor({ r, v: 'REJECTED' })}><ShieldX /> Reject</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null,
    },
  ], [canSensitive, canVerify, canWrite]);

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        getRowId={(r) => r.id}
        searchable
        searchPlaceholder="Search employee or qualification…"
        exportName={expiringOnly ? 'qualifications-expiring' : 'qualification-records'}
        exportTitle="Qualification records"
        exportPermission="reports:export"
        initialSort={[{ id: 'expires', desc: false }]}
        rowClassName={(r) => ((daysLeft(r.expiresOn) ?? 999) < 0 ? 'bg-destructive/5' : undefined)}
        caption="Qualification records"
        toolbar={
          <>
            <FilterSelect label="Expiring within" value={within} onChange={setWithin} allLabel={expiringOnly ? null : 'Any'} options={[{ value: '30', label: '30 days' }, { value: '60', label: '60 days' }, { value: '90', label: '90 days' }]} />
            <FilterSelect label="Type" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: k }))} />
            <FilterSelect label="Verification" value={verification} onChange={setVerification} options={['VERIFIED', 'PENDING', 'REJECTED'].map((k) => ({ value: k, label: k }))} />
          </>
        }
      />
      <UploadEvidence record={uploadFor} onClose={() => setUploadFor(null)} />
      <ConfirmDialog
        open={!!verifyFor}
        onOpenChange={(o) => !o && setVerifyFor(null)}
        title={verifyFor?.v === 'VERIFIED' ? `Verify ${verifyFor?.r.name}?` : `Reject ${verifyFor?.r.name}?`}
        description={`${verifyFor?.r.employeeName ?? ''} — ${verifyFor?.r.evidence ? `evidence: ${verifyFor.r.evidence.fileName}` : 'no evidence uploaded'}`}
        confirmLabel={verifyFor?.v === 'VERIFIED' ? 'Verify' : 'Reject'}
        destructive={verifyFor?.v === 'REJECTED'}
        requireReason={verifyFor?.v === 'REJECTED'}
        loading={verify.isPending}
        onConfirm={async ({ reason }) => { await verify.mutateAsync({ params: { id: verifyFor!.r.id }, body: { verification: verifyFor!.v, note: reason } }); setVerifyFor(null); }}
      />
    </>
  );
}

function UploadEvidence({ record, onClose }: { record: EmployeeQualification | null; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const upload = useUploadEvidence();
  return (
    <Dialog open={!!record} onOpenChange={(o) => { if (!o) { setFile(null); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload evidence</DialogTitle>
          <DialogDescription>{record?.employeeName} — {record?.name}. The document is stored by the backend; verification is a separate step.</DialogDescription>
        </DialogHeader>
        <FileUpload accept=".pdf,.png,.jpg,.jpeg" maxSizeMb={10} onFile={setFile} hint="PDF or image, max 10 MB" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button endpoint="qualifications.uploadEvidence" disabled={!file} loading={upload.isPending} onClick={async () => { await upload.mutateAsync({ id: record!.id, file: file! }); setFile(null); onClose(); }}>Upload</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const defSchema = z.object({
  code: z.string().trim().regex(/^[A-Z0-9_]{2,24}$/, 'Use 2–24 upper-case letters, digits or _'),
  name: z.string().trim().min(3, 'Name is required'),
  kind: z.enum(KINDS),
  validityMonths: z.coerce.number().int().min(0, 'Use 0 for no expiry').max(120),
  sensitive: z.boolean(),
  description: z.string().max(400).optional(),
});
type DefValues = z.infer<typeof defSchema>;

function Catalogue() {
  const q = useQualificationCatalogue();
  const create = useCreateQualificationDef();
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<DefValues>({ resolver: zodResolver(defSchema), defaultValues: { code: '', name: '', kind: 'CERTIFICATION', validityMonths: 24, sensitive: false, description: '' } });
  const columns = useMemo<ColumnDef<QualificationDef, unknown>[]>(() => [
    { accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue() as string}</span> },
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'kind', header: 'Type', cell: ({ getValue }) => <Badge tone="outline">{getValue() as string}</Badge> },
    { accessorKey: 'validityMonths', header: 'Validity', cell: ({ getValue }) => ((getValue() as number) ? `${getValue()} months` : 'No expiry') },
    { accessorKey: 'sensitive', header: 'Sensitive', cell: ({ getValue }) => (getValue() ? <Badge tone="warning"><Lock className="mr-1 h-3 w-3" />Restricted</Badge> : 'No') },
    { accessorKey: 'description', header: 'Description', cell: ({ getValue }) => <span className="line-clamp-2 max-w-md text-xs text-muted-foreground">{getValue() as string}</span> },
  ], []);
  return (
    <>
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.code} searchable exportName="qualification-catalogue" caption="Qualification catalogue"
        actions={<Can permission="qualifications:write"><Button endpoint="qualifications.createDef" size="sm" onClick={() => { reset(); setOpen(true); }}><Plus /> Add qualification</Button></Can>} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add qualification</DialogTitle><DialogDescription>New catalogue entry. Sensitive entries (e.g. medical) are only shown to authorized roles.</DialogDescription></DialogHeader>
          <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { await create.mutateAsync({ body: v }); setOpen(false); })}>
            <FormGrid>
              <Field label="Code" required error={errors.code?.message} htmlFor="q-code"><Input id="q-code" {...register('code')} placeholder="TERR_NB_CO" /></Field>
              <Field label="Name" required error={errors.name?.message} htmlFor="q-name"><Input id="q-name" {...register('name')} /></Field>
              <Field label="Type" required htmlFor="q-kind"><NativeSelect id="q-kind" {...register('kind')}>{KINDS.map((k) => <option key={k}>{k}</option>)}</NativeSelect></Field>
              <Field label="Validity (months)" required error={errors.validityMonths?.message} htmlFor="q-valid" hint="0 = no expiry"><Input id="q-valid" type="number" min={0} {...register('validityMonths')} /></Field>
              <Field label="Sensitive" htmlFor="q-sens" hint="Restrict visibility (e.g. medical)"><Switch id="q-sens" checked={watch('sensitive')} onCheckedChange={(c) => setValue('sensitive', c)} /></Field>
              <Field label="Description" className="sm:col-span-2" htmlFor="q-desc"><Textarea id="q-desc" rows={2} {...register('description')} /></Field>
            </FormGrid>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button endpoint="qualifications.createDef" type="submit" loading={create.isPending}>Add to catalogue</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
