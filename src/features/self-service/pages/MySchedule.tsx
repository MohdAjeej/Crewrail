import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { CalendarDays, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorState, StatusBadge } from '@/components/common';
import { Skeleton } from '@/components/ui/misc';
import { TZ, TZ_LABEL, fmtMinutes, fmtTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useMySchedule } from '../api';
import { MyHeader } from '../components/MobileBits';

const KIND_STYLE: Record<string, string> = { ASSIGNMENT: 'border-l-primary', DEADHEAD: 'border-l-[var(--series-3)]', RELIEF: 'border-l-[var(--series-4)]', TRAINING: 'border-l-[var(--series-5)]', LEAVE: 'border-l-[var(--series-2)]', REST: 'border-l-muted-foreground' };

export function MySchedule() {
  const q = useMySchedule();
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const groups = useMemo(() => {
    const now = new Date().toISOString();
    const items = (q.data ?? []).filter((s) => (scope === 'upcoming' ? s.end >= now : s.end < now));
    if (scope === 'past') items.reverse();
    const map = new Map<string, typeof items>();
    for (const s of items) { const k = formatInTimeZone(parseISO(s.start), TZ, 'yyyy-MM-dd'); map.set(k, [...(map.get(k) ?? []), s]); }
    return [...map.entries()];
  }, [q.data, scope]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="My schedule" subtitle={`All times ${TZ_LABEL}`} sources={['me.schedule']} action={<Button variant="outline" size="sm" className="no-print" onClick={() => window.print()}><Printer /> Print</Button>} />
      <Tabs value={scope} onValueChange={(v) => setScope(v as 'upcoming' | 'past')} className="no-print"><TabsList><TabsTrigger value="upcoming">Upcoming</TabsTrigger><TabsTrigger value="past">Past</TabsTrigger></TabsList></Tabs>
      {q.isLoading ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !groups.length ? <EmptyState icon={<CalendarDays />} title={scope === 'upcoming' ? 'Nothing scheduled' : 'No past items'} /> : (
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
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
