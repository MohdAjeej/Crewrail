import { Link } from 'react-router-dom';
import { addHours } from 'date-fns';
import { ArrowRight, PhoneCall, ClipboardList, CalendarClock, Workflow, CalendarOff, User, Server, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, MockBadge, StatusBadge, TableSkeleton } from '@/components/common';
import { Progress } from '@/components/ui/misc';
import { useActivity, useNotifications } from '@/features/common/api';
import { useAssignments } from '@/features/scheduling/api';
import { useApprovals } from '@/features/approvals/api';
import { useIntegrations } from '@/features/integrations/api';
import { usePermission } from '@/lib/auth/store';
import { fmtDayTime, fmtRelative, fmtTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ActivityItem } from '@/types/domain';
import type { ReactNode } from 'react';
import type { EndpointId } from '@/lib/api/endpoints';

function Panel({ title, href, sources, children, className, action }: { title: string; href?: string; sources?: EndpointId[]; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {sources && <MockBadge sources={sources} />}
        </div>
        {action ?? (href && (
          <Button asChild variant="ghost" size="sm" className="-mr-2 h-7 text-xs">
            <Link to={href}>View all <ArrowRight className="h-3 w-3" /></Link>
          </Button>
        ))}
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
    </Card>
  );
}

const ACT_ICON: Record<ActivityItem['kind'], typeof PhoneCall> = { CALL: PhoneCall, VACANCY: ClipboardList, ASSIGNMENT: CalendarClock, RULE: Workflow, LEAVE: CalendarOff, EMPLOYEE: User, SYSTEM: Server };

export function RecentActivity({ terminalId, className }: { terminalId?: string; className?: string }) {
  const q = useActivity(terminalId);
  return (
    <Panel title="Recent activity" sources={['activity.list']} className={className} href="/admin/audit">
      {q.isLoading ? <TableSkeleton rows={5} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState title="No recent activity" compact /> : (
        <ul className="space-y-3">
          {q.data.slice(0, 7).map((a) => {
            const Icon = ACT_ICON[a.kind] ?? Server;
            return (
              <li key={a.id} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="h-3.5 w-3.5" aria-hidden /></span>
                <div className="min-w-0 text-sm">
                  <p className="truncate"><span className="font-medium">{a.actor}</span> <span className="text-muted-foreground">{a.action}</span> {a.target}</p>
                  <p className="text-xs text-muted-foreground">{fmtRelative(a.at)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function UpcomingAssignments({ terminalId, className, hours = 24 }: { terminalId?: string; className?: string; hours?: number }) {
  // Stable window (5-minute buckets) so the query key does not change every render.
  const bucket = Math.floor(Date.now() / 300_000) * 300_000;
  const now = new Date(bucket);
  const q = useAssignments({ from: now.toISOString(), to: addHours(now, hours).toISOString(), terminalId: terminalId || undefined });
  const rows = (q.data ?? []).filter((a) => a.status !== 'CANCELLED' && new Date(a.start) >= now).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 7);
  return (
    <Panel title={`Upcoming assignments (${hours}h)`} sources={['schedule.list']} href="/scheduling" className={className}>
      {q.isLoading ? <TableSkeleton rows={5} cols={3} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !rows.length ? <EmptyState title="No assignments in this window" compact /> : (
        <ul className="divide-y">
          {rows.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2 first:pt-0">
              <div className="w-12 shrink-0 text-center">
                <p className="text-sm font-semibold tabular">{fmtTime(a.start)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.trainNumber ?? a.jobName}</p>
                <p className="truncate text-xs text-muted-foreground">{a.position} · {a.employeeName ?? <span className="font-medium text-destructive">Uncovered</span>}</p>
              </div>
              {a.warnings.length > 0 ? <StatusBadge status="WARNING" label={a.employeeName ? 'Check' : 'Uncovered'} /> : <StatusBadge status={a.status} />}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function OperationalAlerts({ className }: { className?: string }) {
  const q = useNotifications();
  const alerts = (q.data ?? []).filter((n) => n.severity !== 'INFO').slice(0, 6);
  return (
    <Panel title="Operational alerts" sources={['notifications.list']} className={className}>
      {q.isLoading ? <TableSkeleton rows={4} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !alerts.length ? <EmptyState title="No active alerts" description="Warnings and critical events will appear here." compact /> : (
        <ul className="space-y-2">
          {alerts.map((n) => (
            <li key={n.id}>
              <Link to={n.href ?? '#'} className={cn('flex gap-3 rounded-lg border-l-4 bg-muted/40 p-2.5 hover:bg-muted', n.severity === 'CRITICAL' ? 'border-l-destructive' : 'border-l-warning')}>
                <AlertTriangle className={cn('mt-0.5 h-4 w-4 shrink-0', n.severity === 'CRITICAL' ? 'text-destructive' : 'text-amber-500')} aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{n.title} <span className="sr-only">({n.severity})</span></p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">{n.body}</p>
                </div>
                <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{fmtRelative(n.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function PendingApprovals({ className, limit = 5 }: { className?: string; limit?: number }) {
  const can = usePermission('approvals:read');
  const q = useApprovals(can);
  if (!can) return null;
  const items = (q.data ?? []).filter((a) => a.status === 'PENDING' || a.status === 'ESCALATED').slice(0, limit);
  return (
    <Panel title="Pending approvals" sources={['approvals.list']} href="/approvals" className={className}>
      {q.isLoading ? <TableSkeleton rows={4} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !items.length ? <EmptyState title="Nothing waiting for approval" compact /> : (
        <ul className="divide-y">
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.title}</p>
                <p className="truncate text-xs text-muted-foreground">{a.requestedBy} · {fmtRelative(a.submittedAt)}</p>
              </div>
              {a.hardStop && <StatusBadge status="HARD_STOP" />}
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function IntegrationHealth({ className }: { className?: string }) {
  const can = usePermission('integrations:read');
  const q = useIntegrations();
  if (!can) return null;
  return (
    <Panel title="Integration health" sources={['integrations.list']} href="/integrations" className={className}>
      {q.isLoading ? <TableSkeleton rows={5} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : (
        <ul className="space-y-3">
          {(q.data ?? []).map((i) => (
            <li key={i.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">{i.name}</span>
                <StatusBadge status={i.status} />
              </div>
              <Progress value={i.healthScore} label={`${i.name} health ${i.healthScore}%`} indicatorClassName={i.healthScore >= 90 ? 'bg-success' : i.healthScore >= 70 ? 'bg-warning' : 'bg-destructive'} />
              <p className="text-[11px] text-muted-foreground">Last sync {fmtRelative(i.lastSyncAt)} · {i.rejected24h} rejected (24h)</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function NextHours({ label, at }: { label: string; at: string }) {
  return <span className="text-xs text-muted-foreground">{label} {fmtDayTime(at)}</span>;
}

export { Panel };
