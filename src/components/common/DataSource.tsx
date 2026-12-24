import { FlaskConical } from 'lucide-react';
import { Tooltip } from '@/components/ui/tooltip';
import { isMocked } from '@/lib/api/client';
import type { EndpointId } from '@/lib/api/endpoints';
import { endpoints } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';

/**
 * Shows a MOCK badge when any of the listed endpoints is served by development fixtures.
 * Never shown when every endpoint goes to the real backend.
 */
export function MockBadge({ sources, className }: { sources: EndpointId[]; className?: string }) {
  const mocked = sources.filter((s) => isMocked(s));
  if (!mocked.length) return null;
  const tip = (
    <div className="space-y-1">
      <p className="font-semibold">Synthetic development data</p>
      <p>Served by Mock Service Worker — not from the CrewRail backend:</p>
      <ul className="list-inside list-disc font-mono text-[10px]">
        {mocked.slice(0, 6).map((m) => (
          <li key={m}>{endpoints[m].method} {endpoints[m].path}</li>
        ))}
        {mocked.length > 6 && <li>+{mocked.length - 6} more</li>}
      </ul>
    </div>
  );
  return (
    <Tooltip content={tip}>
      <span tabIndex={0} className={cn('inline-flex cursor-help items-center gap-1 rounded border border-dashed border-amber-500/60 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:bg-amber-500/10 dark:text-amber-400', className)}>
        <FlaskConical className="h-3 w-3" aria-hidden /> Mock
      </span>
    </Tooltip>
  );
}
