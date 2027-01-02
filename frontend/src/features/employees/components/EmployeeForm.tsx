import { useEffect } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { ChipSelect, CodesField, Field, FormGrid, FormSection } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { useQualificationCatalogue } from '@/features/qualifications/api';
import { usePermission } from '@/lib/auth/store';
import { CRAFTS, CHANNEL_LABEL } from '@/lib/constants';
import { contactPreferencesText, employeeProfilePayload, restrictionsText } from '@/lib/api/payloads';
import type { Employee } from '@/types/domain';
import { employeeEditSchema, employeeSchema, type EmployeeFormValues } from '../schema';
import { parseRestrictions, useSaveEmployee } from '../api';

const STATUSES = ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE', 'TERMINATED'] as const;
const NOT_SUPPORTED = 'Not supported by the backend yet';
const WHEN_EDITING = 'Set it after creating the employee';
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
    seniorityRank: e?.seniorityRank ?? null,
    status: e?.status ?? (e ? 'UNKNOWN' : 'ACTIVE'),
    qualifications: e?.qualifications ?? [],
    primaryChannel: e?.contactPreferences?.primary ?? 'SMS',
    channels: e?.contactPreferences?.channels ?? [],
    restrictions: (e?.restrictions ?? []).join('\n'),
    restrictionsProvided: e ? !!e.restrictionsProvided : undefined,
  };
}

export function EmployeeForm({ open, onOpenChange, employee }: { open: boolean; onOpenChange: (o: boolean) => void; employee?: Employee }) {
  // The create API has no status, terminal, restrictions or contact fields; the update API has.
  const editing = !!employee;
  const terminals = useTerminals();
  const catalogue = useQualificationCatalogue();
  const canSeniority = usePermission('seniority:write');
  const canQuals = usePermission('qualifications:write');
  const save = useSaveEmployee();
  const form = useForm<EmployeeFormValues>({ resolver: zodResolver(editing ? employeeEditSchema : employeeSchema) as unknown as Resolver<EmployeeFormValues>, defaultValues: toValues(employee) });
  const { register, handleSubmit, control, reset, formState: { errors, isDirty } } = form;

  useEffect(() => {
    if (open) reset(toValues(employee));
  }, [open, employee, reset]);

  const onSubmit = handleSubmit(async (v) => {
    const { number, name, craft, seniorityDate, seniorityRank, qualifications } = v;
    const profile = editing ? employeeProfilePayload({
      name, craft, status: v.status, homeTerminalId: v.homeTerminalId,
      restrictions: restrictionsText(parseRestrictions(v.restrictions)),
      contactPreferences: contactPreferencesText({ primary: v.primaryChannel, channels: v.channels }),
    }) : undefined;
    await save.mutateAsync({ original: employee, values: { number, name, craft, seniorityDate, seniorityRank, qualifications, profile } });
    onOpenChange(false);
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby="emp-form-desc">
        <SheetHeader>
          <SheetTitle>{editing ? `Edit ${employee.name}` : 'Add employee'}</SheetTitle>
          <SheetDescription id="emp-form-desc">
            {editing ? 'Saving replaces the stored profile. Changes appear in the employee history.' : 'Creates the employee record. Seniority and qualifications are validated by the backend.'}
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
                <Field label="Email" error={errors.email?.message} htmlFor="f-email" hint={NOT_SUPPORTED}>
                  <Input id="f-email" type="email" {...register('email')} disabled />
                </Field>
                <Field label="Phone" error={errors.phone?.message} htmlFor="f-phone" hint={NOT_SUPPORTED}>
                  <Input id="f-phone" type="tel" {...register('phone')} disabled />
                </Field>
              </FormGrid>
            </FormSection>
            <FormSection title="Employment">
              <FormGrid>
                <Field label="Classification" required error={errors.craft?.message} htmlFor="f-craft">
                  <NativeSelect id="f-craft" {...register('craft')}>
                    <option value="">Select…</option>
                    {employee?.craft && !(CRAFTS as readonly string[]).includes(employee.craft) && <option>{employee.craft}</option>}
                    {CRAFTS.map((c) => <option key={c}>{c}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Designation" error={errors.designation?.message} htmlFor="f-desig" hint={NOT_SUPPORTED}>
                  <Input id="f-desig" {...register('designation')} disabled />
                </Field>
                <Field label="Home terminal" required={editing} hint={editing ? undefined : WHEN_EDITING} error={errors.homeTerminalId?.message} htmlFor="f-term">
                  <NativeSelect id="f-term" {...register('homeTerminalId')} disabled={!editing}>
                    <option value="">Select…</option>
                    {(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Employment status" required={editing} hint={editing ? undefined : WHEN_EDITING} error={errors.status?.message} htmlFor="f-status">
                  <NativeSelect id="f-status" {...register('status')} disabled={!editing}>
                    {employee?.status === 'UNKNOWN' && <option value="UNKNOWN">Not provided</option>}
                    {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Joining date" hint={NOT_SUPPORTED} error={errors.joiningDate?.message} htmlFor="f-join">
                  <Input id="f-join" type="date" {...register('joiningDate')} disabled />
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
                  <CodesField
                    source="qualifications.catalogue"
                    noun="qualification codes"
                    ariaLabel="Qualifications"
                    options={(catalogue.data ?? []).map((q) => ({ value: q.code, label: `${q.code} · ${q.name}` }))}
                    value={field.value}
                    onChange={field.onChange}
                    disabled={editing && !canQuals}
                  />
                )}
              />
            </FormSection>
            <FormSection title="Contact preferences" description={editing ? 'Channels the calling service may use for this employee.' : WHEN_EDITING}>
              <FormGrid>
                <Field label="Enabled channels" required={editing} error={errors.channels?.message}>
                  <Controller control={control} name="channels" render={({ field }) => <ChipSelect ariaLabel="Enabled channels" options={CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] }))} value={field.value} onChange={field.onChange} disabled={!editing} />} />
                </Field>
                <Field label="Primary channel" required={editing} error={errors.primaryChannel?.message} htmlFor="f-primary">
                  <NativeSelect id="f-primary" {...register('primaryChannel')} disabled={!editing}>
                    {CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}
                  </NativeSelect>
                </Field>
              </FormGrid>
            </FormSection>
            <FormSection title="Restrictions" description={editing ? 'One per line, e.g. medical or territory restrictions.' : WHEN_EDITING}>
              <Textarea rows={3} aria-label="Restrictions" {...register('restrictions')} disabled={!editing} />
              {errors.restrictions?.message && <p role="alert" className="mt-1 text-xs text-destructive">{errors.restrictions.message}</p>}
            </FormSection>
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
