import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Field, FormGrid, MockBadge, QueryState, StatusBadge } from '@/components/common';
import { useApiList, useApiMutation } from '@/lib/api/hooks';
import { CHANNEL_LABEL } from '@/lib/constants';
import { channelErrors, type Channel } from '../channels';

export function ChannelSettings() {
  const q = useApiList<Channel>(['admin', 'channels'], 'admin.channels');
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">How each channel sends and retries. Provider accounts and keys are kept on the server and are never shown here. <MockBadge sources={['admin.channels']} /></p>
      <QueryState query={q}>{(list) => <div className="grid gap-4 lg:grid-cols-2">{list.map((c) => <ChannelCard key={c.channel} saved={c} />)}</div>}</QueryState>
    </div>
  );
}

function ChannelCard({ saved }: { saved: Channel }) {
  const [c, setC] = useState(saved);
  const save = useApiMutation('admin.updateChannel', { invalidate: [['admin', 'channels']], success: 'Channel settings saved' });
  useEffect(() => setC(saved), [saved]);
  const e = channelErrors(c);
  const id = (k: string) => `ch-${c.channel}-${k}`;
  const label = CHANNEL_LABEL[c.channel] ?? c.channel;
  const number = (n: number) => (Number.isNaN(n) ? '' : n);
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="text-base">{label}</CardTitle><CardDescription>{c.enabled ? 'In use' : 'Turned off'}</CardDescription></div>{c.providerStatus && <StatusBadge status={c.providerStatus} />}</CardHeader>
      <CardContent className="space-y-3">
        <FormGrid>
          <Field label="Enabled" htmlFor={id('on')}><Switch id={id('on')} aria-label={`${label} enabled`} checked={c.enabled} onCheckedChange={(v) => setC({ ...c, enabled: v })} /></Field>
          <Field label="Respect quiet hours" htmlFor={id('quiet')}><Switch id={id('quiet')} aria-label={`${label} respects quiet hours`} checked={c.respectQuietHours} onCheckedChange={(v) => setC({ ...c, respectQuietHours: v })} /></Field>
          {c.channel !== 'IN_APP' && <Field label="Sender" htmlFor={id('sender')} error={e.sender} className="sm:col-span-2"><Input id={id('sender')} value={c.sender} onChange={(v) => setC({ ...c, sender: v.target.value })} /></Field>}
          <Field label="Retries" htmlFor={id('retries')} error={e.retries}><Input id={id('retries')} type="number" min={0} max={10} value={number(c.retries)} onChange={(v) => setC({ ...c, retries: v.target.valueAsNumber })} /></Field>
          <Field label="Minutes between retries" htmlFor={id('wait')} error={e.retryMinutes}><Input id={id('wait')} type="number" min={1} max={1440} value={number(c.retryMinutes)} onChange={(v) => setC({ ...c, retryMinutes: v.target.valueAsNumber })} /></Field>
        </FormGrid>
        <div className="flex justify-end"><Button size="sm" endpoint="admin.updateChannel" loading={save.isPending} disabled={Object.values(e).some(Boolean) || JSON.stringify(c) === JSON.stringify(saved)}
          onClick={() => save.mutate({ params: { channel: c.channel }, body: { enabled: c.enabled, sender: c.sender.trim(), retries: c.retries, retryMinutes: c.retryMinutes, respectQuietHours: c.respectQuietHours } })}>Save {label} settings</Button></div>
      </CardContent>
    </Card>
  );
}
