import { ListOrdered } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress, Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/common';
import { fmtDayTime, fmtRelative } from '@/lib/format';
import { useMyBoard } from '../api';
import { MyHeader } from '../components/MobileBits';

export function MyBoard() {
  const q = useMyBoard();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Board position" subtitle="Updated every minute. Estimates come from the backend and can change." sources={['me.board']} />
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState icon={<ListOrdered />} title="You are not on a board" /> : q.data.map((b) => (
        <Card key={b.boardId}>
          <CardContent className="space-y-4 p-5">
            <p className="text-sm text-muted-foreground">{b.boardName}</p>
            <div className="flex items-end gap-3"><span className="text-5xl font-bold tabular text-primary">#{b.position}</span><span className="pb-1.5 text-muted-foreground">of {b.total}</span></div>
            <Progress value={b.total ? ((b.total - b.position + 1) / b.total) * 100 : 0} label="Position on board (closer to the top = sooner)" />
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-muted/60 p-3"><p className="text-xs text-muted-foreground">Ahead of you</p><p className="text-lg font-semibold tabular">{b.ahead}</p></div>
              <div className="rounded-lg bg-muted/60 p-3"><p className="text-xs text-muted-foreground">Estimated call</p><p className="font-semibold">{b.estimatedCallAt ? fmtDayTime(b.estimatedCallAt) : '—'}</p>{b.estimatedCallAt && <p className="text-xs text-muted-foreground">{fmtRelative(b.estimatedCallAt)}</p>}</div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
