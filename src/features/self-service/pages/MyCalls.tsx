import { useEffect, useState } from 'react';
import { Check, PhoneCall, PhoneOff, WifiOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog, EmptyState, ErrorState, StatusBadge } from '@/components/common';
import { Skeleton } from '@/components/ui/misc';
import { useOnline } from '@/hooks';
import { fmtDayTime, fmtRelative } from '@/lib/format';
import { useMyCalls, useRespondCall, type MyCall } from '../api';
import { MyHeader } from '../components/MobileBits';

function Countdown({ to }: { to?: string }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  if (!to) return null;
  const s = Math.max(0, Math.round((new Date(to).getTime() - Date.now()) / 1000));
  return <span className="font-mono tabular" aria-live="off">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>;
}

export function MyCalls() {
  const q = useMyCalls();
  const respond = useRespondCall();
  const online = useOnline();
  const [declining, setDeclining] = useState<MyCall | null>(null);
  const pending = (q.data ?? []).filter((c) => c.status === 'PENDING');
  const past = (q.data ?? []).filter((c) => c.status !== 'PENDING');
  const answer = (c: MyCall, outcome: 'ACCEPTED' | 'REFUSED') => respond.mutateAsync({ params: { attemptId: c.attemptId }, body: { outcome }, idempotencyKey: `${c.attemptId}-${outcome}` });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Call-outs" subtitle="Respond before the call expires. Your answer is recorded by the calling service." sources={['me.calls']} />
      {!online && <Card className="border-warning/50"><CardContent className="flex items-center gap-2 p-3 text-sm"><WifiOff className="h-4 w-4" /> You are offline. Responding to calls is disabled until you reconnect — or call the crew office.</CardContent></Card>}
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          {!pending.length ? <EmptyState icon={<PhoneOff />} title="No active call-outs" description="You'll be notified by your preferred channel when you are called." /> : pending.map((c) => (
            <Card key={c.attemptId} className="border-primary">
              <CardContent className="space-y-4 p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary"><PhoneCall className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold leading-tight">{c.vacancyLabel}</p>
                    <p className="text-sm text-muted-foreground">Report {fmtDayTime(c.startAt)}</p>
                  </div>
                  <div className="text-right"><p className="text-xs text-muted-foreground">Expires in</p><p className="text-lg font-semibold"><Countdown to={c.expiresAt} /></p></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button endpoint="me.respondCall" size="lg" variant="outline" disabled={!online || respond.isPending} onClick={() => setDeclining(c)}><X /> Decline</Button>
                  <Button endpoint="me.respondCall" size="lg" variant="success" disabled={!online} loading={respond.isPending} onClick={() => answer(c, 'ACCEPTED')}><Check /> Accept</Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {past.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Recent</h2>
              {past.map((c) => (
                <Card key={c.attemptId}><CardContent className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{c.vacancyLabel}</p><p className="text-xs text-muted-foreground">{fmtRelative(c.startAt)}</p></div>
                  <StatusBadge status={c.outcome ?? c.status} />
                </CardContent></Card>
              ))}
            </section>
          )}
        </>
      )}
      <ConfirmDialog open={!!declining} onOpenChange={(o) => !o && setDeclining(null)} title="Decline this call?" description="Declining may count as a refusal under your collective agreement. The crew office is notified." confirmLabel="Decline call" destructive loading={respond.isPending}
        onConfirm={async () => { await answer(declining!, 'REFUSED'); setDeclining(null); }} />
    </div>
  );
}
