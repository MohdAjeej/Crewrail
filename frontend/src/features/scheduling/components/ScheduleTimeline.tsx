import { useMemo } from 'react';
import { addHours, differenceInMinutes, parseISO } from 'date-fns';
import { EmptyState } from '@/components/common';
import { fmtTime, TZ } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Assignment } from '@/types/domain';
import { assignmentLabel } from '../api';
import { toWall } from '../tz';

export type TimelineGroup = 'employee' | 'train' | 'job';
const KIND_CLASS: Record<Assignment['kind'], string> = {
  REGULAR: 'bg-primary/85 text-primary-foreground',
  TEMPORARY: 'bg-cyan/85 text-white',
  RELIEF: 'bg-[var(--series-3)] text-white',
  DEADHEAD: 'bg-muted-foreground/70 text-white',
  EXTRA: 'bg-[var(--series-4)] text-white',
  UNKNOWN: 'bg-muted-foreground/70 text-white',
};

/** Custom resource timeline (FullCalendar's timeline view is a premium plugin). */
export function ScheduleTimeline({ data, group, start, hours, onSelect }: { data: Assignment[]; group: TimelineGroup; start: Date; hours: number; onSelect: (a: Assignment) => void }) {
  const end = addHours(start, hours);
  const rows = useMemo(() => {
    const m = new Map<string, Assignment[]>();
    for (const a of data) {
      if (a.status === 'CANCELLED') continue;
      if (parseISO(a.end) <= start || parseISO(a.start) >= end) continue;
      const k = group === 'employee' ? a.employeeName ?? 'Uncovered' : group === 'train' ? a.trainNumber ?? 'No train (yard / relief)' : a.jobName;
      m.set(k, [...(m.get(k) ?? []), a]);
    }
    return [...m.entries()].sort(([a], [b]) => (a === 'Uncovered' ? -1 : b === 'Uncovered' ? 1 : a.localeCompare(b)));
  }, [data, group, start, end]);
  const ticks = Array.from({ length: hours / (hours > 24 ? 6 : 2) + 1 }, (_, i) => addHours(start, i * (hours > 24 ? 6 : 2)));
  const pct = (d: Date) => Math.min(100, Math.max(0, (differenceInMinutes(d, start) / (hours * 60)) * 100));
  const nowPct = pct(new Date());

  if (!rows.length) return <EmptyState title="Nothing scheduled in this window" compact />;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <div className="min-w-[900px]">
        <div className="sticky top-0 z-10 flex border-b bg-card text-[11px] text-muted-foreground">
          <div className="w-52 shrink-0 border-r px-3 py-2 font-semibold">{group === 'employee' ? 'Employee' : group === 'train' ? 'Train' : 'Job'} <span className="font-normal">({TZ})</span></div>
          <div className="relative h-8 flex-1">
            {ticks.map((t) => (
              <span key={t.toISOString()} className="absolute top-2 -translate-x-1/2 tabular" style={{ left: `${pct(t)}%` }}>{toWall(t).slice(5, 10).replace('-', '/')} {fmtTime(t)}</span>
            ))}
          </div>
        </div>
        {rows.map(([label, items]) => (
          <div key={label} className="flex border-b last:border-b-0">
            <div className={cn('w-52 shrink-0 truncate border-r px-3 py-2.5 text-sm font-medium', label === 'Uncovered' && 'text-destructive')} title={label}>{label}</div>
            <div className="relative h-11 flex-1">
              {ticks.map((t) => <span key={t.toISOString()} className="absolute inset-y-0 border-l border-dashed border-border/60" style={{ left: `${pct(t)}%` }} aria-hidden />)}
              {nowPct > 0 && nowPct < 100 && <span className="absolute inset-y-0 z-[1] border-l-2 border-destructive" style={{ left: `${nowPct}%` }} aria-label="Now" />}
              {items.map((a) => {
                const l = pct(parseISO(a.start));
                const w = Math.max(1.2, pct(parseISO(a.end)) - l);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onSelect(a)}
                    className={cn('absolute top-1.5 flex h-8 items-center gap-1 overflow-hidden rounded-md px-2 text-left text-[11px] font-medium shadow-sm ring-2 ring-card hover:brightness-110 focus-visible:outline-none focus-visible:ring-ring', KIND_CLASS[a.kind], !a.employeeId && 'bg-destructive/85 text-white', a.warnings.length > 0 && 'outline outline-2 outline-warning')}
                    style={{ left: `${l}%`, width: `${w}%` }}
                    title={`${assignmentLabel(a, a.employeeName ?? 'Uncovered')} · ${fmtTime(a.start)}–${fmtTime(a.end)}${a.warnings.length ? ` · ⚠ ${a.warnings.join('; ')}` : ''}`}
                  >
                    <span className="truncate">{group === 'employee' ? a.trainNumber ?? a.jobName : [a.position, a.employeeName].filter(Boolean).join(' · ') || a.jobName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
export { KIND_CLASS };
