import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addHours } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field, FormGrid } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { timeRecordPayload } from '@/lib/api/payloads';
import { TZ, isoToLocalInput, localInputToIso } from '@/lib/format';
import { useRecordTime } from '../api';

const schema = z
  .object({ employeeId: z.string().min(1, 'Employee is required'), onDuty: z.string().min(1, 'On-duty time is required'), offDuty: z.string().min(1, 'Off-duty time is required') })
  .refine((v) => !v.onDuty || !v.offDuty || v.offDuty > v.onDuty, { message: 'Off-duty must be after on-duty', path: ['offDuty'] })
  .refine((v) => !v.offDuty || new Date(localInputToIso(v.offDuty)).getTime() <= Date.now() + 5 * 60_000, { message: 'Off-duty time cannot be in the future', path: ['offDuty'] });
type V = z.infer<typeof schema>;

export function RecordTimeDialog({ open, onOpenChange, employeeId }: { open: boolean; onOpenChange: (o: boolean) => void; employeeId?: string }) {
  const employees = useEmployees();
  const record = useRecordTime();
  const defaults = (): V => ({ employeeId: employeeId ?? '', onDuty: isoToLocalInput(addHours(new Date(), -9).toISOString()), offDuty: isoToLocalInput(addHours(new Date(), -1).toISOString()) });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema), defaultValues: defaults() });
  useEffect(() => { if (open) reset(defaults()); }, [open, employeeId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record duty time</DialogTitle>
          <DialogDescription>Submitted to POST /v1/time-records. The backend recalculates duty and rest status. Times in {TZ}.</DialogDescription>
        </DialogHeader>
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { await record.mutateAsync({ body: timeRecordPayload({ employeeId: v.employeeId, onDuty: localInputToIso(v.onDuty), offDuty: localInputToIso(v.offDuty) }) }); onOpenChange(false); })}>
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
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={record.isPending}>Submit time</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
