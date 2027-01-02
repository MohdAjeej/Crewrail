import { CheckCircle2, Megaphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState, Field } from '@/components/common';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { endpointAvailable } from '@/lib/api/client';
import { useOnline } from '@/hooks';
import { fmtDateTime, fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAckNotice, useMyNotices } from '../api';
import { MyHeader } from '../components/MobileBits';

export function MyNotices() {
  const q = useMyNotices();
  const ack = useAckNotice();
  const online = useOnline();
  const sorted = [...(q.data ?? [])].sort((a, b) => Number(!!a.acknowledgedAt || !a.requiresAck) - Number(!!b.acknowledgedAt || !b.requiresAck) || String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? '')));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Notices" subtitle="Bulletins and operating notices. Some require acknowledgement." sources={['me.notices']} />
      {!endpointAvailable('me.notices') && <AcknowledgeById />}
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !sorted.length ? <EmptyState icon={<Megaphone />} title="No notices" /> : sorted.map((n) => (
        <Card key={n.id} className={cn(n.severity === 'CRITICAL' && 'border-destructive/50', n.severity === 'IMPORTANT' && 'border-warning/50')}>
          <CardContent className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{n.title || 'Notice'}</p>
              {typeof n.severity === 'string' && <Badge tone={n.severity === 'CRITICAL' ? 'danger' : n.severity === 'IMPORTANT' ? 'warning' : 'neutral'}>{n.severity.toLowerCase()}</Badge>}
            </div>
            <p className="whitespace-pre-line text-sm">{n.body || 'Notice content unavailable'}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-muted-foreground">{n.publishedAt ? fmtRelative(n.publishedAt) : 'Publication date unavailable'}</span>
              {n.requiresAck && n.id && n.body && (n.acknowledgedAt
                ? <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged {fmtDateTime(n.acknowledgedAt)}</span>
                : <Button size="sm" disabled={!online} loading={ack.isPending && ack.variables?.params?.id === n.id} onClick={() => ack.mutate({ params: { id: n.id } })}>Acknowledge</Button>)}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** The backend can record an acknowledgement but cannot list notices yet. */
function AcknowledgeById() {
  const ack = useAckNotice();
  const online = useOnline();
  const [id, setId] = useState('');
  return (
    <Card>
      <CardContent className="p-4">
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); await ack.mutateAsync({ params: { id: id.trim() } }); setId(''); }}>
          <Field label="Acknowledge a notice by ID" htmlFor="notice-id" hint="Read the notice first. Its ID is on the copy you were given."><Input id="notice-id" value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" /></Field>
          <Button type="submit" disabled={!online || !id.trim()} loading={ack.isPending}>Acknowledge</Button>
        </form>
      </CardContent>
    </Card>
  );
}
