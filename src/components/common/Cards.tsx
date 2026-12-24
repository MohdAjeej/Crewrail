import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { Tooltip } from '@/components/ui/tooltip';
import type { EndpointId } from '@/lib/api/endpoints';
import { MockBadge } from './DataSource';
import { EmptyState, ErrorState } from './States';
import { cn } from '@/lib/utils';

type Tone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'cyan';
const toneIcon: Record<Tone, string> = {
  default: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/15 text-amber-600 dark:text-warning',
  danger: 'bg-destructive/10 text-destructive',
  cyan: 'bg-cyan/10 text-cyan',
};

export function KpiCard({ label, value: rawValue, icon, tone = 'default', hint, delta: rawDelta, deltaGood = 'up', href, loading, error, footer: rawFooter, className }: {
  label: string; value: ReactNode; icon?: ReactNode; tone?: Tone; hint?: string; delta?: number | null; deltaGood?: 'up' | 'down'; href?: string; loading?: boolean;
  /** When the source query failed: never show a computed value (a stale "0" is misleading in operations). */
  error?: boolean; footer?: ReactNode; className?: string;
}) {
  const value = error ? '—' : rawValue;
  const delta = error ? null : rawDelta;
  const footer = error ? 'Unavailable' : rawFooter;
  const good = delta == null ? null : deltaGood === 'up' ? delta >= 0 : delta <= 0;
  const inner = (
    <Card className={cn('group h-full p-4 transition-shadow', href && 'hover:shadow-elevated focus-within:ring-2 focus-within:ring-ring', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1 truncate text-xs font-medium text-muted-foreground">
            {label}
            {hint && (
              <Tooltip content={hint}>
                <Info className="h-3 w-3 shrink-0" aria-label={hint} />
              </Tooltip>
            )}
          </p>
          {loading ? <Skeleton className="mt-2 h-7 w-16" /> : <p className="mt-1 text-2xl font-semibold tabular tracking-tight">{value}</p>}
        </div>
        {icon && <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&_svg]:h-[18px] [&_svg]:w-[18px]', toneIcon[tone])}>{icon}</div>}
      </div>
      {(delta != null || footer) && !loading && (
        <div className="mt-2 flex items-center gap-2 text-xs">
          {delta != null && (
            <span className={cn('inline-flex items-center font-medium', good ? 'text-success' : 'text-destructive')}>
              {delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {Math.abs(delta)}%
            </span>
          )}
          {footer && <span className="truncate text-muted-foreground">{footer}</span>}
        </div>
      )}
    </Card>
  );
  return href ? (
    <Link to={href} className="block rounded-xl focus-visible:outline-none" aria-label={`${label}: ${typeof value === 'string' || typeof value === 'number' ? value : ''}`}>
      {inner}
    </Link>
  ) : (
    inner
  );
}

export function ChartCard({ title, description, actions, children, loading, error, onRetry, empty, sources, className, height = 260, bodyClassName }: {
  title: string; description?: string; actions?: ReactNode; children: ReactNode; loading?: boolean; error?: unknown; onRetry?: () => void; empty?: boolean; sources?: EndpointId[]; className?: string; height?: number; bodyClassName?: string;
}) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CardTitle>{title}</CardTitle>
            {sources && <MockBadge sources={sources} />}
          </div>
          {description && <CardDescription className="mt-1">{description}</CardDescription>}
        </div>
        {actions}
      </CardHeader>
      <CardContent className={cn('flex-1', bodyClassName)}>
        <div style={{ minHeight: height }} className="relative">
          {loading ? (
            <Skeleton className="absolute inset-0" />
          ) : error ? (
            <ErrorState error={error} onRetry={onRetry} compact />
          ) : empty ? (
            <EmptyState title="No data for this period" compact />
          ) : (
            children
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function DescriptionList({ items, columns = 2, className }: { items: { label: string; value: ReactNode; full?: boolean }[]; columns?: 1 | 2 | 3 | 4; className?: string }) {
  const cols = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[columns];
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3', cols, className)}>
      {items.map((it) => (
        <div key={it.label} className={cn('min-w-0', it.full && 'sm:col-span-full')}>
          <dt className="text-xs font-medium text-muted-foreground">{it.label}</dt>
          <dd className="mt-0.5 break-words text-sm">{it.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StatPill({ label, value, tone = 'default' }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className={cn('rounded-lg px-3 py-2', toneIcon[tone])}>
      <p className="text-[11px] font-medium opacity-80">{label}</p>
      <p className="text-lg font-semibold tabular">{value}</p>
    </div>
  );
}
