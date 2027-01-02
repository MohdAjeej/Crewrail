import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Field, FormGrid } from '@/components/common';
import { usePermission } from '@/lib/auth/store';
import { DEFAULT_ALERTS, type AlertSettings } from '@/stores/alerts';
import { useAlertSettings } from '../localNotifications';

const whole = (min: number, max: number) => z.coerce.number({ invalid_type_error: 'Enter a whole number' }).int('Enter a whole number').min(min, `At least ${min}`).max(max, `At most ${max}`);
const schema = z.object({
  duty: z.boolean(), vacancies: z.boolean(), leave: z.boolean(), shifts: z.boolean(), popups: z.boolean(),
  limitPercent: whole(50, 100), limitMinutes: whole(0, 1440), vacancyHours: whole(1, 168), shiftHours: whole(1, 72),
});

export function AlertSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { settings, save } = useAlertSettings();
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<AlertSettings>({ resolver: zodResolver(schema), defaultValues: settings });
  useEffect(() => { if (open) reset(settings); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const canDuty = usePermission('dutyrest:read');
  const canVacancies = usePermission('vacancies:read');
  const canLeave = usePermission('leave:approve');
  const isEmployee = usePermission('self:read');
  const toggle = (key: 'duty' | 'vacancies' | 'leave' | 'shifts' | 'popups', label: string) => (
    <div className="flex items-center justify-between gap-3 text-sm sm:col-span-2">
      <label htmlFor={`al-${key}`} className="font-medium">{label}</label>
      <Switch id={`al-${key}`} checked={watch(key)} onCheckedChange={(c) => setValue(key, c)} />
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Alert settings</DialogTitle>
          <DialogDescription>Saved for you in this browser. They decide when CrewRail alerts you; duty and rest limits themselves are set in the backend.</DialogDescription>
        </DialogHeader>
        <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => { save(v); toast.success('Alert settings saved'); onOpenChange(false); })}>
          <FormGrid>
            {canDuty && <>
              {toggle('duty', 'Duty and rest alerts')}
              <Field label="Alert at % of a limit" error={errors.limitPercent?.message} htmlFor="al-pct"><Input id="al-pct" type="number" min={50} max={100} disabled={!watch('duty')} {...register('limitPercent')} /></Field>
              <Field label="Or minutes before a limit" error={errors.limitMinutes?.message} htmlFor="al-min"><Input id="al-min" type="number" min={0} max={1440} disabled={!watch('duty')} {...register('limitMinutes')} /></Field>
            </>}
            {canVacancies && <>
              {toggle('vacancies', 'Open vacancies close to their start')}
              <Field label="Hours before the start" error={errors.vacancyHours?.message} htmlFor="al-vac"><Input id="al-vac" type="number" min={1} max={168} disabled={!watch('vacancies')} {...register('vacancyHours')} /></Field>
            </>}
            {canLeave && toggle('leave', 'Leave requests waiting for a decision')}
            {isEmployee && <>
              {toggle('shifts', 'Reminders before my assignments')}
              <Field label="Hours before the start" error={errors.shiftHours?.message} htmlFor="al-shift"><Input id="al-shift" type="number" min={1} max={72} disabled={!watch('shifts')} {...register('shiftHours')} /></Field>
            </>}
            {toggle('popups', 'Show a pop-up for new critical alerts')}
          </FormGrid>
          <DialogFooter>
            <Button type="button" variant="ghost" className="mr-auto" onClick={() => reset(DEFAULT_ALERTS)}>Restore defaults</Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save settings</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
