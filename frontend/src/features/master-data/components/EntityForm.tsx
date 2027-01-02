import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { ChipSelect, CodesField, Field, FormGrid, MockBadge } from '@/components/common';
import { useQualificationCatalogue } from '@/features/qualifications/api';
import { isoToLocalInput, localInputToIso } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useMasterList, useSaveMaster, useTerminals, type EntityMap, contractOnly, masterIds } from '../api';
import { CRAFTS, DAYS, ENTITY_CONFIG, type EntityKey, type FieldDef, type OptionSource } from '../config';

const TIMEZONES = ['America/Toronto', 'America/Winnipeg', 'America/Edmonton', 'America/Vancouver', 'America/Halifax'];

function useOptions(): Record<OptionSource, { value: string; label: string }[]> {
  const terminals = useTerminals();
  const trains = useMasterList('trains');
  const positions = useMasterList('positions');
  const quals = useQualificationCatalogue();
  return {
    terminals: (terminals.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    trains: (trains.data ?? []).map((t) => ({ value: t.id, label: `${t.number} · ${t.symbol}` })),
    positions: (positions.data ?? []).map((p) => ({ value: p.code, label: p.name })),
    qualifications: (quals.data ?? []).map((q) => ({ value: q.code, label: q.code })),
    crafts: CRAFTS.map((c) => ({ value: c, label: c })),
    days: DAYS.map((d) => ({ value: d, label: d })),
    jobTypes: ['ROAD', 'YARD', 'PASSENGER', 'WORK_TRAIN', 'RELIEF'].map((v) => ({ value: v, label: v.replace('_', ' ') })),
    status: ['ACTIVE', 'INACTIVE'].map((v) => ({ value: v, label: v })),
    trainStatus: ['SCHEDULED', 'RUNNING', 'DELAYED', 'CANCELLED', 'COMPLETED'].map((v) => ({ value: v, label: v })),
    timezones: TIMEZONES.map((v) => ({ value: v, label: v })),
  };
}

function buildSchema(fields: FieldDef[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    let s: z.ZodTypeAny;
    if (f.type === 'number') s = z.coerce.number({ invalid_type_error: `${f.label} must be a number` }).min(f.min ?? -Infinity, `${f.label} must be at least ${f.min}`);
    else if (f.type === 'multi') s = z.array(z.string());
    else if (f.type === 'switch') s = z.boolean();
    else if (f.type === 'time') s = f.required ? z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm') : z.string().optional();
    else s = f.required ? z.string().trim().min(1, `${f.label} is required`) : z.string().optional();
    shape[f.key] = s;
  }
  const obj = z.object(shape);
  return fields.some((f) => f.key === 'arrivalAt')
    ? obj.refine((v) => !v.departureAt || !v.arrivalAt || String(v.arrivalAt) > String(v.departureAt), { message: 'Arrival must be after departure', path: ['arrivalAt'] })
    : obj;
}

export function EntityForm<E extends EntityKey>({ entity, open, onOpenChange, record }: { entity: E; open: boolean; onOpenChange: (o: boolean) => void; record?: EntityMap[E] }) {
  const cfg = ENTITY_CONFIG[entity] as unknown as { singular: string; fields: FieldDef[]; defaults: Record<string, unknown>; contractFields?: string[] };
  const endpoint = record ? masterIds.updateId[entity] : masterIds.createId[entity];
  const accepted = contractOnly(endpoint) ? cfg.contractFields : undefined;
  const unsupported = (key: string) => !!accepted && !accepted.includes(key);
  const options = useOptions();
  const save = useSaveMaster(entity);
  const schema = useMemo(() => buildSchema(cfg.fields.map((f) => (accepted && !accepted.includes(f.key) ? { ...f, required: false, min: undefined } : f))), [cfg.fields, accepted]);
  const toForm = (r?: Record<string, unknown>) =>
    Object.fromEntries(
      cfg.fields.map((f) => {
        const v = r?.[f.key] ?? cfg.defaults[f.key];
        if (f.type === 'datetime') return [f.key, isoToLocalInput(v as string | undefined)];
        if (f.type === 'multi') return [f.key, (v as string[] | undefined) ?? []];
        if (f.type === 'switch') return [f.key, Boolean(v)];
        return [f.key, v ?? ''];
      }),
    );
  const form = useForm<Record<string, unknown>>({ resolver: zodResolver(schema), defaultValues: toForm(record as Record<string, unknown> | undefined) });
  const { register, control, handleSubmit, reset, formState: { errors } } = form;
  useEffect(() => {
    if (open) reset(toForm(record as Record<string, unknown> | undefined));
  }, [open, record]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit(async (v) => {
    const values: Record<string, unknown> = { ...v };
    for (const f of cfg.fields) {
      if (f.type === 'datetime' && values[f.key]) values[f.key] = localInputToIso(values[f.key] as string);
      if (values[f.key] === '') values[f.key] = undefined;
    }
    const id = (record as { id?: string } | undefined)?.id;
    await save.mutateAsync({ id, values: values as Partial<EntityMap[E]> });
    toast.success(`${cfg.singular} ${id ? 'updated' : 'created'}`);
    onOpenChange(false);
  });
  const err = (k: string) => errors[k]?.message as string | undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby="ent-desc">
        <SheetHeader>
          <SheetTitle>{record ? `Edit ${cfg.singular.toLowerCase()}` : `Add ${cfg.singular.toLowerCase()}`}</SheetTitle>
          <SheetDescription id="ent-desc" className="flex items-center gap-2">
            {record ? 'Changes are recorded in the audit log.' : 'Codes must be unique; the backend rejects duplicates.'} <MockBadge sources={[endpoint]} />
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <SheetBody>
            <FormGrid>
              {cfg.fields.map((f) => {
                const id = `m-${f.key}`;
                const disabled = (!!record && f.immutable) || unsupported(f.key);
                return (
                  <Field key={f.key} label={f.label} required={f.required && !unsupported(f.key)} error={err(f.key)} hint={unsupported(f.key) ? 'Not supported by the backend yet' : f.hint} htmlFor={id} className={cn(f.full && 'sm:col-span-2')}>
                    {f.type === 'select' ? (
                      <NativeSelect id={id} {...register(f.key)} disabled={disabled}>
                        <option value="">{f.required ? 'Select…' : 'None'}</option>
                        {options[f.options!].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </NativeSelect>
                    ) : f.type === 'multi' ? (
                      <Controller control={control} name={f.key} render={({ field }) => f.options === 'qualifications' ? <CodesField ariaLabel={f.label} source="qualifications.catalogue" noun="qualification codes" options={options.qualifications} value={field.value as string[]} onChange={field.onChange} disabled={disabled} /> : <ChipSelect disabled={disabled} ariaLabel={f.label} options={options[f.options!]} value={field.value as string[]} onChange={field.onChange} />} />
                    ) : f.type === 'switch' ? (
                      <Controller control={control} name={f.key} render={({ field }) => <Switch id={id} disabled={disabled} checked={field.value as boolean} onCheckedChange={field.onChange} />} />
                    ) : f.type === 'textarea' ? (
                      <Textarea id={id} rows={3} {...register(f.key)} disabled={disabled} />
                    ) : (
                      <Input id={id} type={f.type === 'datetime' ? 'datetime-local' : f.type} min={f.min} {...register(f.key)} disabled={disabled} />
                    )}
                  </Field>
                );
              })}
            </FormGrid>
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" endpoint={endpoint} loading={save.isPending}>{record ? 'Save changes' : `Create ${cfg.singular.toLowerCase()}`}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
