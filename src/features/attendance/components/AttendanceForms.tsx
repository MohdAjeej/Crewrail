import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field, FormGrid } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { TZ, localInputToIso } from '@/lib/format';
import { useManualEntry, useRequestCorrection } from '../api';

const manualSchema = z
  .object({
    employeeId: z.string().min(1, 'Employee is required'),
    date: z.string().min(1, 'Date is required'),
    status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'LEAVE', 'BOOKED_OFF']),
    onDutyAt: z.string().optional(),
    offDutyAt: z.string().optional(),
    reason: z.string().trim().min(10, 'Explain the manual entry (min 10 characters)'),
  })
  .refine((v) => !['PRESENT', 'LATE'].includes(v.status) || (!!v.onDutyAt && !!v.offDutyAt), { message: 'On and off duty times are required when present', path: ['offDutyAt'] })
  .refine((v) => !v.onDutyAt || !v.offDutyAt || v.offDutyAt > v.onDutyAt, { message: 'Off duty must be after on duty', path: ['offDutyAt'] });
type M = z.infer<typeof manualSchema>;

export function ManualEntryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const employees = useEmployees();
  const save = useManualEntry();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<M>({ resolver: zodResolver(manualSchema), defaultValues: { employeeId: '', date: format(new Date(), 'yyyy-MM-dd'), status: 'PRESENT', onDutyAt: '', offDutyAt: '', reason: '' } });
  useEffect(() => { if (open) reset(); }, [open, reset]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Manual time entry</DialogTitle><DialogDescription>Entered records require supervisor approval. Times in {TZ}.</DialogDescription></DialogHeader>
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
          await save.mutateAsync({ body: { employeeId: v.employeeId, date: v.date, status: v.status, onDutyAt: v.onDutyAt ? localInputToIso(v.onDutyAt) : null, offDutyAt: v.offDutyAt ? localInputToIso(v.offDutyAt) : null, reason: v.reason, source: 'MANUAL' } });
          onOpenChange(false);
        })}>
          <FormGrid>
            <Field label="Employee" required error={errors.employeeId?.message} htmlFor="me-emp" className="sm:col-span-2"><NativeSelect id="me-emp" {...register('employeeId')}><option value="">Select…</option>{(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.name} · {e.number}</option>)}</NativeSelect></Field>
            <Field label="Date" required error={errors.date?.message} htmlFor="me-date"><Input id="me-date" type="date" {...register('date')} /></Field>
            <Field label="Status" required htmlFor="me-status"><NativeSelect id="me-status" {...register('status')}>{['PRESENT', 'ABSENT', 'LATE', 'LEAVE', 'BOOKED_OFF'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</NativeSelect></Field>
            <Field label="On duty" htmlFor="me-on" error={errors.onDutyAt?.message}><Input id="me-on" type="datetime-local" {...register('onDutyAt')} /></Field>
            <Field label="Off duty" htmlFor="me-off" error={errors.offDutyAt?.message}><Input id="me-off" type="datetime-local" {...register('offDutyAt')} /></Field>
            <Field label="Reason" required error={errors.reason?.message} htmlFor="me-reason" className="sm:col-span-2"><Textarea id="me-reason" rows={2} {...register('reason')} /></Field>
          </FormGrid>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button endpoint="attendance.manual" type="submit" loading={save.isPending}>Submit for approval</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const corrSchema = z.object({
  employeeId: z.string().min(1, 'Employee is required'),
  recordDate: z.string().min(1, 'Date is required'),
  field: z.enum(['ON_DUTY', 'OFF_DUTY', 'ORDER_TIME']),
  previous: z.string().min(1, 'Recorded time is required'),
  requested: z.string().min(1, 'Corrected time is required'),
  reason: z.string().trim().min(10, 'Explain the correction (min 10 characters)'),
}).refine((v) => v.previous !== v.requested, { message: 'Corrected time must differ', path: ['requested'] });
type C = z.infer<typeof corrSchema>;

export function CorrectionDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const employees = useEmployees();
  const save = useRequestCorrection();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<C>({ resolver: zodResolver(corrSchema), defaultValues: { employeeId: '', recordDate: format(new Date(), 'yyyy-MM-dd'), field: 'ON_DUTY', previous: '', requested: '', reason: '' } });
  useEffect(() => { if (open) reset(); }, [open, reset]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Request time correction</DialogTitle><DialogDescription>Corrections are reviewed before they affect duty/rest, mileage or payroll events.</DialogDescription></DialogHeader>
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { await save.mutateAsync({ body: { ...v, previous: localInputToIso(v.previous), requested: localInputToIso(v.requested) } }); onOpenChange(false); })}>
          <FormGrid>
            <Field label="Employee" required error={errors.employeeId?.message} htmlFor="tc-emp" className="sm:col-span-2"><NativeSelect id="tc-emp" {...register('employeeId')}><option value="">Select…</option>{(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.name} · {e.number}</option>)}</NativeSelect></Field>
            <Field label="Record date" required htmlFor="tc-date"><Input id="tc-date" type="date" {...register('recordDate')} /></Field>
            <Field label="Field" required htmlFor="tc-field"><NativeSelect id="tc-field" {...register('field')}><option value="ON_DUTY">On-duty time</option><option value="OFF_DUTY">Off-duty time</option><option value="ORDER_TIME">Order time</option></NativeSelect></Field>
            <Field label="Recorded time" required error={errors.previous?.message} htmlFor="tc-prev"><Input id="tc-prev" type="datetime-local" {...register('previous')} /></Field>
            <Field label="Corrected time" required error={errors.requested?.message} htmlFor="tc-req"><Input id="tc-req" type="datetime-local" {...register('requested')} /></Field>
            <Field label="Reason" required error={errors.reason?.message} htmlFor="tc-reason" className="sm:col-span-2"><Textarea id="tc-reason" rows={2} {...register('reason')} /></Field>
          </FormGrid>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button endpoint="attendance.requestCorrection" type="submit" loading={save.isPending}>Submit correction</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
