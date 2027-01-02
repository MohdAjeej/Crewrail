import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field, IdField } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import type { RetentionPolicy } from '@/types/domain';
import { useCreatePrivacyRequest, useUpdateRetention } from '../api';

const KINDS = { ACCESS: 'Access', CORRECTION: 'Correction', EXPORT: 'Export', DELETION: 'Deletion' } as const;
const requestSchema = z.object({
  kind: z.enum(['ACCESS', 'CORRECTION', 'EXPORT', 'DELETION']),
  employeeId: z.string().trim().min(1, 'Employee is required'),
  detail: z.string().trim().min(10, 'Describe the request in at least 10 characters'),
});
type R = z.infer<typeof requestSchema>;

/** Logs a request that reached the privacy office by letter, email or phone. */
export function LogRequestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const employees = useEmployees(open);
  const create = useCreatePrivacyRequest();
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<R>({ resolver: zodResolver(requestSchema), defaultValues: { kind: 'ACCESS', employeeId: '', detail: '' } });
  useEffect(() => { if (open) reset(); }, [open, reset]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Log privacy request</DialogTitle><DialogDescription>The due date is set by the backend from the applicable policy.</DialogDescription></DialogHeader>
        <form id="pr-form" noValidate className="space-y-3" onSubmit={handleSubmit(async (v) => { await create.mutateAsync({ body: v }); onOpenChange(false); })}>
          <Field label="Type" required htmlFor="pr-kind" hint={watch('kind') === 'DELETION' ? 'Records under a legal hold or still within their retention period cannot be deleted.' : undefined}><NativeSelect id="pr-kind" {...register('kind')}>{Object.entries(KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></Field>
          <Field label="Employee" required error={errors.employeeId?.message} htmlFor="pr-emp"><IdField id="pr-emp" source="employees.list" noun="employee" options={(employees.data ?? []).map((e) => ({ value: e.id, label: `${e.name} · #${e.number}` }))} {...register('employeeId')} /></Field>
          <Field label="Details" required error={errors.detail?.message} htmlFor="pr-detail"><Textarea id="pr-detail" rows={3} {...register('detail')} /></Field>
        </form>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="pr-form" endpoint="privacy.createRequest" loading={create.isPending}>Log request</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const retentionSchema = z.object({
  retentionYears: z.coerce.number({ invalid_type_error: 'Enter a number' }).int('Enter whole years').min(1, 'At least 1 year').max(100, 'At most 100 years'),
  action: z.string().min(1),
  basis: z.string().trim().min(3, 'State the legal or policy basis'),
  reason: z.string().trim().min(10, 'At least 10 characters'),
});
type P = z.infer<typeof retentionSchema>;
const ACTIONS: RetentionPolicy['action'][] = ['ARCHIVE', 'DELETE', 'ANONYMIZE'];

export function RetentionDialog({ policy, onClose }: { policy: RetentionPolicy | null; onClose: () => void }) {
  const save = useUpdateRetention();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<P>({ resolver: zodResolver(retentionSchema) });
  useEffect(() => { if (policy) reset({ retentionYears: policy.retentionYears, action: policy.action, basis: policy.basis, reason: '' }); }, [policy, reset]);
  return (
    <Dialog open={!!policy} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Change retention: {policy?.dataset}</DialogTitle><DialogDescription>A shorter period can lead to records being deleted. The change is recorded with your identity.</DialogDescription></DialogHeader>
        <form id="rt-form" noValidate className="space-y-3" onSubmit={handleSubmit(async (v) => { await save.mutateAsync({ params: { id: policy!.id }, body: v }); onClose(); })}>
          <Field label="Keep for (years)" required error={errors.retentionYears?.message} htmlFor="rt-years"><Input id="rt-years" type="number" min={1} max={100} {...register('retentionYears')} /></Field>
          <Field label="At the end" required htmlFor="rt-action"><NativeSelect id="rt-action" {...register('action')}>{ACTIONS.map((a) => <option key={a} value={a}>{a.charAt(0) + a.slice(1).toLowerCase()}</option>)}</NativeSelect></Field>
          <Field label="Legal or policy basis" required error={errors.basis?.message} htmlFor="rt-basis"><Input id="rt-basis" {...register('basis')} /></Field>
          <Field label="Reason for the change" required error={errors.reason?.message} htmlFor="rt-reason"><Textarea id="rt-reason" rows={2} {...register('reason')} /></Field>
        </form>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="rt-form" endpoint="privacy.updateRetention" loading={save.isPending}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
