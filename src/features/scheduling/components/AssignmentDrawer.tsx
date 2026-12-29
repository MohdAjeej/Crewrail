import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { ConfirmDialog, Field, FormGrid, MockBadge, StatusBadge } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { useJobs, usePositions, useTerminals } from '@/features/master-data/api';
import { useDebounce, useOnline } from '@/hooks';
import { usePermission } from '@/lib/auth/store';
import { TZ, isoToLocalInput, localInputToIso } from '@/lib/format';
import type { Assignment, ScheduleValidation } from '@/types/domain';
import { useCancelAssignment, useCreateAssignment, useReplacementRequest, useUpdateAssignment, validateAssignment } from '../api';

const KINDS = ['REGULAR', 'TEMPORARY', 'RELIEF', 'DEADHEAD', 'EXTRA'] as const;
const schema = z
  .object({
    jobId: z.string().min(1, 'Job is required'),
    position: z.string().min(1, 'Position is required'),
    employeeId: z.string().optional(),
    terminalId: z.string().min(1, 'Terminal is required'),
    kind: z.enum(KINDS),
    start: z.string().min(1, 'Start is required'),
    end: z.string().min(1, 'End is required'),
    recurrence: z.string().optional(),
  })
  .refine((v) => !v.start || !v.end || v.end > v.start, { message: 'End must be after start', path: ['end'] });
type V = z.infer<typeof schema>;

export interface DrawerSeed { start?: string; end?: string }

