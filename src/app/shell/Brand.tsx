import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8', className)} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#1E293B" />
      <path d="M18 46 28 18h8l10 28" fill="none" stroke="#06B6D4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 36h20M20 41h24" stroke="#2563EB" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ collapsed, light }: { collapsed?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <div className="leading-tight">
          <p className={cn('text-[15px] font-bold tracking-tight', light ? 'text-white' : 'text-foreground')}>CrewRail</p>
          <p className={cn('text-[10px] font-medium uppercase tracking-wider', light ? 'text-sidebar-muted' : 'text-muted-foreground')}>Ontario Northland</p>
        </div>
      )}
    </div>
  );
}
