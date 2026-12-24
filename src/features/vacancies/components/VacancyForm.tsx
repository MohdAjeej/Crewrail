import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addHours } from 'date-fns';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { ChipSelect, Field, FormGrid, MockBadge } from '@/components/common';
import { useJobs, usePositions } from '@/features/master-data/api';
import { useBoards } from '@/features/boards/api';
import { useQualificationCatalogue } from '@/features/qualifications/api';
import { PRIORITIES } from '@/lib/constants';
import { TZ, isoToLocalInput, localInputToIso } from '@/lib/format';
import { useCreateVacancy } from '../api';

const schema = z.object({
  jobId: z.string().min(1, 'Job is required'),
  boardId: z.string().min(1, 'Board is required'),
  position: z.string().min(1, 'Position is required'),
  startAt: z.string().min(1, 'Start time is required').refine((v) => new Date(localInputToIso(v)).getTime() > Date.now() - 3600_000, 'Start time is in the past'),
  expectedMinutes: z.coerce.number().int().min(30, 'At least 30 minutes').max(24 * 60, 'At most 24 hours'),
  requiredQualifications: z.array(z.string()),
  priority: z.enum(PRIORITIES),
  reason: z.string().trim().min(5, 'Give a reason (min 5 characters)'),
});
type V = z.infer<typeof schema>;

export function VacancyForm({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const jobs = useJobs();
  const boards = useBoards();
  const positions = usePositions();
  const quals = useQualificationCatalogue();
  const create = useCreateVacancy();
  const defaults = (): V => ({ jobId: '', boardId: '', position: '', startAt: isoToLocalInput(addHours(new Date(), 3).toISOString()), expectedMinutes: 480, requiredQualifications: [], priority: 'NORMAL', reason: '' });
  const { register, handleSubmit, control, reset, watch, setValue, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema), defaultValues: defaults() });
  useEffect(() => { if (open) reset(defaults()); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const jobId = watch('jobId');
  const position = watch('position');
  const job = jobs.data?.find((j) => j.id === jobId);
  useEffect(() => { if (job) setValue('expectedMinutes', job.durationMinutes); }, [job, setValue]);
  useEffect(() => {
    const p = positions.data?.find((x) => x.name === position);
    if (p) setValue('requiredQualifications', p.requiredQualifications);
  }, [position, positions.data, setValue]);
  const boardOptions = (boards.data ?? []).filter((b) => !job || b.terminalId === job.terminalId);

  const submit = handleSubmit(async (v) => {
    const created = await create.mutateAsync({ body: { ...v, startAt: localInputToIso(v.startAt) } });
    onOpenChange(false);
    onCreated?.(created.id);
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
                <NativeSelect id="v-job" {...register('jobId')}><option value="">Select job…</option>{(jobs.data ?? []).map((j) => <option key={j.id} value={j.id}>{j.code} · {j.name}</option>)}</NativeSelect>
              </Field>
              <Field label="Position" required error={errors.position?.message} htmlFor="v-pos">
                <NativeSelect id="v-pos" {...register('position')}><option value="">Select…</option>{(positions.data ?? []).filter((p) => !job || job.positions.includes(p.code) || job.positions.includes(p.name)).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</NativeSelect>
              </Field>
              <Field label="Board" required error={errors.boardId?.message} htmlFor="v-board">
                <NativeSelect id="v-board" {...register('boardId')}><option value="">Select board…</option>{boardOptions.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</NativeSelect>
              </Field>
              <Field label="Start" required error={errors.startAt?.message} htmlFor="v-start"><Input id="v-start" type="datetime-local" {...register('startAt')} /></Field>
              <Field label="Expected duration (minutes)" required error={errors.expectedMinutes?.message} htmlFor="v-min"><Input id="v-min" type="number" min={30} {...register('expectedMinutes')} /></Field>
              <Field label="Priority" required htmlFor="v-pri"><NativeSelect id="v-pri" {...register('priority')}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</NativeSelect></Field>
              <Field label="Required qualifications" className="sm:col-span-2" hint="Pre-filled from the position; the backend checks them when ranking crew.">
                <Controller control={control} name="requiredQualifications" render={({ field }) => <ChipSelect ariaLabel="Required qualifications" options={(quals.data ?? []).map((q) => ({ value: q.code, label: q.code }))} value={field.value} onChange={field.onChange} />} />
              </Field>
              <Field label="Reason" required error={errors.reason?.message} htmlFor="v-reason" className="sm:col-span-2"><Textarea id="v-reason" rows={2} {...register('reason')} placeholder="e.g. Regular engineer booked sick" /></Field>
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
