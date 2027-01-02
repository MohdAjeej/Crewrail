import { windowLabel } from '@/features/duty-rest/windows';
import { Link } from 'react-router-dom';
import { BellRing, CalendarDays, CalendarOff, HeartPulse, ListOrdered, Megaphone, PhoneCall } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge, WindowBar } from '@/components/common';
import { Skeleton } from '@/components/ui/misc';
import { useAuthStore } from '@/lib/auth/store';
import { fmtDayTime, fmtMinutes, fmtRelative, fmtTime } from '@/lib/format';
import { useMyBalances, useMyBoard, useMyCalls, useMyDutyRest, useMyNotices, useMySchedule, ScheduleLabels } from '../api';
import { MyHeader, TileLink } from '../components/MobileBits';

export function MyHome() {
  const user = useAuthStore((s) => s.user);
  const schedule = useMySchedule();
  const calls = useMyCalls();
  const board = useMyBoard();
  const duty = useMyDutyRest();
  const notices = useMyNotices();
  const balances = useMyBalances();
  const now = Date.now();
  const upcoming = (schedule.data ?? []).filter((s) => Date.parse(s.end) >= now && s.status !== 'CANCELLED').slice(0, 3);
  const pendingCall = calls.data?.find((c) => c.status === 'PENDING');
  const unread = (notices.data ?? []).filter((n) => n.requiresAck && !n.acknowledgedAt).length;
  const vacation = balances.data?.find((b) => b.type === 'VACATION');
  const firstBoard = board.data?.[0];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title={`Hello, ${user?.name.split(' ')[0] ?? 'there'}`} subtitle="Your schedule, calls and requests in one place." />
      {calls.isError && <Card className="border-destructive/40"><CardContent className="p-3 text-sm">Call-outs could not be loaded. If you expect a call, contact the crew office.</CardContent></Card>}
      {pendingCall && (
        <Card className="border-primary bg-primary/5">
          <CardContent className="flex items-center gap-3 p-4">
            <BellRing className="h-6 w-6 shrink-0 animate-pulse text-primary" />
            <div className="min-w-0 flex-1"><p className="font-semibold">You have a call-out</p><p className="truncate text-sm text-muted-foreground">{pendingCall.vacancyLabel} · respond {fmtRelative(pendingCall.expiresAt)}</p></div>
            <Button asChild size="sm"><Link to="/me/calls">Respond</Link></Button>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <TileLink to="/me/board" icon={<ListOrdered />} label="Board position" tone="primary" value={firstBoard ? `#${firstBoard.position} of ${firstBoard.total}` : board.isLoading ? '…' : board.isError ? 'Unavailable' : 'Not on a board'} hint={firstBoard ? `${firstBoard.boardName}${firstBoard.estimatedCallAt ? ` · est. ${fmtTime(firstBoard.estimatedCallAt)}` : ''}` : undefined} />
        <TileLink to="/me/duty-rest" icon={<HeartPulse />} label="Duty & rest" tone={duty.data?.state === 'HARD_STOP' ? 'danger' : duty.data?.state === 'WARNING' || duty.data?.state === 'RESTING' ? 'warning' : undefined} value={duty.data ? <StatusBadge status={duty.data.state} /> : duty.isError ? 'Unavailable' : '…'} hint={duty.data ? `${fmtMinutes(duty.data.remainingDutyMinutes)} duty remaining` : undefined} />
        <TileLink to="/me/notices" icon={<Megaphone />} label="Notices" value={notices.isError ? 'Unavailable' : notices.isLoading ? '…' : unread ? `${unread} to acknowledge` : 'All caught up'} tone={notices.isError || unread ? 'warning' : undefined} />
        <TileLink to="/me/leave" icon={<CalendarOff />} label="Vacation balance" value={vacation ? `${Math.round(vacation.remainingHours / 8)} days left` : balances.isError ? 'Unavailable' : '…'} hint={vacation ? `${vacation.pendingHours}h pending approval` : undefined} />
      </div>
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="flex items-center gap-2 text-base"><CalendarDays className="h-4 w-4" /> Next up</CardTitle><Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/me/schedule">Full schedule</Link></Button></CardHeader>
        <CardContent className="space-y-2">
          {schedule.isLoading ? <Skeleton className="h-16" /> : schedule.error instanceof ScheduleLabels ? <p className="text-sm">{schedule.error.labels.slice(0, 3).join(', ')}. Times were not sent; confirm them with the crew office.</p> : schedule.isError ? <p className="text-sm text-destructive">Schedule unavailable — contact the crew office.</p> : !upcoming.length ? <p className="text-sm text-muted-foreground">Nothing scheduled.</p> : upcoming.map((s) => (
            <div key={s.id} className="flex items-center gap-3 rounded-lg border p-2.5">
              <div className="w-16 shrink-0 text-center"><p className="text-xs text-muted-foreground">{fmtDayTime(s.start).split(',')[0]}</p><p className="font-semibold tabular">{fmtTime(s.start)}</p></div>
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{s.title}</p><p className="truncate text-xs text-muted-foreground">{[s.trainNumber, s.position, s.terminalName].filter(Boolean).join(' · ') || s.kind.toLowerCase()}</p></div>
              {s.status && <StatusBadge status={s.status} />}
            </div>
          ))}
        </CardContent>
      </Card>
      {duty.data && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><PhoneCall className="h-4 w-4" /> Duty windows</CardTitle></CardHeader>
          <CardContent className="space-y-3">{duty.data.windows.map((w) => <WindowBar key={w.window} label={windowLabel(w.window)} used={w.usedMinutes} limit={w.limitMinutes} />)}</CardContent>
        </Card>
      )}
    </div>
  );
}
