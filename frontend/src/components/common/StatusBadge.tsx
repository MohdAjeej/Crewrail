import { Badge, type BadgeTone } from '@/components/ui/badge';
import { cn, titleCase } from '@/lib/utils';

const TONES: Record<string, BadgeTone> = {
  // generic
  ACTIVE: 'success', INACTIVE: 'neutral', ENABLED: 'success', DISABLED: 'neutral', INVITED: 'info',
  PENDING: 'warning', APPROVED: 'success', DENIED: 'danger', REJECTED: 'danger', CANCELLED: 'neutral', ESCALATED: 'danger',
  DRAFT: 'neutral', SIMULATED: 'cyan', SCHEDULED: 'info', RETIRED: 'neutral', PUBLISHED: 'success', PREVIEW: 'cyan', REVERSED: 'neutral',
  // employees
  ON_LEAVE: 'warning', SUSPENDED: 'danger', TERMINATED: 'neutral',
  AVAILABLE: 'success', ON_DUTY: 'info', RESTING: 'cyan', UNAVAILABLE: 'neutral', BOOKED_OFF: 'warning',
  // duty-rest
  RESTED: 'success', WARNING: 'warning', HARD_STOP: 'danger',
  // quals
  VALID: 'success', EXPIRING: 'warning', EXPIRED: 'danger', VERIFIED: 'success',
  // vacancies / calls
  OPEN: 'info', CALLING: 'cyan', FILLED: 'success', UNFILLED: 'danger',
  IN_PROGRESS: 'cyan', AWAITING_APPROVAL: 'warning', ACCEPTED: 'success', EXHAUSTED: 'danger',
  REFUSED: 'danger', NO_ANSWER: 'warning', INVALID_NUMBER: 'danger', ACKNOWLEDGED: 'info',
  QUEUED: 'neutral', SENT: 'info', DELIVERED: 'success', FAILED: 'danger', RETRY_QUEUED: 'warning', RESOLVED: 'success',
  CRITICAL: 'danger', HIGH: 'warning', NORMAL: 'info', LOW: 'neutral',
  // trains
  RUNNING: 'cyan', DELAYED: 'warning', COMPLETED: 'neutral',
  // assignments
  PLANNED: 'neutral', CONFIRMED: 'success', TENTATIVE: 'warning',
  // integrations
  CONNECTED: 'success', DEGRADED: 'warning', DISCONNECTED: 'danger', NOT_CONFIGURED: 'neutral', SUCCESS: 'success', PARTIAL: 'warning',
  // attendance
  PRESENT: 'success', ABSENT: 'danger', LATE: 'warning', LEAVE: 'cyan',
  // bidding
  CLOSED: 'neutral', AWARDS_PREVIEWED: 'cyan',
  // privacy
  RECEIVED: 'info', IN_REVIEW: 'warning',
  INFO: 'info', IMPORTANT: 'warning', RELEASED: 'neutral', WITHDRAWN: 'neutral', REVOKED: 'danger',
  // registers
  REPORTED: 'info', RENEWAL: 'warning', READY: 'success', OPERATIONAL: 'success', OUTAGE: 'danger', MAINTENANCE: 'info',
};

const LABELS: Record<string, string> = { UNKNOWN: 'Not provided', HARD_STOP: 'Hard stop', NO_ANSWER: 'No answer', ON_DUTY: 'On duty', AWARDS_PREVIEWED: 'Awards previewed', IN_PROGRESS: 'In progress', AWAITING_APPROVAL: 'Awaiting approval' };

const DOT: Partial<Record<BadgeTone, string>> = {
  success: 'bg-success', warning: 'bg-warning', danger: 'bg-destructive', info: 'bg-primary', cyan: 'bg-cyan', neutral: 'bg-muted-foreground',
};

export function statusTone(status?: string | null): BadgeTone {
  return (status && TONES[status]) || 'neutral';
}

export function StatusBadge({ status, label, dot = true, className, pulse }: { status?: string | null; label?: string; dot?: boolean; className?: string; pulse?: boolean }) {
  if (!status) return <span className="text-muted-foreground">—</span>;
  const tone = statusTone(status);
  return (
    <Badge tone={tone} className={className}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', DOT[tone], pulse && 'animate-pulse-dot')} aria-hidden />}
      {label ?? LABELS[status] ?? titleCase(status)}
    </Badge>
  );
}
