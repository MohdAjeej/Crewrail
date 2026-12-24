import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { ChipSelect, Field, FormGrid, FormSection, MockBadge } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { useQualificationCatalogue } from '@/features/qualifications/api';
import { usePermission } from '@/lib/auth/store';
import { CRAFTS, CHANNEL_LABEL } from '@/lib/constants';
import type { Employee, EmployeeInput } from '@/types/domain';
import { employeeEditSchema, employeeSchema, type EmployeeFormValues } from '../schema';
import { useSaveEmployee } from '../api';

const STATUSES = ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE', 'TERMINATED'] as const;
const CHANNELS = ['SMS', 'VOICE', 'EMAIL', 'IN_APP'] as const;

function toValues(e?: Employee): EmployeeFormValues {
  return {
    number: e?.number ?? '',
    name: e?.name ?? '',
    email: e?.email ?? '',
    phone: e?.phone ?? '',
    designation: e?.designation ?? '',
    craft: e?.craft ?? '',
    homeTerminalId: e?.homeTerminalId ?? '',
    joiningDate: e?.joiningDate ?? '',
    seniorityDate: e?.seniorityDate ?? '',
    seniorityRank: e?.seniorityRank ?? 1,
    status: e?.status ?? 'ACTIVE',
    qualifications: e?.qualifications ?? [],
    primaryChannel: e?.contactPreferences?.primary ?? 'SMS',
    channels: e?.contactPreferences?.channels ?? ['SMS', 'IN_APP'],
    restrictions: (e?.restrictions ?? []).join('\n'),
    effectiveFrom: format(new Date(), 'yyyy-MM-dd'),
    reason: '',
  };
}

