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
import { useJobs, useMasterList, usePositions, useTerminals, useTrains } from '@/features/master-data/api';
import { useBoards } from '@/features/boards/api';
import { endpointAvailable } from '@/lib/api/client';
import { assignmentPayload, type AssignmentBody } from '@/lib/api/payloads';
import { useDebounce, useOnline } from '@/hooks';
import { usePermission } from '@/lib/auth/store';
import { TZ, isoToLocalInput, localInputToIso } from '@/lib/format';
import type { Assignment, ScheduleValidation } from '@/types/domain';
import { assignmentLabel, passed, useCancelAssignment, useCreateAssignment, useReplacementRequest, useUpdateAssignment, validateAssignment } from '../api';

const KINDS = ['REGULAR', 'TEMPORARY', 'RELIEF', 'DEADHEAD', 'EXTRA'] as const;
const schema = z
  .object({
    jobId: z.string().min(1, 'Job is required'),
    trainId: z.string().optional(),
    boardId: z.string().optional(),
    position: z.string().optional(),
    employeeId: z.string().optional(),
    terminalId: z.string().optional(),
    kind: z.enum(KINDS),
    assignmentTypeId: z.string().optional(),
    start: z.string().min(1, 'Start is required'),
    end: z.string().min(1, 'End is required'),
    recurrence: z.string().optional(),
  })
  .refine((v) => !v.start || !v.end || v.end > v.start, { message: 'End must be after start', path: ['end'] });
type V = z.infer<typeof schema>;
/** New assignments need a crew member: the contract has no uncovered assignment. */
const createSchema = schema.refine((v) => !!v.employeeId, { message: 'Employee is required', path: ['employeeId'] });
const NOT_SUPPORTED = 'Not supported by the backend yet';

export interface DrawerSeed { start?: string; end?: string }

