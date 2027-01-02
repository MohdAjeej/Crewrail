import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ChipSelect, CodesField, Field, FormGrid, IdField, MockBadge } from '@/components/common';
import { useOnline } from '@/hooks';
import { ApiError } from '@/lib/api/errors';
import { TZ_LABEL } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCreateRecord, useFieldOptions, useUpdateRecord } from './api';
import { buildRegisterSchema, toFormValues, toPayload, type FormValues } from './model';
import type { RegisterConfig, RegisterRecord } from './types';

export function RegisterForm({ config, open, onOpenChange, record, preset, title }: {
  config: RegisterConfig; open: boolean; onOpenChange: (o: boolean) => void; record?: RegisterRecord;
  /** Values filled in for a new record. */
  preset?: Record<string, unknown>; title?: string;
}) {
  const fields = useMemo(() => config.fields.filter((f) => !f.readOnly), [config]);
  const options = useFieldOptions(fields);
  const create = useCreateRecord(config);
  const update = useUpdateRecord(config);
  const online = useOnline();
  const schema = useMemo(() => buildRegisterSchema(fields), [fields]);
  const initial = () => toFormValues(fields, record, { ...config.defaults, ...preset });
  const { register, control, handleSubmit, reset, setError, watch, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: initial() });
  useEffect(() => { if (open) reset(initial()); }, [open, record, preset]); // eslint-disable-line react-hooks/exhaustive-deps
  const values = watch();
  const noun = config.singular.toLowerCase();
  const endpoint = record ? (`${config.key}.update` as const) : (`${config.key}.create` as const);
  const prefix = `r-${config.key.replace(/\W/g, '-')}`;

  const submit = handleSubmit(async (v) => {
    const body = toPayload(fields, v);
    try {
      if (record) await update.mutateAsync({ params: { id: record.id }, body });
      else await create.mutateAsync({ body });
      onOpenChange(false);
    } catch (e) {
      // The message itself is shown as a notification; here the named fields are marked.
      if (e instanceof ApiError) for (const [k, message] of Object.entries(e.fieldErrors ?? {})) if (fields.some((f) => f.key === k)) setError(k, { message });
    }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby={`${prefix}-desc`}>
        <SheetHeader>
          <SheetTitle>{title ?? (record ? `Edit ${noun}` : `Add ${noun}`)}</SheetTitle>
          <SheetDescription id={`${prefix}-desc`} className="flex flex-wrap items-center gap-2">
            {fields.some((f) => f.type === 'datetime') ? `Times in ${TZ_LABEL}.` : config.description} <MockBadge sources={[endpoint]} />
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <SheetBody>
            <FormGrid>
              {fields.map((f) => {
                const id = `${prefix}-${f.key}`;
                const disabled = !!record && f.immutable;
                const required = f.required || (f.requiredWhen ? f.requiredWhen.in.includes(String(values[f.requiredWhen.key])) : false);
                return (
                  <Field key={f.key} label={f.label} required={required} error={errors[f.key]?.message as string | undefined} hint={f.hint} htmlFor={id} className={cn((f.full || f.type === 'textarea' || f.type === 'multi') && 'sm:col-span-2')}>
                    {f.type === 'multi' ? (
                      <Controller control={control} name={f.key} render={({ field }) => f.source
                        ? <CodesField source={f.source} ariaLabel={f.label} noun={f.noun ?? f.label.toLowerCase()} options={options[f.key]} value={field.value as string[]} onChange={field.onChange} disabled={disabled} />
                        : <ChipSelect ariaLabel={f.label} options={options[f.key]} value={field.value as string[]} onChange={field.onChange} disabled={disabled} />} />
                    ) : f.type === 'switch' ? (
                      <Controller control={control} name={f.key} render={({ field }) => <Switch id={id} checked={field.value === true} onCheckedChange={field.onChange} disabled={disabled} />} />
                    ) : f.source ? (
                      <IdField id={id} source={f.source} noun={f.noun ?? f.label.toLowerCase()} options={options[f.key]} disabled={disabled} {...register(f.key)} />
                    ) : f.type === 'select' ? (
                      <NativeSelect id={id} disabled={disabled} {...register(f.key)}>
                        <option value="">{required ? 'Select…' : 'None'}</option>
                        {options[f.key].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </NativeSelect>
                    ) : f.type === 'textarea' ? (
                      <Textarea id={id} rows={3} maxLength={4000} disabled={disabled} {...register(f.key)} />
                    ) : (
                      <Input id={id} type={f.type === 'datetime' ? 'datetime-local' : f.type} min={f.min} max={f.max} disabled={disabled} {...register(f.key)} />
                    )}
                  </Field>
                );
              })}
            </FormGrid>
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" endpoint={endpoint} disabled={!online} loading={create.isPending || update.isPending}>{record ? 'Save changes' : `Save ${noun}`}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
