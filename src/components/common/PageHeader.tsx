import type { ReactNode } from 'react';
import type { EndpointId } from '@/lib/api/endpoints';
import { MockBadge } from './DataSource';
import { cn } from '@/lib/utils';

export function PageHeader({ title, description, actions, sources, icon, className, meta }: { title: string; description?: string; actions?: ReactNode; sources?: EndpointId[]; icon?: ReactNode; className?: string; meta?: ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <div className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:flex [&_svg]:h-5 [&_svg]:w-5">{icon}</div>}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold sm:text-2xl">{title}</h1>
            {sources && <MockBadge sources={sources} />}
          </div>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          {meta && <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{meta}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, description, actions, children, className }: { title: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-3', className)}>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
