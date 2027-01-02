import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { Server } from 'lucide-react';
import { EmptyState, ErrorState, StatusBadge, TableSkeleton } from '@/components/common';
import { useAudit } from '@/features/admin/api';
import { dutyLevel } from '@/features/common/alerts';
import { useAlertSettings } from '@/features/common/localNotifications';
import { useDutyOverview } from '@/features/duty-rest/api';
import { notRated } from '@/features/duty-rest/summary';
import { usePendingLeave } from '@/features/leave/api';
import { useOpenVacancies } from '@/features/vacancies/api';
import { usePermission } from '@/lib/auth/store';
import { fmtDate, fmtDayTime, fmtRelative } from '@/lib/format';
import type { Vacancy } from '@/types/domain';
import { Panel } from './Panel';

/** Panels built from the calls the backend has today, used where the dedicated dashboard API is missing. */

export function AuditActivity({ className }: { className?: string }) {
  const can = usePermission('audit:read');
  return can ? <AuditActivityList className={className} /> : null;
}
function AuditActivityList({ className }: { className?: string }) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const q = useAudit(`${format(addDays(new Date(), -7), 'yyyy-MM-dd')}T00:00:00Z`, `${today}T23:59:59Z`);
  const rows = [...(q.data ?? [])].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 7);
  return (
    <Panel title="Recent activity" sources={['audit.search']} className={className} href="/admin/audit">
      {q.isLoading ? <TableSkeleton rows={5} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !rows.length ? <EmptyState title="No activity in the last 7 days" compact /> : (
        <ul className="space-y-3">
          {rows.map((a) => (
            <li key={a.id} className="flex gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Server className="h-3.5 w-3.5" aria-hidden /></span>
              <div className="min-w-0 text-sm">
                <p className="truncate"><span className="font-medium">{a.actor ?? 'Unknown'}</span> <span className="text-muted-foreground">{String(a.eventType ?? 'event').replace(/_/g, ' ').toLowerCase()}</span> {[a.entityType, a.entityId].filter(Boolean).join(' ')}</p>
                <p className="text-xs text-muted-foreground">{fmtRelative(a.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function PendingLeavePanel({ className, limit = 5 }: { className?: string; limit?: number }) {
  const can = usePermission('leave:approve');
  const q = usePendingLeave(can);
  if (!can) return null;
  const items = (q.data ?? []).slice(0, limit);
  return (
    <Panel title="Leave waiting for approval" sources={['leave.pending']} href="/leave" className={className}>
      {q.isLoading ? <TableSkeleton rows={4} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !items.length ? <EmptyState title="Nothing waiting for approval" compact /> : (
        <ul className="divide-y">
          {items.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-2 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{l.employeeName}</p>
                <p className="truncate text-xs text-muted-foreground">{fmtDayTime(l.from)} to {fmtDayTime(l.to)}</p>
              </div>
              <StatusBadge status={l.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const byStart = (a: Vacancy, b: Vacancy) => a.startAt.localeCompare(b.startAt);

export function UpcomingVacancies({ terminalId, className, hours = 24 }: { terminalId?: string; className?: string; hours?: number }) {
  const q = useOpenVacancies(60_000);
  const until = Date.now() + hours * 3_600_000;
  const rows = (q.data ?? []).filter((v) => Date.parse(v.startAt) <= until && (!terminalId || !v.terminalId || v.terminalId === terminalId)).sort(byStart).slice(0, 7);
  return (
    <Panel title={`Open vacancies, next ${hours}h`} sources={['vacancies.listOpen']} href="/vacancies" className={className}>
      {q.isLoading ? <TableSkeleton rows={5} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !rows.length ? <EmptyState title="Nothing to fill in this window" compact /> : (
        <ul className="divide-y">
          {rows.map((v) => (
            <li key={v.id}>
              <Link to={`/vacancies/${encodeURIComponent(v.id)}`} className="flex items-center gap-3 py-2 hover:bg-muted/50">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{v.trainNumber ?? v.jobName ?? `Job ${v.jobId}`}</p>
                  <p className="truncate text-xs text-muted-foreground">Starts {fmtDayTime(v.startAt)} ({fmtRelative(v.startAt)})</p>
                </div>
                <StatusBadge status={v.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Employees at, or close to, a duty limit, using the user's own alert thresholds. */
export function DutyWatch({ terminalId, className }: { terminalId?: string; className?: string }) {
  const q = useDutyOverview({ terminalId }, 60_000);
  const { settings } = useAlertSettings();
  const rows = useMemo(() => (q.data ?? []).flatMap((d) => { const hit = dutyLevel(d, settings); return hit ? [{ d, hit }] : []; }).sort((a, b) => Number(b.hit.level === 'HARD_STOP') - Number(a.hit.level === 'HARD_STOP')), [q.data, settings]);
  const unknown = (q.data ?? []).filter((d) => d.loadError || notRated(d)).length;
  return (
    <Panel title="Duty limits to watch" sources={['dutyRest.status']} href="/duty-rest" className={className}>
      {q.isLoading ? <TableSkeleton rows={4} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : (
        <>
          {!rows.length ? <EmptyState title={unknown ? 'No duty limits received' : 'Nobody is close to a limit'} compact /> : (
            <ul className="divide-y">
              {rows.slice(0, 7).map(({ d, hit }) => (
                <li key={d.employeeId}>
                  <Link to={`/duty-rest/${encodeURIComponent(d.employeeId)}`} className="flex items-center gap-3 py-2 hover:bg-muted/50">
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{d.employeeName}</p><p className="truncate text-xs text-muted-foreground">{hit.reason}</p></div>
                    <StatusBadge status={d.state} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {unknown > 0 && <p className="mt-2 text-xs text-muted-foreground">Not checked: {unknown} employee{unknown === 1 ? '' : 's'} without a compliance status from the backend.</p>}
        </>
      )}
    </Panel>
  );
}

/** Open vacancies per day for the next days; the rest of the coverage picture needs the schedule API. */
export function vacanciesByDay(rows: Vacancy[], from: Date, days: number) {
  return Array.from({ length: days }, (_, i) => {
    const key = format(addDays(from, i), 'yyyy-MM-dd');
    return { day: fmtDate(`${key}T12:00:00`).replace(/, \d{4}$/, ''), open: rows.filter((v) => v.startAt && format(new Date(v.startAt), 'yyyy-MM-dd') === key).length };
  });
}