export function AssignmentDrawer({ open, onOpenChange, assignment, seed }: { open: boolean; onOpenChange: (o: boolean) => void; assignment?: Assignment; seed?: DrawerSeed }) {
  const online = useOnline();
  const canWrite = usePermission('schedule:write');
  const employees = useEmployees();
  const jobs = useJobs();
  const positions = usePositions();
  const terminals = useTerminals();
  const types = useMasterList('assignmentTypes');
  const trains = useTrains();
  const boards = useBoards();
  // Changing an existing assignment, and the fields below marked "not supported", need an API the backend does not have.
  const editable = !!assignment && endpointAvailable('schedule.update');
  const create = useCreateAssignment();
  const update = useUpdateAssignment();
  const cancel = useCancelAssignment();
  const replacement = useReplacementRequest();
  const [confirm, setConfirm] = useState<'cancel' | 'replace' | null>(null);
  /** The verdict together with the exact body it was given for. */
  const [checked, setChecked] = useState<{ key: string; result: ScheduleValidation } | null>(null);
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const defaults = (): V => ({
    jobId: assignment?.jobId ?? '',
    trainId: assignment?.trainId ?? '',
    boardId: assignment?.boardId ?? '',
    position: assignment?.position ?? '',
    employeeId: assignment?.employeeId ?? '',
    terminalId: assignment?.terminalId ?? '',
    kind: assignment && assignment.kind !== 'UNKNOWN' ? assignment.kind : 'REGULAR',
    assignmentTypeId: assignment?.assignmentTypeId ?? '',
    start: isoToLocalInput(assignment?.start ?? seed?.start),
    end: isoToLocalInput(assignment?.end ?? seed?.end),
    recurrence: assignment?.recurrence ?? '',
  });
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<V>({ resolver: zodResolver(assignment ? schema : createSchema), defaultValues: defaults() });
  useEffect(() => { if (open) { reset(defaults()); setChecked(null); setValidationError(null); } }, [open, assignment, seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const jobId = watch('jobId');
  const job = jobs.data?.find((j) => j.id === jobId);
  useEffect(() => { if (job && !assignment) { setValue('terminalId', job.terminalId); if (job.trainId) setValue('trainId', job.trainId); } }, [job, assignment, setValue]);

  // Live backend validation (conflicts, qualifications, duty/rest). The UI never decides validity itself.
  const readOnly = !canWrite || (!!assignment && !editable) || assignment?.status === 'CANCELLED' || assignment?.status === 'COMPLETED';
  const contractBody = (v: V): AssignmentBody => assignmentPayload({ employeeId: v.employeeId || undefined, jobId: v.jobId, trainId: v.trainId || undefined, boardId: v.boardId || undefined, kind: v.kind, startAt: localInputToIso(v.start), endAt: localInputToIso(v.end) });
  const watched = watch();
  const complete = !!watched.employeeId && !!watched.jobId && !!watched.start && !!watched.end && watched.end > watched.start;
  const key = complete ? JSON.stringify(contractBody(watched)) : '';
  const probe = useDebounce(key, 500);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open || readOnly || !probe) return;
    let live = true;
    setValidating(true);
    setValidationError(null);
    validateAssignment(JSON.parse(probe) as AssignmentBody, assignment?.id)
      .then((result) => live && setChecked({ key: probe, result }))
      .catch((e: Error) => live && setValidationError(e.message))
      .finally(() => live && setValidating(false));
    return () => { live = false; setValidating(false); };
  }, [probe, open, readOnly, assignment?.id, attempt]);
  // A verdict counts only for the values it was given for.
  const validation = checked && checked.key === key ? checked.result : null;

  const crafts = useMemo(() => new Map((positions.data ?? []).map((p) => [p.name, p.craft])), [positions.data]);
  const pos = watch('position');
  const eligibleEmployees = (employees.data ?? []).filter((e) => !['INACTIVE', 'TERMINATED', 'SUSPENDED'].includes(e.status) && (!pos || !crafts.get(pos) || e.craft === crafts.get(pos)));

  const submit = handleSubmit(async (v) => {
    if (!assignment) {
      const body = contractBody(v);
      if (!passed(validation) || checked?.key !== JSON.stringify(body)) return;
      await create.mutateAsync({ body });
      onOpenChange(false);
      return;
    }
    const payload = {
      trainId: v.trainId || undefined,
      boardId: v.boardId || undefined,
      jobId: v.jobId,
      jobName: job?.name ?? assignment?.jobName ?? '',
      trainNumber: job?.trainId ? undefined : assignment?.trainNumber,
      position: v.position,
      employeeId: v.employeeId || null,
      terminalId: v.terminalId,
      kind: v.kind,
      assignmentTypeId: v.assignmentTypeId || null,
      start: localInputToIso(v.start),
      end: localInputToIso(v.end),
      recurrence: v.recurrence || null,
      status: assignment?.status ?? 'PLANNED',
    };
    await update.mutateAsync({ params: { id: assignment.id }, body: payload });
    onOpenChange(false);
  });
  // Saving is possible only after the backend has confirmed exactly these values.
  const blocked = (!assignment || !!watched.employeeId) && !passed(validation);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby="asg-desc">
        <SheetHeader>
          <SheetTitle>{assignment ? assignmentLabel(assignment) : 'New assignment'}</SheetTitle>
          <SheetDescription id="asg-desc" className="flex flex-wrap items-center gap-2">
            Times in {TZ}. {assignment && <StatusBadge status={assignment.status} />} <MockBadge sources={[assignment ? 'schedule.list' : 'schedule.create', 'schedule.validate']} />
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
                <Field label="Train" htmlFor="a-train" hint="Leave empty for work without a train">
                  <NativeSelect id="a-train" {...register('trainId')}>
                    <option value="">None</option>
                    {(trains.data ?? []).map((t) => <option key={t.id} value={t.id}>{[t.number, t.symbol].filter(Boolean).join(' · ')}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Board" htmlFor="a-board">
                  <NativeSelect id="a-board" {...register('boardId')}>
                    <option value="">None</option>
                    {(boards.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Position" htmlFor="a-pos" hint={editable ? undefined : NOT_SUPPORTED}>
                  <NativeSelect id="a-pos" {...register('position')} disabled={!editable}>
                    <option value="">Select…</option>
                    {(positions.data ?? []).filter((p) => !job || !job.positions.length || job.positions.includes(p.code) || job.positions.includes(p.name)).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Kind" required htmlFor="a-kind">
                  <NativeSelect id="a-kind" {...register('kind')}>{KINDS.map((k) => <option key={k} value={k}>{k.charAt(0) + k.slice(1).toLowerCase()}</option>)}</NativeSelect>
                </Field>
                <Field label="Assignment type" htmlFor="a-type" hint={editable ? 'Set up under Master data' : NOT_SUPPORTED}>
                  <NativeSelect id="a-type" {...register('assignmentTypeId')} disabled={!editable}>
                    <option value="">None</option>
                    {(types.data ?? []).filter((t) => t.status === 'ACTIVE' || t.id === assignment?.assignmentTypeId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Employee" required={!assignment} error={errors.employeeId?.message} htmlFor="a-emp" hint={editable ? 'Leave empty to leave the assignment uncovered.' : undefined} className="sm:col-span-2">
                  <NativeSelect id="a-emp" {...register('employeeId')}>
                    <option value="">{assignment ? 'Uncovered' : 'Select employee…'}</option>
                    {eligibleEmployees.map((e) => <option key={e.id} value={e.id}>{[e.name, e.number, e.craft].filter(Boolean).join(' · ')}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Start" required error={errors.start?.message} htmlFor="a-start"><Input id="a-start" type="datetime-local" {...register('start')} /></Field>
                <Field label="End" required error={errors.end?.message} htmlFor="a-end"><Input id="a-end" type="datetime-local" {...register('end')} /></Field>
                <Field label="Terminal" htmlFor="a-term" hint={editable ? undefined : 'Follows from the job'}>
                  <NativeSelect id="a-term" {...register('terminalId')} disabled={!editable}>
                    <option value="">Select…</option>
                    {(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Recurrence" htmlFor="a-rec" hint={editable ? 'e.g. Weekdays, or blank for one-off' : NOT_SUPPORTED}>
                  <NativeSelect id="a-rec" {...register('recurrence')} disabled={!editable}>
                    <option value="">One-off</option>
                    <option value="DAILY">Daily</option>
                    <option value="WEEKDAYS">Weekdays</option>
                    <option value="WEEKLY">Weekly</option>
                  </NativeSelect>
                </Field>
              </FormGrid>
            </fieldset>

            {readOnly && assignment && !editable && canWrite && <p role="note" className="rounded-lg border bg-muted/40 p-3 text-sm">The backend cannot change an assignment yet. Cancel it and create a new one instead.</p>}
            {!readOnly && <section aria-live="polite" className="rounded-lg border p-3">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">Backend validation {validating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}</p>
              {validationError ? <p className="text-sm text-destructive">Validation unavailable: {validationError} The assignment cannot be saved until it has been checked. <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => setAttempt((n) => n + 1)}>Try again</Button></p>
                : !validation ? <p className="text-sm text-muted-foreground">Choose a job, employee and times to check conflicts, qualifications and duty/rest.</p>
                : (
                  <ul className="space-y-1.5 text-sm">
                    {validation.valid === null && <li className="flex items-start gap-2 text-destructive"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />The backend gave no verdict, so this assignment cannot be saved.</li>}
                    {validation.valid === false && !validation.conflicts.length && <li className="flex items-start gap-2 text-destructive"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />The backend does not allow this assignment. It gave no reason.</li>}
                    {passed(validation) && !validation.warnings.length && <li className="flex items-center gap-2 text-success"><CheckCircle2 className="h-4 w-4" />No conflicts found</li>}
                    {validation.conflicts.map((c) => <li key={c} className="flex items-start gap-2 text-destructive"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{c}</li>)}
                    {validation.warnings.map((w) => <li key={w} className="flex items-start gap-2 text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</li>)}
                    {validation.ruleVersion && <li className="text-xs text-muted-foreground">Rule version {validation.ruleVersion}</li>}
                  </ul>
                )}
            </section>}
            {assignment?.warnings.length ? (
              <section className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm">
                <p className="mb-1 font-semibold">Current warnings</p>
                <ul className="list-inside list-disc">{assignment.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </section>
            ) : null}
          </SheetBody>
          <SheetFooter className="flex-wrap">
            {assignment && canWrite && !['CANCELLED', 'COMPLETED'].includes(assignment.status) && (
              <div className="mr-auto flex gap-2">
                <Button endpoint="schedule.replacement" type="button" variant="outline" size="sm" onClick={() => setConfirm('replace')} disabled={!online}>Request replacement</Button>
                <Button endpoint="schedule.cancel" type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirm('cancel')} disabled={!online}>Cancel assignment</Button>
              </div>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            {!readOnly && <Button endpoint={assignment ? 'schedule.update' : 'schedule.create'} type="submit" disabled={blocked || !online} title={blocked ? 'The backend has to confirm this assignment first' : !online ? 'Unavailable offline' : undefined} loading={create.isPending || update.isPending}>{assignment ? 'Save changes' : 'Create assignment'}</Button>}
          </SheetFooter>
        </form>
        <ConfirmDialog
          open={confirm === 'cancel'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title="Cancel this assignment?"
          description="The employee is released and the position becomes uncovered. This is audited."
          confirmLabel="Cancel assignment"
          destructive
          loading={cancel.isPending}
          onConfirm={async () => { await cancel.mutateAsync({ params: { id: assignment!.id } }); setConfirm(null); onOpenChange(false); }}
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
