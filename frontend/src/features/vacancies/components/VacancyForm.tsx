import { futureStart } from '@/lib/formValidation';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addHours } from 'date-fns';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { CodesField, Field, FormGrid, IdField, MockBadge } from '@/components/common';
import { useJobs, usePositions } from '@/features/master-data/api';
import { useBoards } from '@/features/boards/api';
import { useQualificationCatalogue } from '@/features/qualifications/api';
import { TZ, isoToLocalInput, localInputToIso } from '@/lib/format';
import { endpointAvailable, isMocked } from '@/lib/api/client';
import { vacancyPayload } from '@/lib/api/payloads';
import { useCreateVacancy } from '../api';

const allowDetails = isMocked('vacancies.create');
const schema = z.object({
  jobId: z.string().trim().min(1, 'Job is required'),
  boardId: z.string().trim().min(1, 'Board is required'),
  position: z.string(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']).optional(),
  reason: z.string().trim().optional(),
  startAt: z.string().min(1, 'Start time is required').refine(futureStart, 'Enter a valid start time that is not in the past'),
  expectedMinutes: z.coerce.number().int().min(30, 'At least 30 minutes').max(24 * 60, 'At most 24 hours'),
  requiredQualifications: z.array(z.string()),
});
type V = z.infer<typeof schema>;

export function VacancyForm({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const jobs = useJobs();
  const boards = useBoards();
  const positions = usePositions();
  const quals = useQualificationCatalogue();
  const create = useCreateVacancy();
  const defaults = (): V => ({ jobId: '', boardId: '', position: '', priority: 'NORMAL', reason: '', startAt: isoToLocalInput(addHours(new Date(), 3).toISOString()), expectedMinutes: 480, requiredQualifications: [] });
  const { register, handleSubmit, control, reset, watch, setValue, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema), defaultValues: defaults() });
  useEffect(() => { if (open) reset(defaults()); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const jobId = watch('jobId');
  const position = watch('position');
  const job = jobs.data?.find((j) => j.id === jobId);
  useEffect(() => {
    if (job?.durationMinutes) setValue('expectedMinutes', job.durationMinutes);
    if (job?.requiredQualifications.length) setValue('requiredQualifications', job.requiredQualifications);
  }, [job, setValue]);
  useEffect(() => {
    const p = positions.data?.find((x) => x.name === position);
    if (p) setValue('requiredQualifications', p.requiredQualifications);
  }, [position, positions.data, setValue]);
  const boardOptions = (boards.data ?? []).filter((b) => !job?.terminalId || b.terminalId === job.terminalId);

  const submit = handleSubmit(async (v) => {
    const created = await create.mutateAsync({ body: {
      ...vacancyPayload({ ...v, startAt: localInputToIso(v.startAt) }),
      ...(allowDetails ? { priority: v.priority, reason: v.reason } : {}),
    } });
    onOpenChange(false);
    if (created?.id) onCreated?.(created.id);
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" aria-describedby="vac-desc">
        <SheetHeader>
          <SheetTitle>Create vacancy</SheetTitle>
          <SheetDescription id="vac-desc" className="flex items-center gap-2">Times in {TZ}. <MockBadge sources={['vacancies.create']} /></SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <SheetBody>
            <FormGrid>
              <Field label="Job" required error={errors.jobId?.message} htmlFor="v-job" className="sm:col-span-2">
                <IdField id="v-job" source="jobs.list" noun="job" placeholder="Select job…" options={(jobs.data ?? []).map((j) => ({ value: j.id, label: `${j.code} · ${j.name}` }))} {...register('jobId')} />
              </Field>
              <Field label="Position" htmlFor="v-pos" hint={endpointAvailable('positions.list') ? 'Only used to pre-fill the qualifications.' : 'Not supported by the backend yet'}>
                <NativeSelect id="v-pos" {...register('position')} disabled={!endpointAvailable('positions.list')}><option value="">Select…</option>{(positions.data ?? []).filter((p) => !job || !job.positions.length || job.positions.includes(p.code) || job.positions.includes(p.name)).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</NativeSelect>
              </Field>
              <Field label="Board" required error={errors.boardId?.message} htmlFor="v-board">
                <IdField id="v-board" source="boards.list" noun="board" placeholder="Select board…" options={boardOptions.map((b) => ({ value: b.id, label: b.name }))} {...register('boardId')} />
              </Field>
              <Field label="Start" required error={errors.startAt?.message} htmlFor="v-start"><Input id="v-start" type="datetime-local" {...register('startAt')} /></Field>
              <Field label="Expected duration (minutes)" required error={errors.expectedMinutes?.message} htmlFor="v-min"><Input id="v-min" type="number" min={30} {...register('expectedMinutes')} /></Field>
              <Field label="Priority" htmlFor="v-pri" hint={allowDetails ? undefined : 'Not supported by the backend yet'}><NativeSelect id="v-pri" disabled={!allowDetails} {...register('priority')}>{allowDetails ? ['LOW', 'NORMAL', 'HIGH', 'CRITICAL'].map((p) => <option key={p}>{p}</option>) : <option>Set by the backend</option>}</NativeSelect></Field>
              <Field label="Required qualifications" className="sm:col-span-2" hint="Checked by the backend when ranking crew.">
                <Controller control={control} name="requiredQualifications" render={({ field }) => <CodesField ariaLabel="Required qualifications" source="qualifications.catalogue" noun="qualification codes" options={(quals.data ?? []).map((q) => ({ value: q.code, label: q.code }))} value={field.value} onChange={field.onChange} />} />
              </Field>
              <Field label="Reason" htmlFor="v-reason" className="sm:col-span-2" hint={allowDetails ? undefined : 'Not supported by the backend yet'}><Textarea id="v-reason" rows={2} disabled={!allowDetails} {...register('reason')} /></Field>
            </FormGrid>
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={create.isPending}>Create vacancy</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
