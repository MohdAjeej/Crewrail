import { windowLabel } from '@/features/duty-rest/windows';
import { Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { DescriptionList, ErrorState, StatusBadge, WindowBar } from '@/components/common';
import { fmtDayTime, fmtMinutes, fmtRelative } from '@/lib/format';
import { useMyDutyRest } from '../api';
import { MyHeader } from '../components/MobileBits';

export function MyDutyRest() {
  const q = useMyDutyRest();
  const d = q.data;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Duty & rest" subtitle="Calculated by the compliance service. Contact your supervisor if something looks wrong." sources={['me.dutyRest']} />
      {q.isLoading ? <Skeleton className="h-60" /> : q.isError || !d ? <ErrorState error={q.error ?? new Error('No status available')} onRetry={() => q.refetch()} /> : (
        <>
          <Card>
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Current state</span><StatusBadge status={d.state} /></div>
              <DescriptionList columns={2} items={[
                { label: 'Duty remaining', value: fmtMinutes(d.remainingDutyMinutes) },
                { label: 'Current duty', value: fmtMinutes(d.currentDutyMinutes) },
                { label: 'Rest completed', value: `${fmtMinutes(d.completedRestMinutes)} of ${fmtMinutes(d.requiredRestMinutes)}` },
                ...(d.restMinutesRemaining != null ? [{ label: 'Rest remaining', value: fmtMinutes(d.restMinutesRemaining) }] : []),
                ...(d.state === 'UNKNOWN' && d.reportedStatus ? [{ label: 'Reported by the backend', value: d.reportedStatus }] : []),
                { label: 'Available from', value: d.projectedAvailableAt ? fmtDayTime(d.projectedAvailableAt) : '—' },
              ]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Rolling windows</CardTitle></CardHeader>
            <CardContent className="space-y-3">{!d.windows.length && <p className="text-sm text-muted-foreground">Not provided by the backend.</p>}{d.windows.map((w) => <WindowBar key={w.window} label={windowLabel(w.window)} used={w.usedMinutes} limit={w.limitMinutes} />)}</CardContent>
          </Card>
          <Card><CardContent className="flex gap-2 p-4 text-sm"><Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><div><p>{d.explanation || 'The backend sent no explanation. Contact your supervisor if you are unsure whether you may work.'}</p><p className="mt-1 text-xs text-muted-foreground">Rule version {d.ruleVersion} · evaluated {fmtRelative(d.evaluatedAt)}</p></div></CardContent></Card>
        </>
      )}
    </div>
  );
}
