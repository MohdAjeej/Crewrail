import { useEffect, useState } from 'react';
import { Bot, Hand, UserCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MockBadge } from '@/components/common';
import { useEligibleCrew } from '@/features/vacancies/api';
import { EligibleCrewList } from '@/features/vacancies/components/EligibleCrewList';
import { CALL_MODES } from '@/lib/constants';
import { useOnline } from '@/hooks';
import { cn } from '@/lib/utils';
import type { CallMode, Vacancy } from '@/types/domain';
import { endpointAvailable } from '@/lib/api/client';
import { withIdempotencyKey } from '@/lib/api/idempotency';
import { callPayload } from '@/lib/api/payloads';
import { useStartCall } from '../api';

/** The collection shows only mode AUTO. The other modes need the backend to accept an employee and an "advance" call. */
const OTHER_MODES = endpointAvailable('calls.advance');
const ICON = { AUTO: Bot, SUPERVISED: UserCheck, MANUAL: Hand } as const;

export function StartCallDialog({ vacancy, open, onOpenChange, onStarted, initialEmployeeId }: { vacancy: Vacancy | null; open: boolean; onOpenChange: (o: boolean) => void; onStarted?: (callId: string) => void; initialEmployeeId?: string | null }) {
  const online = useOnline();
  const start = useStartCall();
  const [mode, setMode] = useState<CallMode>('AUTO');
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  useEffect(() => { if (open) {
    setEmployeeId(OTHER_MODES ? initialEmployeeId ?? null : null);
    setMode(OTHER_MODES && initialEmployeeId ? 'MANUAL' : 'AUTO');
  } }, [open, initialEmployeeId, vacancy?.id]);

  const crew = useEligibleCrew(open && mode === 'MANUAL' ? vacancy?.id : null);
  const canStart = online && !!vacancy?.id && !start.isPending &&
    (mode === 'AUTO' || (OTHER_MODES && (mode === 'SUPERVISED' ||
      (!!employeeId && crew.isSuccess && !crew.isFetching &&
        crew.data.some((candidate) => candidate.employeeId === employeeId && candidate.eligible === true)))));

  const submit = async () => {
    if (!canStart) return;
    // The contract has no employee field, so a chosen employee is sent only where the backend supports it (tests).
    const body = { ...callPayload({ vacancyId: vacancy!.id, mode }), ...(mode === 'MANUAL' ? { employeeId } : {}) };
    try {
      const call = await withIdempotencyKey('calls.start', body, (idempotencyKey) => start.mutateAsync({ body, idempotencyKey }));
      onOpenChange(false);
      onStarted?.(call?.id ?? '');
    } catch { /* The mutation has shown the error. The dialog stays open, and a retry reuses the key. */ }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">Start crew call <MockBadge sources={['calls.start']} /></DialogTitle>
          <DialogDescription>{vacancy ? `${vacancy.trainNumber ?? vacancy.jobName} · ${vacancy.position ?? ''} · ${vacancy.boardName ?? ''}` : ''}. The backend sequences candidates, sends messages and records every attempt.</DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2 sm:grid-cols-3" aria-label="Calling mode">
          {CALL_MODES.map((m) => {
            const Icon = ICON[m.value];
            const supported = m.value === 'AUTO' || OTHER_MODES;
            return (
              <label key={m.value} title={supported ? undefined : 'Not confirmed by the backend yet'} className={cn(!supported && 'pointer-events-none opacity-50', 'flex cursor-pointer flex-col gap-1 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50', mode === m.value && 'border-primary bg-primary/5 ring-1 ring-primary')}>
                <input type="radio" name="mode" value={m.value} checked={mode === m.value} disabled={!supported} onChange={() => setMode(m.value)} className="sr-only" />
                <span className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" />{m.label}</span>
                <span className="text-xs text-muted-foreground">{supported ? m.description : 'Not confirmed by the backend yet.'}</span>
              </label>
            );
          })}
        </fieldset>
        <p className="text-xs text-muted-foreground">{OTHER_MODES ? 'The backend chooses the contact channels.' : 'Only automatic calling is available with the current service.'}</p>
        {mode === 'MANUAL' && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Employee to call</p>
            <div className="max-h-64 overflow-y-auto pr-1">
              <EligibleCrewList vacancyId={vacancy?.id ?? null} selectedId={employeeId} onSelect={(c) => { if (c.eligible) setEmployeeId(c.employeeId); }} showExcluded={false} compact />
            </div>
            <p className="text-xs text-muted-foreground">Only backend-eligible employees can be called directly. Refresh the queue if eligibility changes.</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={start.isPending} disabled={!canStart} title={!online ? 'Calling is disabled while offline' : undefined}>
            Start {CALL_MODES.find((m) => m.value === mode)?.label.toLowerCase()} call
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
