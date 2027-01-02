import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Lock, PlugZap, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { ApiError, toApiError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';

/** The heading level is h1 when the state takes the place of a whole page (`page`). */
export function EmptyState({ icon, title, description, action, className, compact, page }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; className?: string; compact?: boolean; page?: boolean }) {
  const Title = page ? 'h1' : 'p';
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'gap-1.5 py-6' : 'gap-2 py-12', className)}>
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:h-5 [&_svg]:w-5">{icon ?? <Inbox />}</div>
      <Title className="text-sm font-semibold">{title}</Title>
      {description && <p className="max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className, compact, page }: { error: unknown; onRetry?: () => void; className?: string; compact?: boolean; page?: boolean }) {
  const Title = page ? 'h1' : 'p';
  const e = toApiError(error);
  const icon = e.kind === 'network' || e.kind === 'timeout' ? <WifiOff /> : e.kind === 'forbidden' ? <Lock /> : e.kind === 'not_found' || e.kind === 'not_implemented' ? <PlugZap /> : <AlertTriangle />;
  const title =
    e.kind === 'network' ? 'Service unreachable'
    : e.kind === 'forbidden' ? 'Access denied'
    : e.kind === 'not_found' ? 'Not found'
    : e.kind === 'timeout' ? 'The server did not respond'
    : e.kind === 'rate_limited' ? 'Too many requests'
    : e.kind === 'insecure' ? 'Connection not secure'
    : e.kind === 'unauthorized' ? 'Sign-in required'
    : e.kind === 'server' ? 'Server error'
    : e.kind === 'not_implemented' ? 'Not available yet'
    : 'Could not load data';
  const description = e.message;
  // Asking again cannot help when there is no API, no permission or no secure connection.
  const canRetry = !['forbidden', 'not_implemented', 'insecure', 'unauthorized'].includes(e.kind);
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center gap-2 text-center', compact ? 'py-6' : 'py-12', className)}>
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive [&_svg]:h-5 [&_svg]:w-5">{icon}</div>
      <Title className="text-sm font-semibold">{title}</Title>
      <p className="max-w-md text-xs text-muted-foreground">{description}</p>
      {e.requestId && <p className="font-mono text-[10px] text-muted-foreground">Ref {e.requestId}</p>}
      {onRetry && canRetry && (
        <Button variant="outline" size="sm" className="mt-1" onClick={onRetry}>
          <RefreshCw /> Try again
        </Button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2 p-3" role="status" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className={cn('h-6', c === 0 ? 'w-1/4' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-3 sm:grid-cols-2 lg:grid-cols-4', className)} aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-24 rounded-xl" />
      ))}
    </div>
  );
}

interface QueryLike<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** Renders loading / error / empty / data states for a TanStack query consistently. */
export function QueryState<T>({ query, children, loading, empty, isEmpty, compact }: { query: QueryLike<T>; children: (data: T) => ReactNode; loading?: ReactNode; empty?: ReactNode; isEmpty?: (d: T) => boolean; compact?: boolean }) {
  if (query.isLoading) return <>{loading ?? <TableSkeleton />}</>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} compact={compact} />;
  if (query.data === undefined) return null;
  const emptyCheck = isEmpty ?? ((d: T) => Array.isArray(d) && d.length === 0);
  if (emptyCheck(query.data)) return <>{empty ?? <EmptyState title="Nothing to show" description="No records match the current filters." compact={compact} />}</>;
  return <>{children(query.data)}</>;
}

export { ApiError };
