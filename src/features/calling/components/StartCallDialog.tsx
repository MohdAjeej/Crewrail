import { useEffect, useState } from 'react';
import { Bot, Hand, UserCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChipSelect, MockBadge } from '@/components/common';
import { EligibleCrewList } from '@/features/vacancies/components/EligibleCrewList';
import { CALL_MODES, CHANNELS, CHANNEL_LABEL } from '@/lib/constants';
import { useOnline } from '@/hooks';
import { cn, uuid } from '@/lib/utils';
import type { CallMode, Vacancy } from '@/types/domain';
import { useStartCall } from '../api';

const ICON = { AUTO: Bot, SUPERVISED: UserCheck, MANUAL: Hand } as const;

export function StartCallDialog({ vacancy, open, onOpenChange, onStarted, initialEmployeeId }: { vacancy: Vacancy | null; open: boolean; onOpenChange: (o: boolean) => void; onStarted?: (callId: string) => void; initialEmployeeId?: string | null }) {
  const online = useOnline();
  const start = useStartCall();
  const [mode, setMode] = useState<CallMode>('AUTO');
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [channels, setChannels] = useState<string[]>(['SMS', 'VOICE', 'IN_APP']);
  // One idempotency key per dialog session: a retried submit cannot start a second call.
  const [key, setKey] = useState(uuid);
  useEffect(() => { if (open) { setKey(uuid()); setEmployeeId(initialEmployeeId ?? null); setMode(initialEmployeeId ? 'MANUAL' : 'AUTO'); } }, [open, initialEmployeeId]);

  const submit = async () => {
    const call = await start.mutateAsync({ body: { vacancyId: vacancy!.id, mode, ...(mode === 'MANUAL' ? { employeeId } : {}), channels }, idempotencyKey: key });
    onOpenChange(false);
    onStarted?.(call.id);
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
            return (
              <label key={m.value} className={cn('flex cursor-pointer flex-col gap-1 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50', mode === m.value && 'border-primary bg-primary/5 ring-1 ring-primary')}>
                <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="sr-only" />
                <span className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" />{m.label}</span>
                <span className="text-xs text-muted-foreground">{m.description}</span>
              </label>
            );
          })}
        </fieldset>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Channels</p>
          <ChipSelect ariaLabel="Channels" options={CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] }))} value={channels} onChange={setChannels} />
          <p className="text-xs text-muted-foreground">Each employee’s own contact preferences still apply.</p>
        </div>
        {mode === 'MANUAL' && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Employee to call</p>
            <div className="max-h-64 overflow-y-auto pr-1">
              <EligibleCrewList vacancyId={vacancy?.id ?? null} selectedId={employeeId} onSelect={(c) => c.eligible && setEmployeeId(c.employeeId)} showExcluded={false} compact />
            </div>
            <p className="text-xs text-muted-foreground">Only backend-eligible employees can be called directly. To call someone excluded, start the call and request an override.</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={start.isPending} disabled={!online || !vacancy || !channels.length || (mode === 'MANUAL' && !employeeId)} title={!online ? 'Calling is disabled while offline' : undefined}>
            Start {CALL_MODES.find((m) => m.value === mode)?.label.toLowerCase()} call
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
