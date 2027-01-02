import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { ErrorState, Field, FormGrid, PageHeader, TableSkeleton } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { usePermission } from '@/lib/auth/store';
import { env } from '@/lib/env';
import { useOrgSettings, useSaveSettings } from '../api';

const schema = z.object({
  organizationName: z.string().trim().min(2, 'Required'),
  operatingTimezone: z.string().min(1),
  defaultTerminalId: z.string().min(1, 'Required'),
  callResponseWindowMinutes: z.coerce.number().int().min(1, 'At least 1 minute').max(120, 'At most 120 minutes'),
  escalationContacts: z.string().refine((v) => v.split(',').map((x) => x.trim()).filter(Boolean).every((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)), 'Comma-separated email addresses'),
  sessionTimeoutMinutes: z.coerce.number().int().min(5, 'At least 5').max(720, 'At most 720'),
  maskSensitiveData: z.boolean(),
  supportEmail: z.string().email('Enter a valid email'),
});
type F = z.infer<typeof schema>;
const TIMEZONES = ['America/Toronto', 'America/Winnipeg', 'America/Vancouver', 'America/Halifax', 'UTC'];

export function OrganizationPage() {
  const q = useOrgSettings();
  const save = useSaveSettings();
  const terminals = useTerminals();
  const canEdit = usePermission('admin:settings');
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isDirty } } = useForm<F>({ resolver: zodResolver(schema) });
  useEffect(() => { if (q.data) reset({ ...q.data, escalationContacts: q.data.escalationContacts.join(', ') }); }, [q.data, reset]);
  if (q.isLoading) return <TableSkeleton rows={8} cols={2} />;
  if (q.isError) return <ErrorState page error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-5">
      <PageHeader title="Organization settings" description="Organization-wide defaults. Regulatory limits are configured in Business Rules, not here." icon={<Building2 />} sources={['admin.settings']} />
      <form noValidate onSubmit={handleSubmit((v) => save.mutate({ body: { ...v, escalationContacts: v.escalationContacts.split(',').map((x) => x.trim()).filter(Boolean) } }))} className="space-y-4">
        <fieldset disabled={!canEdit} className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>General</CardTitle></CardHeader>
            <CardContent><FormGrid>
              <Field label="Organization name" required error={errors.organizationName?.message} htmlFor="o-name" className="sm:col-span-2"><Input id="o-name" {...register('organizationName')} /></Field>
              <Field label="Operating time zone" required htmlFor="o-tz" hint={`The UI currently displays ${env.timezone} (VITE_DEFAULT_TIMEZONE).`}><NativeSelect id="o-tz" {...register('operatingTimezone')}>{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</NativeSelect></Field>
              <Field label="Default terminal" required error={errors.defaultTerminalId?.message} htmlFor="o-term"><NativeSelect id="o-term" {...register('defaultTerminalId')}><option value="">Select…</option>{(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></Field>
              <Field label="Support email" required error={errors.supportEmail?.message} htmlFor="o-sup" className="sm:col-span-2"><Input id="o-sup" type="email" {...register('supportEmail')} /></Field>
            </FormGrid></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Calling & security</CardTitle><CardDescription>MFA and sign-in policies are managed in Microsoft Entra ID.</CardDescription></CardHeader>
            <CardContent><FormGrid>
              <Field label="Call response window (min)" required error={errors.callResponseWindowMinutes?.message} htmlFor="o-crw"><Input id="o-crw" type="number" {...register('callResponseWindowMinutes')} /></Field>
              <Field label="Session idle timeout (min)" required error={errors.sessionTimeoutMinutes?.message} htmlFor="o-st"><Input id="o-st" type="number" {...register('sessionTimeoutMinutes')} /></Field>
              <Field label="Escalation contacts" error={errors.escalationContacts?.message} htmlFor="o-esc" className="sm:col-span-2"><Input id="o-esc" {...register('escalationContacts')} /></Field>
              <Field label="Mask sensitive employee data by default" htmlFor="o-mask" className="sm:col-span-2"><Switch id="o-mask" checked={!!watch('maskSensitiveData')} onCheckedChange={(c) => setValue('maskSensitiveData', c, { shouldDirty: true })} /></Field>
            </FormGrid></CardContent>
          </Card>
        </fieldset>
        {canEdit && <div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={!isDirty} onClick={() => q.data && reset({ ...q.data, escalationContacts: q.data.escalationContacts.join(', ') })}>Reset</Button><Button endpoint="admin.updateSettings" type="submit" disabled={!isDirty} loading={save.isPending}>Save settings</Button></div>}
      </form>
    </div>
  );
}
