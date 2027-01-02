import { Ban, Info, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState, StatusBadge, TableSkeleton } from '@/components/common';
import { Tooltip } from '@/components/ui/tooltip';
import { fmtDayTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { EligibleCandidate } from '@/types/domain';
import { useEligibleCrew } from '../api';

/**
 * Renders the backend's ranked candidate list verbatim. Order, eligibility, exclusion
 * reasons and recommendations all come from GET /v1/vacancies/:id/eligible-crew.
 */
export function EligibleCrewList({ vacancyId, selectedId, onSelect, showExcluded = true, compact }: { vacancyId: string | null; selectedId?: string | null; onSelect?: (c: EligibleCandidate) => void; showExcluded?: boolean; compact?: boolean }) {
  const q = useEligibleCrew(vacancyId);
  if (!vacancyId) return <EmptyState title="Select a vacancy" description="The backend-ranked eligible crew list appears here." compact />;
  if (q.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (q.isError) return <ErrorState error={q.error} compact onRetry={() => q.refetch()} />;
  const rows = (q.data ?? []).filter((c) => showExcluded || c.eligible === true);
  const eligible = rows.filter((c) => c.eligible);
  const unstated = rows.filter((c) => c.eligible === null);
  const excluded = rows.filter((c) => c.eligible === false);
  if (!rows.length) return <EmptyState title="No candidates returned" description="Check vacancy details and crew eligibility before continuing." compact />;

  const item = (c: EligibleCandidate) => (
    <li key={c.employeeId}>
      <button
        type="button"
        disabled={!onSelect}
        onClick={() => onSelect?.(c)}
        aria-pressed={selectedId === c.employeeId}
        data-candidate={c.employeeId}
        className={cn(
          'flex w-full items-start gap-3 rounded-lg border p-2.5 text-left transition-colors',
          onSelect && 'hover:bg-muted/60',
          selectedId === c.employeeId ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border',
          c.eligible === false && 'bg-muted/40',
        )}
      >
        <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular', c.eligible ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>{c.eligible !== false ? c.rank : <Ban className="h-3.5 w-3.5" />}</span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{c.name}</span>
            {c.recommended && <Badge tone="success" className="gap-1"><Star className="h-3 w-3" />Recommended</Badge>}
            {c.explanation && <Tooltip content={c.explanation}><Info className="h-3.5 w-3.5 text-muted-foreground" aria-label={`Why: ${c.explanation}`} /></Tooltip>}
          </div>
          {!compact && (
            <div className="flex flex-wrap gap-1">
              <StatusBadge status={c.availability} />
              <StatusBadge status={c.restStatus} />
              <StatusBadge status={c.qualificationStatus} />
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            Seniority {c.seniorityRank == null ? 'not provided' : `#${c.seniorityRank}`}{c.boardPosition ? ` · board #${c.boardPosition}` : ''}{c.availableAt ? ` · available ${fmtDayTime(c.availableAt)}` : ''}
          </p>
          {c.eligible !== true && c.exclusionReasons.length > 0 && (
            <ul className="space-y-0.5 text-xs text-destructive">{c.exclusionReasons.map((r) => <li key={r}>• {r}</li>)}</ul>
          )}
        </div>
      </button>
    </li>
  );

  return (
    <div className="space-y-3">
      <ol className="space-y-1.5" aria-label="Eligible crew in backend rank order">{eligible.map(item)}</ol>
      {unstated.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground">Returned without an eligibility decision ({unstated.length})</p>
          <ol className="space-y-1.5">{unstated.map(item)}</ol>
        </div>
      )}
      {showExcluded && excluded.length > 0 && (
        <details className="group" open={!eligible.length}>
          <summary className="cursor-pointer select-none text-xs font-semibold text-muted-foreground">Excluded by backend ({excluded.length})</summary>
          <ul className="mt-1.5 space-y-1.5">{excluded.map(item)}</ul>
        </details>
      )}
    </div>
  );
}
