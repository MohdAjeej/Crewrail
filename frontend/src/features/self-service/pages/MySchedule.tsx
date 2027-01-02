import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useOnline } from '@/hooks';
import { isMocked } from '@/lib/api/client';
import { usePermission } from '@/lib/auth/store';
import type { ScheduleItem } from '@/types/domain';
import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { CalendarDays, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog, EmptyState, ErrorState, StatusBadge } from '@/components/common';
import { Skeleton } from '@/components/ui/misc';
import { TZ, TZ_LABEL, fmtDateTime, fmtMinutes, fmtTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ScheduleLabels, useMySchedule } from '../api';
import { MyHeader } from '../components/MobileBits';

const KIND_STYLE: Record<string, string> = { ASSIGNMENT: 'border-l-primary', DEADHEAD: 'border-l-[var(--series-3)]', RELIEF: 'border-l-[var(--series-4)]', TRAINING: 'border-l-[var(--series-5)]', LEAVE: 'border-l-[var(--series-2)]', REST: 'border-l-muted-foreground' };

export function MySchedule() {
  const q = useMySchedule();
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const groups = useMemo(() => {
    const now = Date.now();
    const items = (q.data ?? []).filter((s) => (scope === 'upcoming' ? Date.parse(s.end) >= now : Date.parse(s.end) < now));
    if (scope === 'past') items.reverse();
    const map = new Map<string, typeof items>();
    for (const s of items) { const k = formatInTimeZone(parseISO(s.start), TZ, 'yyyy-MM-dd'); map.set(k, [...(map.get(k) ?? []), s]); }
    return [...map.entries()];
  }, [q.data, scope]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="My schedule" subtitle={`All times ${TZ_LABEL}`} sources={['me.schedule']} action={<Button variant="outline" size="sm" className="no-print" onClick={() => window.print()}><Printer /> Print</Button>} />
      <Tabs value={scope} onValueChange={(v) => setScope(v as 'upcoming' | 'past')} ><TabsList className="no-print"><TabsTrigger value="upcoming">Upcoming</TabsTrigger><TabsTrigger value="past">Past</TabsTrigger></TabsList><TabsContent value={scope} className="mt-4 print:mt-0">
      {q.isLoading ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div> : q.error instanceof ScheduleLabels ? <AssignmentNames labels={q.error.labels} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !groups.length ? <EmptyState icon={<CalendarDays />} title={scope === 'upcoming' ? 'Nothing scheduled' : 'No past items'} /> : (
        <div className="space-y-5">
          {groups.map(([day, items]) => (
            <section key={day} aria-label={day}>
              <h2 className="sticky top-14 z-[1] mb-2 bg-background/95 py-1 text-sm font-semibold backdrop-blur">{format(parseISO(day), 'EEEE, MMM d')}</h2>
              <div className="space-y-2">
                {items.map((s) => (
                  <Card key={s.id} className={cn('border-l-4', KIND_STYLE[s.kind], s.status === 'CANCELLED' && 'opacity-60')}>
                    <CardContent className="flex items-center gap-3 p-3">
                      <div className="w-20 shrink-0"><p className="font-semibold tabular">{fmtTime(s.start)}</p><p className="text-xs text-muted-foreground tabular">→ {fmtTime(s.end)}</p></div>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate font-medium', s.status === 'CANCELLED' && 'line-through')}>{s.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{[s.kind.charAt(0) + s.kind.slice(1).toLowerCase(), s.trainNumber, s.position, s.terminalName].filter(Boolean).join(' · ')} · {fmtMinutes((parseISO(s.end).getTime() - parseISO(s.start).getTime()) / 60000)}</p>
                      </div>
                      {s.status && s.status !== 'CONFIRMED' && <StatusBadge status={s.status} />}
                    </CardContent>
                    {scope === 'upcoming' && s.kind === 'ASSIGNMENT' && s.status !== 'CANCELLED' && (
                      <AssignmentReceipt key={s.start + s.end} item={s} />
                    )}
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      </TabsContent></Tabs>
    </div>
  );
}

function AssignmentNames({ labels }: { labels: string[] }) {
  return (
    <div className="space-y-3">
      <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">These assignments were sent without start and end times. Confirm the times with the crew office.</p>
      <ul className="space-y-2" aria-label="Upcoming assignments">{labels.map((l, i) => <li key={i} className="rounded-lg border border-l-4 border-l-primary bg-card p-3 text-sm font-medium">{l}</li>)}</ul>
    </div>
  );
}

function AssignmentReceipt({ item }: { item: ScheduleItem }) {
  const [open, setOpen] = useState(false);
  const online = useOnline();
  const permitted = usePermission('self:write');
  const mock = isMocked('me.schedule');
  const client = useQueryClient();
  const receipt = useMutation({
    mutationFn: async () => {
      if (!mock || !online || !permitted) throw new Error('Acknowledgement unavailable');
      const { acknowledgeAssignment } = await import('@/mocks/db');
      return acknowledgeAssignment(item.id, item.start, item.end);
    },
    onSuccess: () => {
      setOpen(false);
      void client.invalidateQueries({ queryKey: ['me', 'schedule'] });
    },
  });
  const at = item.acknowledgedAt ?? receipt.data;
  return (
    <div className="px-3 pb-3 text-xs text-muted-foreground" role="status">
      {at ? <>Acknowledged {fmtDateTime(at)}</> : permitted && (
        <>
          <Button className="no-print" size="sm" variant="outline" disabled={!mock || !online}
            onClick={() => { receipt.reset(); setOpen(true); }}>Acknowledge assignment</Button>
          {!mock && <p>Assignment acknowledgement is unavailable on this service.</p>}
          <ConfirmDialog open={open} onOpenChange={(next) => { if (!receipt.isPending) setOpen(next); }}
            title="Acknowledge assignment?" description={item.title + ' - ' + fmtDateTime(item.start)}
            confirmLabel="Acknowledge" loading={receipt.isPending}
            onConfirm={() => { if (!at && !receipt.isPending) receipt.mutate(); }}>
            {receipt.isError && <p role="alert" className="text-destructive">Could not acknowledge. Refresh your schedule and retry.</p>}
          </ConfirmDialog>
        </>
      )}
    </div>
  );
}
