import { futureStart, orderedTimes } from '@/lib/formValidation';
import { isMocked } from '@/lib/api/client';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarOff, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Progress, Skeleton } from '@/components/ui/misc';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ConfirmDialog, EmptyState, ErrorState, Field, StatusBadge } from '@/components/common';
import { useOnline } from '@/hooks';
import { LEAVE_TYPES } from '@/lib/constants';
import { TZ_LABEL, fmtDayTime, fmtRelative, localInputToIso } from '@/lib/format';
import { leaveRequestPayload } from '@/lib/api/payloads';
import type { LeaveRequest } from '@/types/domain';
import { MY_LEAVE_AVAILABLE, useCancelMyLeave, useMyBalances, useMyLeave, useRequestLeave, useSessionLeave } from '../api';
import { MyHeader } from '../components/MobileBits';

const allowNote = isMocked('me.requestLeave');
const schema = z.object({
  type: z.enum(LEAVE_TYPES),
  note: z.string().trim().optional(),
  from: z.string().min(1, 'Start is required'),
  to: z.string().min(1, 'End is required'),
}).refine((v) => !v.from || !v.to || orderedTimes(v.from, v.to), { message: 'End must be after start', path: ['to'] })
  .refine((v) => !v.from || futureStart(v.from), { message: 'Enter a valid start time that is not in the past', path: ['from'] });
type F = z.infer<typeof schema>;

export function MyRestRequests() {
  return <LeaveRequests rest />;
}

export function MyLeave() {
  return <LeaveRequests />;
}

function LeaveRequests({ rest = false }: { rest?: boolean }) {
  const listed = useMyLeave();
  const sent = useSessionLeave();
  const all = MY_LEAVE_AVAILABLE ? listed : { data: sent, isLoading: false, isError: false, error: null, refetch: listed.refetch };
  const leave = { ...all, data: rest ? all.data?.filter((l) => l.type === 'REST') : all.data };
  const balances = useMyBalances();
  const cancel = useCancelMyLeave();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title={rest ? 'Rest requests' : 'Leave & book-off'} subtitle={rest ? 'Ask for additional rest. Required rest is applied without a request.' : 'Requests go to your supervisor. Staffing limits are checked by the backend.'} sources={['me.leaveRequests']}
        action={<Button disabled={!online} onClick={() => setOpen(true)}><Plus /> Request</Button>} />
      {!rest && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {balances.isLoading ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />) : (balances.data ?? []).map((b) => (
          <Card key={b.type}><CardContent className="space-y-1.5 p-3">
            <p className="text-xs capitalize text-muted-foreground">{b.type.replace('_', ' ').toLowerCase()}</p>
            <p className="text-lg font-semibold tabular">{b.remainingHours}h <span className="text-xs font-normal text-muted-foreground">left</span></p>
            <Progress value={b.entitledHours ? (b.usedHours / b.entitledHours) * 100 : 0} label={`${b.usedHours} of ${b.entitledHours} hours used`} />
            {b.pendingHours > 0 && <p className="text-[11px] text-muted-foreground">{b.pendingHours}h pending</p>}
          </CardContent></Card>
        ))}
      </div>}
      <h2 className="text-sm font-semibold">{MY_LEAVE_AVAILABLE ? 'My requests' : 'Sent in this session'}</h2>
      {!MY_LEAVE_AVAILABLE && <p className="text-xs text-muted-foreground">Earlier requests, decisions and balances cannot be shown yet. Ask your supervisor or the crew office.</p>}
      {leave.isLoading ? <Skeleton className="h-32" /> : leave.isError ? <ErrorState error={leave.error} onRetry={() => leave.refetch()} /> : !leave.data?.length ? <EmptyState icon={<CalendarOff />} title="No requests yet" /> : (
        <div className="space-y-2">
          {leave.data.map((l) => (
            <Card key={l.id}><CardContent className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium capitalize">{l.type === 'UNKNOWN' ? 'Leave' : l.type.replace('_', ' ').toLowerCase()}</p>
                <p className="text-xs text-muted-foreground">{fmtDayTime(l.from)} → {fmtDayTime(l.to)}</p>
                {l.decisionNote && <p className="mt-1 text-xs">“{l.decisionNote}”</p>}
                <p className="text-[11px] text-muted-foreground">Submitted {fmtRelative(l.submittedAt)}</p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <StatusBadge status={l.status} />
                {l.status === 'PENDING' && <Button size="sm" variant="ghost" className="h-7" endpoint="me.cancelLeave" disabled={!online} onClick={() => setCancelling(l)}>Cancel</Button>}
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
      <RequestSheet rest={rest} open={open} onOpenChange={setOpen} />
      <ConfirmDialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)} title="Cancel this request?" confirmLabel="Cancel request" destructive loading={cancel.isPending}
        onConfirm={async () => { await cancel.mutateAsync({ params: { id: cancelling!.id } }); setCancelling(null); }} />
    </div>
  );
}

function RequestSheet({ rest, open, onOpenChange }: { rest: boolean; open: boolean; onOpenChange: (o: boolean) => void }) {
  const req = useRequestLeave();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<F>({ resolver: zodResolver(schema), defaultValues: { type: rest ? 'REST' : 'PERSONAL', from: '', to: '' } });
  useEffect(() => { if (open) reset(); }, [open, reset]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto sm:mx-auto sm:max-w-lg sm:rounded-t-xl">
        <SheetHeader><SheetTitle>{rest ? 'Request rest' : 'Request leave or book-off'}</SheetTitle><SheetDescription>Times in {TZ_LABEL}.</SheetDescription></SheetHeader>
        <SheetBody><form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { await req.mutateAsync({ body: { ...leaveRequestPayload({ type: v.type, from: localInputToIso(v.from), to: localInputToIso(v.to) }), ...(allowNote && v.note ? { note: v.note } : {}) } }); onOpenChange(false); })}>
          <Field label="Type" required htmlFor="ml-type"><NativeSelect id="ml-type" {...register('type')}>{(rest ? (['REST'] as const) : LEAVE_TYPES).map((t) => <option key={t} value={t}>{t.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</option>)}</NativeSelect></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="From" required error={errors.from?.message} htmlFor="ml-from"><Input id="ml-from" type="datetime-local" {...register('from')} /></Field>
            <Field label="To" required error={errors.to?.message} htmlFor="ml-to"><Input id="ml-to" type="datetime-local" {...register('to')} /></Field>
          </div>
          <Field label="Note for supervisor" htmlFor="ml-note" hint={allowNote ? undefined : 'Not supported by the backend yet'}><Textarea id="ml-note" rows={2} disabled={!allowNote} {...register('note')} /></Field>
          <Button type="submit" size="lg" className="w-full" loading={req.isPending}>Submit request</Button>
        </form></SheetBody>
      </SheetContent>
    </Sheet>
  );
}
