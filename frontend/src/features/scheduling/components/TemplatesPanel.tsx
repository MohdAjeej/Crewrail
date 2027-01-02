import { useState } from 'react';
import { format, addDays } from 'date-fns';
import { CalendarRange, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Can, CardsSkeleton, EmptyState, ErrorState, Field, FormGrid, StatusBadge } from '@/components/common';
import { useJobs, usePositions, useTerminalName, useTerminals } from '@/features/master-data/api';
import { fmtMinutes } from '@/lib/format';
import type { ScheduleTemplate } from '@/types/domain';
import { useApplyTemplate, useCreateTemplate, useTemplates } from '../api';
import { toast } from 'sonner';

export function TemplatesPanel() {
  const q = useTemplates();
  const termName = useTerminalName();
  const [applyFor, setApplyFor] = useState<ScheduleTemplate | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  if (q.isLoading) return <CardsSkeleton count={3} className="md:grid-cols-3" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Can permission="schedule:write"><Button endpoint="schedule.createTemplate" size="sm" onClick={() => setCreateOpen(true)}><Plus /> New template</Button></Can></div>
      {!q.data?.length ? <EmptyState icon={<CalendarRange />} title="No templates yet" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data.map((t) => (
            <Card key={t.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div><CardTitle>{t.name}</CardTitle><CardDescription>{termName(t.terminalId)} · {t.recurrence}</CardDescription></div>
                <StatusBadge status={t.active ? 'ACTIVE' : 'INACTIVE'} />
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="space-y-1 text-sm">
                  {t.slots.map((s, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{s.jobName} · {s.position}</span><span className="shrink-0 text-muted-foreground tabular">{s.start} · {fmtMinutes(s.durationMinutes)}</span></li>)}
                </ul>
                <Can permission="schedule:write"><Button endpoint="schedule.applyTemplate" variant="outline" size="sm" className="w-full" onClick={() => setApplyFor(t)}>Generate assignments…</Button></Can>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <ApplyDialog template={applyFor} onClose={() => setApplyFor(null)} />
      <CreateTemplateDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function ApplyDialog({ template, onClose }: { template: ScheduleTemplate | null; onClose: () => void }) {
  const apply = useApplyTemplate();
  const [from, setFrom] = useState(format(addDays(new Date(), 7), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(addDays(new Date(), 13), 'yyyy-MM-dd'));
  const [result, setResult] = useState<{ created: number; conflicts: string[] } | null>(null);
  return (
    <Dialog open={!!template} onOpenChange={(o) => { if (!o) { setResult(null); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Generate from “{template?.name}”</DialogTitle><DialogDescription>The backend creates assignments for each slot and reports conflicts it could not resolve.</DialogDescription></DialogHeader>
        {result ? (
          <div className="space-y-2 text-sm">
            <p><span className="font-semibold">{result.created}</span> assignments created.</p>
            {result.conflicts.length > 0 && <div className="rounded-lg border border-warning/40 bg-warning/5 p-3"><p className="mb-1 font-semibold">Conflicts to review</p><ul className="list-inside list-disc">{result.conflicts.map((c) => <li key={c}>{c}</li>)}</ul></div>}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="From" required htmlFor="ap-from"><Input id="ap-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="To" required htmlFor="ap-to" error={to < from ? 'End before start' : undefined}><Input id="ap-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => { setResult(null); onClose(); }}>{result ? 'Done' : 'Cancel'}</Button>
          {!result && <Button endpoint="schedule.applyTemplate" disabled={!from || !to || to < from} loading={apply.isPending} onClick={async () => setResult(await apply.mutateAsync({ params: { id: template!.id }, body: { from, to } }))}>Generate</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type Slot = { jobName: string; position: string; start: string; durationMinutes: number };
function CreateTemplateDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const create = useCreateTemplate();
  const terminals = useTerminals();
  const jobs = useJobs();
  const positions = usePositions();
  const [name, setName] = useState('');
  const [terminalId, setTerminalId] = useState('');
  const [recurrence, setRecurrence] = useState('Weekdays');
  const [slots, setSlots] = useState<Slot[]>([{ jobName: '', position: '', start: '06:00', durationMinutes: 480 }]);
  const valid = name.trim().length >= 3 && terminalId && slots.length && slots.every((s) => s.jobName && s.position && /^\d{2}:\d{2}$/.test(s.start) && s.durationMinutes > 0);
  const upd = (i: number, p: Partial<Slot>) => setSlots((s) => s.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>New schedule template</DialogTitle><DialogDescription>Recurring set of job slots used to generate assignments.</DialogDescription></DialogHeader>
        <FormGrid cols={3}>
          <Field label="Name" required htmlFor="t-name"><Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Terminal" required htmlFor="t-term"><NativeSelect id="t-term" value={terminalId} onChange={(e) => setTerminalId(e.target.value)}><option value="">Select…</option>{(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></Field>
          <Field label="Recurrence" required htmlFor="t-rec"><NativeSelect id="t-rec" value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>{['Daily', 'Weekdays', 'Weekends', 'Weekly'].map((r) => <option key={r}>{r}</option>)}</NativeSelect></Field>
        </FormGrid>
        <div className="space-y-2">
          <p className="text-sm font-semibold">Slots</p>
          {slots.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_90px_90px_auto] items-end gap-2">
              <NativeSelect aria-label="Job" value={s.jobName} onChange={(e) => upd(i, { jobName: e.target.value })}><option value="">Job…</option>{(jobs.data ?? []).map((j) => <option key={j.id} value={j.name}>{j.name}</option>)}</NativeSelect>
              <NativeSelect aria-label="Position" value={s.position} onChange={(e) => upd(i, { position: e.target.value })}><option value="">Position…</option>{(positions.data ?? []).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</NativeSelect>
              <Input aria-label="Start time" type="time" value={s.start} onChange={(e) => upd(i, { start: e.target.value })} />
              <Input aria-label="Duration minutes" type="number" min={1} value={s.durationMinutes} onChange={(e) => upd(i, { durationMinutes: Number(e.target.value) })} />
              <Button variant="ghost" size="icon-sm" aria-label="Remove slot" disabled={slots.length === 1} onClick={() => setSlots((x) => x.filter((_, k) => k !== i))}><Trash2 /></Button>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setSlots((s) => [...s, { jobName: '', position: '', start: '06:00', durationMinutes: 480 }])}><Plus /> Add slot</Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button endpoint="schedule.createTemplate" disabled={!valid} loading={create.isPending} onClick={async () => { await create.mutateAsync({ body: { name, terminalId, recurrence, slots, active: true } }); toast.message('Template available under Templates'); onOpenChange(false); setName(''); setSlots([{ jobName: '', position: '', start: '06:00', durationMinutes: 480 }]); }}>Save template</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