export function EmployeeForm({ open, onOpenChange, employee }: { open: boolean; onOpenChange: (o: boolean) => void; employee?: Employee }) {
  const editing = !!employee;
  const terminals = useTerminals();
  const catalogue = useQualificationCatalogue();
  const canSeniority = usePermission('seniority:write');
  const canQuals = usePermission('qualifications:write');
  const save = useSaveEmployee();
  const form = useForm<EmployeeFormValues>({ resolver: zodResolver(editing ? employeeEditSchema : employeeSchema), defaultValues: toValues(employee) });
  const { register, handleSubmit, control, reset, formState: { errors, isDirty } } = form;

  useEffect(() => {
    if (open) reset(toValues(employee));
  }, [open, employee, reset]);

  const onSubmit = handleSubmit(async (v) => {
    const values: EmployeeInput = {
      number: v.number,
      name: v.name,
      craft: v.craft,
      seniorityDate: v.seniorityDate,
      seniorityRank: v.seniorityRank,
      qualifications: v.qualifications,
      email: v.email || undefined,
      phone: v.phone || undefined,
      designation: v.designation || undefined,
      homeTerminalId: v.homeTerminalId,
      joiningDate: v.joiningDate,
      status: v.status,
      contactPreferences: { primary: v.primaryChannel, channels: v.channels, quietHours: employee?.contactPreferences?.quietHours ?? null },
      restrictions: (v.restrictions ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
    };
    await save.mutateAsync({ original: employee, values, reason: v.reason, effectiveFrom: v.effectiveFrom });
    onOpenChange(false);
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby="emp-form-desc">
        <SheetHeader>
          <SheetTitle>{editing ? `Edit ${employee.name}` : 'Add employee'}</SheetTitle>
          <SheetDescription id="emp-form-desc">
            {editing ? 'Changes are effective-dated and recorded in the employee history.' : 'Creates the employee record. Seniority and qualifications are validated by the backend.'}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <SheetBody className="space-y-6">
            <FormSection title="Identity">
              <FormGrid>
                <Field label="Employee ID" required error={errors.number?.message} htmlFor="f-number">
                  <Input id="f-number" {...register('number')} disabled={editing} autoComplete="off" />
                </Field>
                <Field label="Full name" required error={errors.name?.message} htmlFor="f-name">
                  <Input id="f-name" {...register('name')} autoComplete="off" />
                </Field>
                <Field label="Email" error={errors.email?.message} htmlFor="f-email">
                  <Input id="f-email" type="email" {...register('email')} />
                </Field>
                <Field label="Phone" error={errors.phone?.message} htmlFor="f-phone">
                  <Input id="f-phone" type="tel" {...register('phone')} />
                </Field>
              </FormGrid>
            </FormSection>
            <FormSection title="Employment">
              <FormGrid>
                <Field label="Classification" required error={errors.craft?.message} htmlFor="f-craft">
                  <NativeSelect id="f-craft" {...register('craft')}>
                    <option value="">Select…</option>
                    {CRAFTS.map((c) => <option key={c}>{c}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Designation" error={errors.designation?.message} htmlFor="f-desig">
                  <Input id="f-desig" {...register('designation')} />
                </Field>
                <Field label="Home terminal" required error={errors.homeTerminalId?.message} htmlFor="f-term">
                  <NativeSelect id="f-term" {...register('homeTerminalId')}>
                    <option value="">Select…</option>
                    {(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Employment status" required htmlFor="f-status">
                  <NativeSelect id="f-status" {...register('status')}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Joining date" required error={errors.joiningDate?.message} htmlFor="f-join">
                  <Input id="f-join" type="date" {...register('joiningDate')} />
                </Field>
              </FormGrid>
            </FormSection>
            <FormSection title="Seniority" description={editing && !canSeniority ? 'You do not have permission to change seniority.' : 'Saved through PUT /api/employees/:id/seniority.'}>
              <FormGrid>
                <Field label="Seniority date" required error={errors.seniorityDate?.message} htmlFor="f-sd">
                  <Input id="f-sd" type="date" {...register('seniorityDate')} disabled={editing && !canSeniority} />
                </Field>
                <Field label="Seniority rank" required error={errors.seniorityRank?.message} htmlFor="f-sr" hint="Final tie-breaking is applied by the backend.">
                  <Input id="f-sr" type="number" min={1} {...register('seniorityRank')} disabled={editing && !canSeniority} />
                </Field>
              </FormGrid>
            </FormSection>
            <FormSection title="Qualifications" description="Codes from the qualification catalogue. Evidence and expiry are managed in Qualifications.">
              <Controller
                control={control}
                name="qualifications"
                render={({ field }) => (
                  <ChipSelect
                    ariaLabel="Qualifications"
                    options={(catalogue.data ?? []).map((q) => ({ value: q.code, label: `${q.code} · ${q.name}` }))}
                    value={field.value}
                    onChange={field.onChange}
                    disabled={editing && !canQuals}
                  />
                )}
              />
            </FormSection>
            <FormSection title="Contact preferences" description="Channels the calling service may use for this employee.">
              <FormGrid>
                <Field label="Enabled channels" required error={errors.channels?.message}>
                  <Controller control={control} name="channels" render={({ field }) => <ChipSelect ariaLabel="Enabled channels" options={CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] }))} value={field.value} onChange={field.onChange} />} />
                </Field>
                <Field label="Primary channel" required error={errors.primaryChannel?.message} htmlFor="f-primary">
                  <NativeSelect id="f-primary" {...register('primaryChannel')}>
                    {CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}
                  </NativeSelect>
                </Field>
              </FormGrid>
            </FormSection>
            <FormSection title="Restrictions" description="One per line, e.g. medical or territory restrictions.">
              <Textarea rows={3} aria-label="Restrictions" {...register('restrictions')} />
            </FormSection>
            {editing && (
              <FormSection title="Change control">
                <div className="mb-2"><MockBadge sources={['employees.update']} /></div>
                <FormGrid>
                  <Field label="Effective from" required error={errors.effectiveFrom?.message} htmlFor="f-eff">
                    <Input id="f-eff" type="date" {...register('effectiveFrom')} />
                  </Field>
                  <Field label="Reason for change" required error={errors.reason?.message} htmlFor="f-reason">
                    <Input id="f-reason" {...register('reason')} placeholder="e.g. Promotion approved by HR" />
                  </Field>
                </FormGrid>
              </FormSection>
            )}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending} disabled={editing && !isDirty}>{editing ? 'Save changes' : 'Create employee'}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
