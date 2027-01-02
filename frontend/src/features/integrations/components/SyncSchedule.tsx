import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { DescriptionList, Field, MockBadge } from '@/components/common';
import { useApiMutation } from '@/lib/api/hooks';
import { TZ_LABEL, fmtDateTime } from '@/lib/format';
import type { Integration } from '@/types/domain';

const FREQUENCY = [['EVERY_15_MINUTES', 'Every 15 minutes'], ['HOURLY', 'Hourly'], ['DAILY', 'Daily'], ['WEEKLY', 'Weekly'], ['MONTHLY', 'Monthly']];
const timed = (f: string) => ['DAILY', 'WEEKLY', 'MONTHLY'].includes(f);

export function SyncSchedule({ i, canEdit }: { i: Integration; canEdit: boolean }) {
  const initial = { enabled: i.syncSchedule?.enabled ?? false, frequency: i.syncSchedule?.frequency ?? 'DAILY', time: i.syncSchedule?.time ?? '' };
  const [s, setS] = useState(initial);
  const save = useApiMutation('integrations.updateSchedule', { invalidate: [['integrations']], success: 'Schedule saved' });
  const sync = useApiMutation('integrations.sync', { invalidate: [['integrations']], success: 'Synchronization started' });
  const missing = s.enabled && timed(s.frequency) && !s.time;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2">Sync frequency <MockBadge sources={['integrations.updateSchedule']} /></CardTitle><CardDescription>{i.syncSchedule ? 'How often data is exchanged automatically.' : 'The service did not say how often this runs.'}</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Field label="Run automatically" htmlFor="sy-on"><Switch id="sy-on" disabled={!canEdit} checked={s.enabled} onCheckedChange={(enabled) => setS({ ...s, enabled })} /></Field>
          <Field label="Frequency" htmlFor="sy-f"><NativeSelect id="sy-f" disabled={!canEdit || !s.enabled} value={s.frequency} onChange={(e) => setS({ ...s, frequency: e.target.value })}>{FREQUENCY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></Field>
          {timed(s.frequency) && <Field label={`Time (${TZ_LABEL})`} htmlFor="sy-t" required={s.enabled} error={missing ? 'Choose a time' : undefined}><Input id="sy-t" type="time" disabled={!canEdit || !s.enabled} value={s.time} onChange={(e) => setS({ ...s, time: e.target.value })} /></Field>}
          {canEdit && <div className="flex justify-end"><Button endpoint="integrations.updateSchedule" disabled={missing || JSON.stringify(s) === JSON.stringify(initial)} loading={save.isPending} onClick={() => save.mutate({ params: { key: i.key }, body: { ...s, time: timed(s.frequency) ? s.time : null } })}>Save schedule</Button></div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Runs</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <DescriptionList items={[{ label: 'Last run', value: i.lastSyncAt ? fmtDateTime(i.lastSyncAt) : 'Never' }, { label: 'Next run', value: i.nextSyncAt ? fmtDateTime(i.nextSyncAt) : 'Not scheduled' }]} />
          {canEdit && <Button variant="outline" endpoint="integrations.sync" disabled={i.status === 'NOT_CONFIGURED'} loading={sync.isPending} onClick={() => sync.mutate({ params: { key: i.key } })}><RefreshCw /> Synchronize now</Button>}
          {i.status === 'NOT_CONFIGURED' && <p className="text-xs text-muted-foreground">This connection has not been set up yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