export function AssignmentDrawer({ open, onOpenChange, assignment, seed }: { open: boolean; onOpenChange: (o: boolean) => void; assignment?: Assignment; seed?: DrawerSeed }) {
  const online = useOnline();
  const canWrite = usePermission('schedule:write');
  const employees = useEmployees();
  const jobs = useJobs();
  const positions = usePositions();
  const terminals = useTerminals();
  const create = useCreateAssignment();
  const update = useUpdateAssignment();
  const cancel = useCancelAssignment();
  const replacement = useReplacementRequest();
  const [confirm, setConfirm] = useState<'cancel' | 'replace' | null>(null);
  const [validation, setValidation] = useState<ScheduleValidation | null>(null);
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const defaults = (): V => ({
    jobId: assignment?.jobId ?? '',
    position: assignment?.position ?? '',
    employeeId: assignment?.employeeId ?? '',
    terminalId: assignment?.terminalId ?? '',
    kind: assignment?.kind ?? 'REGULAR',
    start: isoToLocalInput(assignment?.start ?? seed?.start),
    end: isoToLocalInput(assignment?.end ?? seed?.end),
    recurrence: assignment?.recurrence ?? '',
  });
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema), defaultValues: defaults() });
  useEffect(() => { if (open) { reset(defaults()); setValidation(null); } }, [open, assignment, seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const jobId = watch('jobId');
  const job = jobs.data?.find((j) => j.id === jobId);
  useEffect(() => { if (job && !assignment) setValue('terminalId', job.terminalId); }, [job, assignment, setValue]);

  // Live backend validation (conflicts, qualifications, duty/rest). The UI never decides validity itself.
  const watched = watch();
  const probe = useDebounce(JSON.stringify({ employeeId: watched.employeeId, start: watched.start, end: watched.end, position: watched.position, jobId: watched.jobId }), 500);
  useEffect(() => {
    const p = JSON.parse(probe) as Partial<V>;
    if (!open || !p.employeeId || !p.start || !p.end || p.end <= p.start) { setValidation(null); return; }
    let live = true;
    setValidating(true);
    setValidationError(null);
    validateAssignment({ id: assignment?.id, employeeId: p.employeeId, start: localInputToIso(p.start), end: localInputToIso(p.end), position: p.position, jobId: p.jobId })
      .then((r) => live && setValidation(r))
      .catch((e: Error) => live && setValidationError(e.message))
      .finally(() => live && setValidating(false));
    return () => { live = false; };
  }, [probe, open, assignment?.id]);

  const crafts = useMemo(() => new Map((positions.data ?? []).map((p) => [p.name, p.craft])), [positions.data]);
  const pos = watch('position');
  const eligibleEmployees = (employees.data ?? []).filter((e) => e.status === 'ACTIVE' && (!crafts.get(pos) || e.craft === crafts.get(pos)));

  const submit = handleSubmit(async (v) => {
    const payload = {
      jobId: v.jobId,
      jobName: job?.name ?? assignment?.jobName ?? '',
      trainNumber: job?.trainId ? undefined : assignment?.trainNumber,
      position: v.position,
      employeeId: v.employeeId || null,
      terminalId: v.terminalId,
      kind: v.kind,
      start: localInputToIso(v.start),
      end: localInputToIso(v.end),
      recurrence: v.recurrence || null,
      status: assignment?.status ?? 'PLANNED',
    };
    if (assignment) await update.mutateAsync({ params: { id: assignment.id }, body: payload });
    else await create.mutateAsync({ body: payload });
    onOpenChange(false);
  });
  const blocked = !!validation && !validation.valid;
  const readOnly = !canWrite || assignment?.status === 'CANCELLED' || assignment?.status === 'COMPLETED';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby="asg-desc">
        <SheetHeader>
          <SheetTitle>{assignment ? `${assignment.trainNumber ?? assignment.jobName} · ${assignment.position}` : 'New assignment'}</SheetTitle>
          <SheetDescription id="asg-desc" className="flex flex-wrap items-center gap-2">
            Times in {TZ}. {assignment && <StatusBadge status={assignment.status} />} <MockBadge sources={[assignment ? 'schedule.update' : 'schedule.create', 'schedule.validate']} />
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <SheetBody className="space-y-5">
            <fieldset disabled={readOnly} className="space-y-4">
              <FormGrid>
                <Field label="Job" required error={errors.jobId?.message} htmlFor="a-job" className="sm:col-span-2">
                  <NativeSelect id="a-job" {...register('jobId')}>
                    <option value="">Select job…</option>
                    {(jobs.data ?? []).map((j) => <option key={j.id} value={j.id}>{j.code} · {j.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Position" required error={errors.position?.message} htmlFor="a-pos">
                  <NativeSelect id="a-pos" {...register('position')}>
                    <option value="">Select…</option>
                    {(positions.data ?? []).filter((p) => !job || job.positions.includes(p.code) || job.positions.includes(p.name)).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Assignment type" required htmlFor="a-kind">
                  <NativeSelect id="a-kind" {...register('kind')}>{KINDS.map((k) => <option key={k} value={k}>{k.charAt(0) + k.slice(1).toLowerCase()}</option>)}</NativeSelect>
                </Field>
                <Field label="Employee" htmlFor="a-emp" hint="Leave empty to create an uncovered assignment." className="sm:col-span-2">
                  <NativeSelect id="a-emp" {...register('employeeId')}>
                    <option value="">Uncovered</option>
                    {eligibleEmployees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.number} · {e.craft}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Start" required error={errors.start?.message} htmlFor="a-start"><Input id="a-start" type="datetime-local" {...register('start')} /></Field>
                <Field label="End" required error={errors.end?.message} htmlFor="a-end"><Input id="a-end" type="datetime-local" {...register('end')} /></Field>
                <Field label="Terminal" required error={errors.terminalId?.message} htmlFor="a-term">
                  <NativeSelect id="a-term" {...register('terminalId')}>
                    <option value="">Select…</option>
                    {(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Recurrence" htmlFor="a-rec" hint="e.g. Weekdays, or blank for one-off">
                  <NativeSelect id="a-rec" {...register('recurrence')}>
                    <option value="">One-off</option>
                    <option value="DAILY">Daily</option>
                    <option value="WEEKDAYS">Weekdays</option>
                    <option value="WEEKLY">Weekly</option>
                  </NativeSelect>
                </Field>
              </FormGrid>
            </fieldset>

            <section aria-live="polite" className="rounded-lg border p-3">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">Backend validation {validating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}</p>
              {validationError ? <p className="text-sm text-destructive">Validation unavailable: {validationError}. The backend will validate again on save.</p>
                : !validation ? <p className="text-sm text-muted-foreground">Choose an employee and times to check conflicts, qualifications and duty/rest.</p>
                : (
                  <ul className="space-y-1.5 text-sm">
                    {validation.valid && !validation.warnings.length && <li className="flex items-center gap-2 text-success"><CheckCircle2 className="h-4 w-4" />No conflicts found</li>}
                    {validation.conflicts.map((c) => <li key={c} className="flex items-start gap-2 text-destructive"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{c}</li>)}
                    {validation.warnings.map((w) => <li key={w} className="flex items-start gap-2 text-amber-600 dark:text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</li>)}
                    {validation.ruleVersion && <li className="text-xs text-muted-foreground">Rule version {validation.ruleVersion}</li>}
                  </ul>
                )}
            </section>
            {assignment?.warnings.length ? (
              <section className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm">
                <p className="mb-1 font-semibold">Current warnings</p>
                <ul className="list-inside list-disc">{assignment.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </section>
            ) : null}
          </SheetBody>
          <SheetFooter className="flex-wrap">
            {assignment && canWrite && assignment.status !== 'CANCELLED' && (
              <div className="mr-auto flex gap-2">
                <Button endpoint="schedule.replacement" type="button" variant="outline" size="sm" onClick={() => setConfirm('replace')} disabled={!online}>Request replacement</Button>
                <Button endpoint="schedule.cancel" type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirm('cancel')} disabled={!online}>Cancel assignment</Button>
              </div>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            {!readOnly && <Button endpoint={assignment ? 'schedule.update' : 'schedule.create'} type="submit" disabled={blocked || !online} title={blocked ? 'Resolve conflicts reported by the backend' : !online ? 'Unavailable offline' : undefined} loading={create.isPending || update.isPending}>{assignment ? 'Save changes' : 'Create assignment'}</Button>}
          </SheetFooter>
        </form>
        <ConfirmDialog
          open={confirm === 'cancel'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title="Cancel this assignment?"
          description="The employee is released and the position becomes uncovered. This is audited."
          confirmLabel="Cancel assignment"
          destructive
          requireReason
          loading={cancel.isPending}
          onConfirm={async ({ reason }) => { await cancel.mutateAsync({ params: { id: assignment!.id }, body: { reason } }); setConfirm(null); onOpenChange(false); }}
        />
        <ConfirmDialog
          open={confirm === 'replace'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title="Request a replacement?"
          description="The backend creates a vacancy for this assignment so it can be filled through crew calling."
          confirmLabel="Create vacancy"
          requireReason
          loading={replacement.isPending}
          onConfirm={async ({ reason }) => { await replacement.mutateAsync({ params: { id: assignment!.id }, body: { reason } }); setConfirm(null); onOpenChange(false); }}
        />
      </SheetContent>
    </Sheet>
  );
}
