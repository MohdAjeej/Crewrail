import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addDays, format } from 'date-fns';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { ErrorState, Field, FormGrid, MockBadge, PageHeader, TableSkeleton } from '@/components/common';
import { ConflictCheck } from '../components/ConflictCheck';
import { rulePayload } from '@/lib/api/payloads';
import { useTerminals } from '@/features/master-data/api';
import { CRAFTS, RULE_CATEGORIES } from '@/lib/constants';
import type { Rule, RuleCondition } from '@/types/domain';
import { useActiveRules, useDraftRule, useRule, useRuleSchema, useUpdateRule } from '../api';
import { OP_LABEL, OUTCOME_LABEL } from '../utils';

const OPS = ['GT', 'GTE', 'LT', 'LTE', 'EQ', 'NEQ'] as const;
const schema = z
  .object({
    name: z.string().trim(),
    type: z.string().min(1, 'Rule type is required'),
    scopeKind: z.enum(['GLOBAL', 'TERMINAL', 'CRAFT']),
    scopeValue: z.string().optional(),
    outcome: z.enum(['BLOCK', 'HARD_STOP', 'WARNING', 'REQUIRE_APPROVAL', 'DEPRIORITIZE', 'INFO'], { errorMap: () => ({ message: 'Choose an outcome' }) }),
    priority: z.coerce.number().int().min(1).max(5),
    effectiveFrom: z.string().min(1, 'Effective date is required'),
    effectiveTo: z.string().optional(),
    description: z.string().max(1000).optional(),
    conditions: z.array(z.object({ field: z.string().min(1, 'Choose a field'), operator: z.enum(OPS), threshold: z.string().trim().min(1, 'Value required'), unit: z.string() })).min(1, 'Add at least one condition').refine((cs) => new Set(cs.map((c) => c.field)).size === cs.length, 'Use each field only once'),
  })
  .superRefine((v, ctx) => v.conditions.forEach((c, i) => {
    if (c.field === 'maxHours' && !(Number(c.threshold) > 0)) ctx.addIssue({ code: 'custom', path: ['conditions', i, 'threshold'], message: 'Enter a number of hours above 0' });
  }))
  .refine((v) => v.type !== 'MAX_DUTY' || v.conditions.some((c) => c.field === 'maxHours'), { message: 'MAX_DUTY needs a maxHours condition', path: ['type'] })
  .refine((v) => v.scopeKind === 'GLOBAL' || !!v.scopeValue, { message: 'Choose a scope value', path: ['scopeValue'] })
  .refine((v) => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, { message: 'End must be on or after start', path: ['effectiveTo'] });
type V = z.infer<typeof schema>;

function toForm(r?: Rule): V {
  const [kind, val] = (r?.scope ?? 'GLOBAL').split(':');
  return {
    name: r?.name ?? '',
    type: r?.type ?? '',
    scopeKind: (['GLOBAL', 'TERMINAL', 'CRAFT'].includes(kind) ? kind : 'GLOBAL') as V['scopeKind'],
    scopeValue: val ?? '',
    outcome: !r ? 'WARNING' : r.outcome === 'UNKNOWN' ? ('' as V['outcome']) : r.outcome,
    priority: r?.priority ?? 3,
    effectiveFrom: r?.effectiveFrom ?? format(new Date(), 'yyyy-MM-dd'),
    effectiveTo: r?.effectiveTo ?? '',
    description: r?.description ?? '',
    conditions: (r?.conditions ?? []).map((c) => ({ field: c.field, operator: (OPS as readonly string[]).includes(c.operator) ? (c.operator as V['conditions'][number]['operator']) : 'GT', threshold: String(c.threshold), unit: c.unit })),
  };
}

