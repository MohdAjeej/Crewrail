import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { usePermission } from '@/lib/auth/store';
import type { Permission } from '@/lib/auth/permissions';
import { Tooltip } from '@/components/ui/tooltip';
import { Progress } from '@/components/ui/misc';
import { fmtMinutes } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Renders children only when the user holds the permission (UI convenience — backend still authorises). */
export function Can({ permission, children, fallback = null }: { permission: Permission | Permission[]; children: ReactNode; fallback?: ReactNode }) {
  return usePermission(permission) ? <>{children}</> : <>{fallback}</>;
}

export function NoAccess({ what = 'this information' }: { what?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
      <Lock className="h-3.5 w-3.5" aria-hidden /> You are not authorised to view {what}.
    </div>
  );
}

export interface TimelineItem {
  id: string;
  title: ReactNode;
  time: ReactNode;
  body?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  icon?: ReactNode;
}
const dotTone = { default: 'bg-muted-foreground', success: 'bg-success', warning: 'bg-warning', danger: 'bg-destructive', info: 'bg-primary' };
export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn('relative space-y-4 border-l pl-5', className)}>
      {items.map((it) => (
        <li key={it.id} className="relative">
          <span className={cn('absolute -left-[25px] top-1 flex h-3 w-3 items-center justify-center rounded-full ring-4 ring-card', dotTone[it.tone ?? 'default'])} aria-hidden />
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="text-sm font-medium">{it.title}</p>
            <p className="text-xs text-muted-foreground tabular">{it.time}</p>
          </div>
          {it.body && <div className="mt-0.5 text-xs text-muted-foreground">{it.body}</div>}
        </li>
      ))}
    </ol>
  );
}

/** Accessible progress bar for duty windows. Thresholds come from backend-provided limits; colouring only. */
export function WindowBar({ label, used, limit, className }: { label: string; used: number; limit: number; className?: string }) {
  const pct = limit > 0 ? (used / limit) * 100 : 0;
  const tone = pct >= 100 ? 'bg-destructive' : pct >= 85 ? 'bg-warning' : 'bg-primary';
  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="tabular text-muted-foreground">
          {fmtMinutes(used)} / {fmtMinutes(limit)}
        </span>
      </div>
      <Progress value={pct} indicatorClassName={tone} label={`${label}: ${Math.round(pct)}% of limit used`} />
    </div>
  );
}

export function KeyHint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      {keys.map((k) => (
        <kbd key={k} className="rounded border bg-muted px-1 font-mono text-[10px]">{k}</kbd>
      ))}
      {label}
    </span>
  );
}

export function InfoTip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return <Tooltip content={content}><span className="cursor-help underline decoration-dotted underline-offset-2">{children}</span></Tooltip>;
}

export function Masked({ value, mask, canView }: { value?: string | null; mask: (v?: string | null) => string; canView: boolean }) {
  return <span className={cn(!canView && 'font-mono text-muted-foreground')}>{canView ? value ?? '—' : mask(value)}</span>;
}
