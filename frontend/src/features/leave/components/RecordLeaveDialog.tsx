import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field, FormGrid, IdField } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { useApiMutation } from '@/lib/api/hooks';
import { LEAVE_TYPES } from '@/lib/constants';
import { TZ_LABEL, localInputToIso } from '@/lib/format';
import { orderedTimes } from '@/lib/formValidation';
import { titleCase } from '@/lib/utils';

/** The start may be in the past: sick time is often recorded after the call. */
export const recordLeaveSchema = z.object({
  employeeId: z.string().trim().min(1, 'Employee is required'),
  type: z.enum(LEAVE_TYPES),
  from: z.string().min(1, 'Start is required'),
  to: z.string().min(1, 'End is required'),
  note: z.string().trim().min(5, 'Say why, in at least 5 characters'),
}).refine((v) => !v.from || !v.to || orderedTimes(v.from, v.to), { message: 'End must be after start', path: ['to'] });
type F = z.infer<typeof recordLeaveSchema>;

export function RecordLeaveDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const employees = useEmployees(open);
  const save = useApiMutation('leave.record', { invalidate: [['leave'], ['me', 'leave'], ['schedule'], ['dashboard']], success: 'Leave recorded' });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<F>({ resolver: zodResolver(recordLeaveSchema), defaultValues: { employeeId: '', type: 'SICK', from: '', to: '', note: '' } });
  useEffect(() => { if (open) reset(); }, [open, reset]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Record leave or absence</DialogTitle><DialogDescription>For an employee who called in. Times in {TZ_LABEL}. The backend checks balances and staffing limits.</DialogDescription></DialogHeader>
        <form id="rl-form" noValidate onSubmit={handleSubmit(async (v) => { await save.mutateAsync({ body: { ...v, from: localInputToIso(v.from), to: localInputToIso(v.to) } }); onOpenChange(false); })}>
          <FormGrid>
            <Field label="Employee" required error={errors.employeeId?.message} htmlFor="rl-emp"><IdField id="rl-emp" source="employees.list" noun="employee" options={(employees.data ?? []).map((e) => ({ value: e.id, label: `${e.name} · #${e.number}` }))} {...register('employeeId')} /></Field>
            <Field label="Type" required htmlFor="rl-type"><NativeSelect id="rl-type" {...register('type')}>{LEAVE_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</NativeSelect></Field>
            <Field label="From" required error={errors.from?.message} htmlFor="rl-from"><Input id="rl-from" type="datetime-local" {...register('from')} /></Field>
            <Field label="To" required error={errors.to?.message} htmlFor="rl-to"><Input id="rl-to" type="datetime-local" {...register('to')} /></Field>
            <Field label="Note" required error={errors.note?.message} htmlFor="rl-note" className="sm:col-span-2"><Textarea id="rl-note" rows={2} {...register('note')} /></Field>
          </FormGrid>
        </form>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="rl-form" endpoint="leave.record" loading={save.isPending}>Record leave</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
