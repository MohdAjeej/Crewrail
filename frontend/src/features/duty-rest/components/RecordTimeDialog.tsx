import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addHours } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field, FormGrid } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { usePostTimeRecords } from '@/features/attendance/api';
import { validLocalTime } from '@/lib/formValidation';
import { TZ, fmtMinutes, isoToLocalInput, localInputToIso } from '@/lib/format';

const schema = z
  .object({ employeeId: z.string().min(1, 'Employee is required'), onDuty: z.string().min(1, 'On-duty time is required'), offDuty: z.string().min(1, 'Off-duty time is required') })
  .refine((v) => !v.onDuty || validLocalTime(v.onDuty), { message: 'This time does not exist (clock change)', path: ['onDuty'] })
  .refine((v) => !v.offDuty || validLocalTime(v.offDuty), { message: 'This time does not exist (clock change)', path: ['offDuty'] })
  .refine((v) => !v.onDuty || !v.offDuty || localInputToIso(v.offDuty) > localInputToIso(v.onDuty), { message: 'Off-duty must be after on-duty', path: ['offDuty'] })
  .refine((v) => !v.offDuty || new Date(localInputToIso(v.offDuty)).getTime() <= Date.now() + 5 * 60_000, { message: 'Off-duty time cannot be in the future', path: ['offDuty'] });
type V = z.infer<typeof schema>;

export function RecordTimeDialog({ open, onOpenChange, employeeId }: { open: boolean; onOpenChange: (o: boolean) => void; employeeId?: string }) {
  const employees = useEmployees();
  const post = usePostTimeRecords();
  const record = useMutation({
    mutationFn: (v: V) => post({ employeeId: v.employeeId, onDuty: localInputToIso(v.onDuty), offDuty: localInputToIso(v.offDuty) }, employees.data?.find((e) => e.id === v.employeeId)?.name),
    onSuccess: () => { toast.success('Time record submitted'); },
  });
  const defaults = (): V => ({ employeeId: employeeId ?? '', onDuty: isoToLocalInput(addHours(new Date(), -9).toISOString()), offDuty: isoToLocalInput(addHours(new Date(), -1).toISOString()) });
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema), defaultValues: defaults() });
  const [on, off] = watch(['onDuty', 'offDuty']);
  const worked = on && off ? Math.round((Date.parse(localInputToIso(off)) - Date.parse(localInputToIso(on))) / 60_000) : null;
  useEffect(() => { if (open) reset(defaults()); }, [open, employeeId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record duty time</DialogTitle>
          <DialogDescription>The backend recalculates duty and rest status. Times in {TZ}.</DialogDescription>
        </DialogHeader>
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { await record.mutateAsync(v); onOpenChange(false); })}>
          <FormGrid>
            <Field label="Employee" required error={errors.employeeId?.message} htmlFor="tr-emp" className="sm:col-span-2">
              <NativeSelect id="tr-emp" {...register('employeeId')} disabled={!!employeeId}>
                <option value="">Select…</option>
                {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.name} · {e.number}</option>)}
              </NativeSelect>
            </Field>
            <Field label="On duty" required error={errors.onDuty?.message} htmlFor="tr-on"><Input id="tr-on" type="datetime-local" {...register('onDuty')} /></Field>
            <Field label="Off duty" required error={errors.offDuty?.message} htmlFor="tr-off"><Input id="tr-off" type="datetime-local" {...register('offDuty')} /></Field>
          </FormGrid>
          <p className="text-sm" aria-live="polite">Time worked: <span className="font-semibold tabular">{worked != null && worked > 0 ? fmtMinutes(worked) : '—'}</span></p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={record.isPending}>Submit time</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
