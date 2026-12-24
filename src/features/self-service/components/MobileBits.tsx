import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { MockBadge } from '@/components/common';
import type { EndpointId } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';

/** Compact mobile-first page title used across the employee portal. */
export function MyHeader({ title, subtitle, sources, action }: { title: string; subtitle?: string; sources?: EndpointId[]; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">{title}{sources && <MockBadge sources={sources} />}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function TileLink({ to, icon, label, value, hint, tone }: { to: string; icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; tone?: 'warning' | 'danger' | 'primary' }) {
  return (
    <Link to={to} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className={cn('h-full transition-shadow group-hover:shadow-md', tone === 'danger' && 'border-destructive/40', tone === 'warning' && 'border-warning/50')}>
        <CardContent className="flex h-full items-center gap-3 p-3.5">
          <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted [&_svg]:h-5 [&_svg]:w-5', tone === 'primary' && 'bg-primary/10 text-primary', tone === 'warning' && 'bg-warning/15 text-amber-700 dark:text-warning', tone === 'danger' && 'bg-destructive/10 text-destructive')}>{icon}</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="truncate font-semibold">{value}</p>
            {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </CardContent>
      </Card>
    </Link>
  );
}