export function RuleEditorPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  /** Revising: a new draft that starts from the values of an existing rule. */
  const sourceId = id ? undefined : search.get('from') ?? undefined;
  // Creating a rule sends only the contract fields; the others exist only in the (proposed) update API.
  const extended = !!id;
  const nav = useNavigate();
  const existing = useRule(id);
  const source = useRule(sourceId);
  const active = useActiveRules(format(new Date(), 'yyyy-MM-dd'));
  const schemaQ = useRuleSchema();
  const terminals = useTerminals();
  const draft = useDraftRule();
  const update = useUpdateRule();
  const form = useForm<V>({ resolver: zodResolver(schema), defaultValues: toForm() });
  const { register, control, handleSubmit, reset, watch, setValue, formState: { errors } } = form;
  const conds = useFieldArray({ control, name: 'conditions' });
  useEffect(() => { if (existing.data) reset(toForm(existing.data)); }, [existing.data, reset]);
  // Fill once: a later background refresh of the source must not overwrite what the user typed.
  const filled = useRef<string>();
  useEffect(() => {
    if (!source.data?.type || filled.current === source.data.id) return;
    filled.current = source.data.id;
    reset({ ...toForm(source.data), effectiveFrom: format(addDays(new Date(), 1), 'yyyy-MM-dd'), effectiveTo: '' });
  }, [source.data, reset]);
  const known = useMemo(() => {
    const rules = active.data ?? [];
    return { types: [...new Set(['MAX_DUTY', ...rules.map((r) => r.type)])].filter(Boolean), fields: [...new Set(['maxHours', ...rules.flatMap((r) => r.conditions.map((c) => c.field))])] };
  }, [active.data]);

  const type = watch('type');
  const scopeKind = watch('scopeKind');
  const typeDef = useMemo(() => schemaQ.data?.types.find((t) => t.type === type), [schemaQ.data, type]);
  // Choices are offered only when the backend's schema lists them; otherwise the value is typed in.
  const listsTypes = schemaQ.isLoading || !!schemaQ.data?.types.length;
  const listsFields = !!typeDef?.fields.length;
  const categories = [...RULE_CATEGORIES, { value: 'UNKNOWN', label: 'Other' }] as { value: string; label: string }[];
  const categoryOf = (c: string) => (RULE_CATEGORIES.some((x) => x.value === c) ? c : 'UNKNOWN');
  const fieldUnit = (key: string) => typeDef?.fields.find((f) => f.key === key)?.unit ?? 'NONE';

  if (id && existing.isLoading) return <TableSkeleton rows={8} cols={2} />;
  if (id && (existing.isError || !existing.data)) return <ErrorState page error={existing.error} onRetry={() => existing.refetch()} />;
  if (existing.data && !['DRAFT', 'SIMULATED'].includes(existing.data.status))
    return <ErrorState page error={new Error(`Rule ${existing.data.id} is ${existing.data.status.toLowerCase()}; only drafts can be edited. Create a new rule version instead.`)} />;

  if (sourceId && source.isLoading) return <TableSkeleton rows={8} cols={2} />;
  if (sourceId && (source.isError || !source.data?.type)) return <ErrorState page error={source.error ?? new Error('This rule cannot be read, so it cannot be used as a starting point. Create a new rule instead.')} />;

  const toBodies = (v: V) => {
    const conditions: RuleCondition[] = v.conditions.map((c) => ({ field: c.field, operator: c.operator, threshold: Number.isNaN(Number(c.threshold)) ? c.threshold : Number(c.threshold), unit: c.unit as RuleCondition['unit'] }));
    const contract = rulePayload({
      type: v.type,
      scope: v.scopeKind === 'GLOBAL' ? 'GLOBAL' : `${v.scopeKind}:${v.scopeValue}`,
      condition: Object.fromEntries(conditions.map((c) => [c.field, c.threshold])),
      outcome: v.outcome,
      effectiveFrom: v.effectiveFrom,
      effectiveTo: v.effectiveTo || null,
    });
    const extra = {
      name: v.name,
      category: (typeDef && typeDef.category !== 'UNKNOWN' ? typeDef.category : undefined) ?? existing.data?.category ?? 'DUTY_HOURS',
      conditions,
      priority: v.priority,
      description: v.description,
    };
    return { contract, extra };
  };
  const submit = handleSubmit(async (v) => {
    const { contract, extra } = toBodies(v);
    const saved = id ? await update.mutateAsync({ params: { id }, body: { ...contract, ...extra } }) : await draft.mutateAsync({ body: contract });
    const ruleId = saved?.id ?? id;
    nav(ruleId ? `/rules/${encodeURIComponent(ruleId)}` : '/rules');
  });

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to={id ? `/rules/${id}` : '/rules'}><ArrowLeft /> {id ? 'Rule' : 'Business rules'}</Link></Button>
      <PageHeader title={id ? `Edit ${existing.data?.name}` : source.data ? `Revise ${source.data.name}` : 'New rule'} description="Saved as a draft. It must be simulated and approved by someone else before it can take effect." sources={[id ? 'rules.update' : 'rules.draft']} />
      {source.data && <p className="rounded-lg border bg-muted/40 p-3 text-sm">Started from {source.data.id}, which stays as it is. The new draft gets its own ID, simulation and approval.</p>}
      <form onSubmit={submit} noValidate className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Definition</CardTitle></CardHeader>
            <CardContent>
              <FormGrid>
                <Field label="Name" error={errors.name?.message} htmlFor="r-name" className="sm:col-span-2" hint={extended ? undefined : 'Not supported by the backend yet'}><Input id="r-name" {...register('name')} disabled={!extended} /></Field>
                <Field label="Rule type" required error={errors.type?.message} htmlFor="r-type" hint={typeDef && categoryOf(typeDef.category) !== 'UNKNOWN' ? `Category: ${RULE_CATEGORIES.find((c) => c.value === typeDef.category)?.label}` : listsTypes ? 'Types are supplied by the backend rule engine.' : 'Type the rule type exactly as the backend defines it, e.g. MAX_DUTY.'}>
                  {!listsTypes ? <><Input id="r-type" list="r-types" {...register('type')} disabled={!!id} autoComplete="off" /><datalist id="r-types">{known.types.map((t) => <option key={t} value={t} />)}</datalist></> : <NativeSelect id="r-type" {...register('type', { onChange: () => setValue('conditions', []) })} disabled={!!id}>
                    <option value="">{schemaQ.isLoading ? 'Loading…' : 'Select…'}</option>
                    {type && !typeDef && <option value={type}>{type}</option>}
                    {categories.map((cat) => {
                      const ts = (schemaQ.data?.types ?? []).filter((t) => categoryOf(t.category) === cat.value);
                      return ts.length ? <optgroup key={cat.value} label={cat.label}>{ts.map((t) => <option key={t.type} value={t.type}>{t.type}</option>)}</optgroup> : null;
                    })}
                  </NativeSelect>}
                </Field>
                <Field label="Outcome when matched" required error={errors.outcome?.message} htmlFor="r-out" hint={extended ? undefined : 'The backend checks that it supports the outcome.'}>
                  <NativeSelect id="r-out" {...register('outcome')}>{!watch('outcome') && <option value="">Select…</option>}{Object.entries(OUTCOME_LABEL).filter(([k]) => k !== 'UNKNOWN').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
                </Field>
                <Field label="Scope" required htmlFor="r-scope" hint={extended ? undefined : scopeKind === 'GLOBAL' ? 'Only the GLOBAL scope is confirmed by the backend.' : 'Kept from the rule you are revising.'}>
                  <NativeSelect id="r-scope" {...register('scopeKind')} disabled={!extended}><option value="GLOBAL">All operations</option><option value="TERMINAL">Terminal</option><option value="CRAFT">Classification</option></NativeSelect>
                </Field>
                {scopeKind !== 'GLOBAL' && (
                  <Field label={scopeKind === 'TERMINAL' ? 'Terminal' : 'Classification'} required error={errors.scopeValue?.message} htmlFor="r-scopev">
                    <NativeSelect id="r-scopev" {...register('scopeValue')} disabled={!extended}>
                      {!extended && watch('scopeValue') && <option value={watch('scopeValue')}>{watch('scopeValue')}</option>}
                      <option value="">Select…</option>
                      {scopeKind === 'TERMINAL' ? (terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>) : CRAFTS.map((c) => <option key={c}>{c}</option>)}
                    </NativeSelect>
                  </Field>
                )}
                <Field label="Priority" htmlFor="r-pri" hint={extended ? '1 = evaluated first' : 'Not supported by the backend yet'}><NativeSelect id="r-pri" {...register('priority')} disabled={!extended}>{[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}</NativeSelect></Field>
                <Field label="Effective from" required error={errors.effectiveFrom?.message} htmlFor="r-from"><Input id="r-from" type="date" {...register('effectiveFrom')} /></Field>
                <Field label="Effective to" error={errors.effectiveTo?.message} htmlFor="r-to" hint="Leave blank for open-ended"><Input id="r-to" type="date" {...register('effectiveTo')} /></Field>
                <Field label="Description / rationale" htmlFor="r-desc" className="sm:col-span-2" hint={extended ? undefined : 'Not supported by the backend yet'}><Textarea id="r-desc" rows={3} {...register('description')} disabled={!extended} placeholder="Reference the collective agreement clause or regulation this implements." /></Field>
              </FormGrid>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Conditions</CardTitle>
              <CardDescription>{extended ? 'All conditions must match (AND). Fields and units come from the backend schema; ' : 'Each row is sent as field: value. The backend decides how a field is compared, e.g. maxHours: 12. '}Values are entered by you — CrewRail has no built-in limits.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {!listsFields && <datalist id="r-fields">{known.fields.map((f) => <option key={f} value={f} />)}</datalist>}
              {conds.fields.map((f, i) => (
                <div key={f.id} className="grid grid-cols-[1.6fr_80px_1fr_90px_auto] items-start gap-2">
                  <Controller control={control} name={`conditions.${i}.field`} render={({ field }) => !listsFields ? (
                    <Input aria-label="Field" value={field.value} onChange={field.onChange} placeholder="e.g. maxHours" list="r-fields" autoComplete="off" aria-invalid={!!errors.conditions?.[i]?.field} />
                  ) : (
                    <NativeSelect aria-label="Field" value={field.value} onChange={(e) => { field.onChange(e.target.value); setValue(`conditions.${i}.unit`, fieldUnit(e.target.value)); }} aria-invalid={!!errors.conditions?.[i]?.field}>
                      <option value="">Field…</option>
                      {field.value && !typeDef?.fields.some((x) => x.key === field.value) && <option value={field.value}>{field.value}</option>}
                      {(typeDef?.fields ?? []).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                    </NativeSelect>
                  )} />
                  {!extended ? <span className="pt-2 text-center text-sm" aria-hidden>:</span> : <NativeSelect aria-label="Operator" {...register(`conditions.${i}.operator`)}>{OPS.map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}</NativeSelect>}
                  <div><Input aria-label="Threshold" {...register(`conditions.${i}.threshold`)} aria-invalid={!!errors.conditions?.[i]?.threshold} />{errors.conditions?.[i]?.threshold && <p className="mt-1 text-xs text-destructive">{errors.conditions[i]?.threshold?.message}</p>}</div>
                  <Input aria-label="Unit" value={watch(`conditions.${i}.unit`)?.toLowerCase()} readOnly className="bg-muted" tabIndex={-1} />
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove condition" onClick={() => conds.remove(i)}><Trash2 /></Button>
                </div>
              ))}
              {errors.conditions?.message && <p className="text-xs text-destructive">{errors.conditions.message}</p>}
              {errors.conditions?.root?.message && <p className="text-xs text-destructive">{errors.conditions.root.message}</p>}
              {type === 'MAX_DUTY' && !watch('conditions').some((c) => c.field === 'maxHours') && <Button type="button" variant="secondary" size="sm" className="mr-2" onClick={() => conds.append({ field: 'maxHours', operator: 'GT', threshold: '', unit: 'HOURS' })}><Plus /> Add maximum hours</Button>}
              <Button type="button" variant="outline" size="sm" disabled={listsTypes && !type} onClick={() => conds.append({ field: '', operator: 'GT', threshold: '', unit: 'NONE' })}><Plus /> Add condition</Button>
              {listsTypes && !type && <p className="text-xs text-muted-foreground">Choose a rule type first.</p>}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card className="sticky top-20">
            <CardHeader><CardTitle>Preview</CardTitle><CardDescription>As it will be sent to the rule engine.</CardDescription></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p><span className="font-semibold">IF</span> {watch('conditions').length ? watch('conditions').map((c, i) => <span key={i}>{i > 0 && <b> AND </b>}<code className="rounded bg-muted px-1">{typeDef?.fields.find((x) => x.key === c.field)?.label ?? (c.field || '…')}{extended ? ` ${OP_LABEL[c.operator]}` : ':'} {c.threshold || '…'} {c.unit !== 'NONE' ? c.unit.toLowerCase() : ''}</code></span>) : <span className="text-muted-foreground">no conditions</span>}</p>
              <p><span className="font-semibold">THEN</span> {OUTCOME_LABEL[watch('outcome')]}</p>
              <p className="text-xs text-muted-foreground">Scope {scopeKind === 'GLOBAL' ? 'all operations' : `${scopeKind.toLowerCase()} ${watch('scopeValue') || '…'}`} · from {watch('effectiveFrom') || '…'}{watch('effectiveTo') ? ` to ${watch('effectiveTo')}` : ''}</p>
              <ConflictCheck getBody={async () => {
                if (!(await form.trigger())) return null;
                const { contract, extra } = toBodies(form.getValues());
                return { ...contract, priority: extra.priority, ...(id ? { id } : {}) };
              }} />
              <div className="flex items-center gap-2 border-t pt-3">
                <MockBadge sources={[id ? 'rules.update' : 'rules.draft']} />
                <Button type="submit" className="ml-auto" endpoint={id ? 'rules.update' : 'rules.draft'} loading={draft.isPending || update.isPending}>{id ? 'Save new version' : 'Save draft'}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
