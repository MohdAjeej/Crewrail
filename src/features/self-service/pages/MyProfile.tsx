import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Avatar, Checkbox, Skeleton } from '@/components/ui/misc';
import { DescriptionList, ErrorState, Field, StatusBadge } from '@/components/common';
import { useOnline } from '@/hooks';
import { signOut } from '@/lib/auth/session';
import { CHANNELS, CHANNEL_LABEL } from '@/lib/constants';
import { fmtDate } from '@/lib/format';
import type { ContactChannel, ContactPreferences } from '@/types/domain';
import { useMyProfile, useUpdateContact } from '../api';
import { MyHeader } from '../components/MobileBits';

export function MyProfile() {
  const q = useMyProfile();
  const save = useUpdateContact();
  const online = useOnline();
  const [phone, setPhone] = useState('');
  const [prefs, setPrefs] = useState<ContactPreferences>({ primary: 'SMS', channels: ['SMS'], quietHours: null });
  useEffect(() => {
    if (q.data) { setPhone(q.data.phone ?? ''); setPrefs(q.data.contactPreferences ?? { primary: 'SMS', channels: ['SMS'], quietHours: null }); }
  }, [q.data]);
  if (q.isLoading) return <Skeleton className="mx-auto h-80 max-w-2xl" />;
  if (q.isError || !q.data) return <ErrorState error={q.error ?? new Error('Profile unavailable')} onRetry={() => q.refetch()} />;
  const e = q.data;
  const phoneErr = phone && !/^\+?[0-9 ()-]{10,20}$/.test(phone) ? 'Enter a valid phone number' : undefined;
  const chanErr = !prefs.channels.includes(prefs.primary) ? 'Primary channel must be enabled' : undefined;
  const dirty = phone !== (e.phone ?? '') || JSON.stringify(prefs) !== JSON.stringify(e.contactPreferences ?? prefs);
  const toggle = (c: ContactChannel, on: boolean) => setPrefs((p) => ({ ...p, channels: on ? [...new Set([...p.channels, c])] : p.channels.filter((x) => x !== c) }));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Profile & contact" sources={['me.profile']} />
      <Card>
        <CardContent className="flex items-center gap-4 p-5">
          <Avatar name={e.name} className="h-14 w-14 text-lg" />
          <div className="min-w-0"><p className="text-lg font-semibold">{e.name}</p><p className="text-sm text-muted-foreground">{e.designation ?? e.craft} · #{e.number}</p><StatusBadge status={e.status} /></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Employment</CardTitle><CardDescription>Changes are made by your crew office.</CardDescription></CardHeader>
        <CardContent><DescriptionList columns={2} items={[
          { label: 'Classification', value: e.craft }, { label: 'Home terminal', value: e.homeTerminalName ?? '—' },
          { label: 'Seniority date', value: fmtDate(e.seniorityDate) }, { label: 'Seniority rank', value: e.seniorityRank == null ? '—' : `#${e.seniorityRank}` },
          { label: 'Qualifications', value: e.qualifications.join(', ') || '—' }, { label: 'Email', value: e.email ?? '—' },
        ]} /></CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">How we contact you for calls</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="Mobile phone" htmlFor="mp-phone" error={phoneErr}><Input id="mp-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(ev) => setPhone(ev.target.value)} /></Field>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">Enabled channels</legend>
            <div className="grid grid-cols-2 gap-2">{CHANNELS.map((c) => (
              <label key={c} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm"><Checkbox checked={prefs.channels.includes(c)} onCheckedChange={(v) => toggle(c, v === true)} />{CHANNEL_LABEL[c]}</label>
            ))}</div>
          </fieldset>
          <Field label="Primary channel" htmlFor="mp-primary" error={chanErr}><NativeSelect id="mp-primary" value={prefs.primary} onChange={(ev) => setPrefs((p) => ({ ...p, primary: ev.target.value as ContactChannel }))}>{CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}</NativeSelect></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Quiet hours from" htmlFor="mp-q1"><Input id="mp-q1" type="time" value={prefs.quietHours?.start ?? ''} onChange={(ev) => setPrefs((p) => ({ ...p, quietHours: ev.target.value ? { start: ev.target.value, end: p.quietHours?.end ?? '' } : null }))} /></Field>
            <Field label="to" htmlFor="mp-q2"><Input id="mp-q2" type="time" value={prefs.quietHours?.end ?? ''} disabled={!prefs.quietHours} onChange={(ev) => setPrefs((p) => ({ ...p, quietHours: { start: p.quietHours?.start ?? '', end: ev.target.value } }))} /></Field>
          </div>
          <p className="text-xs text-muted-foreground">Quiet hours do not apply to emergency call-outs while you are on a board.</p>
          <Button endpoint="me.updateContact" size="lg" className="w-full" disabled={!online || !dirty || !!phoneErr || !!chanErr || !prefs.channels.length} loading={save.isPending} onClick={() => save.mutate({ body: { phone, contactPreferences: prefs } })}>Save contact preferences</Button>
        </CardContent>
      </Card>
      <Button variant="outline" className="w-full" onClick={() => void signOut()}><LogOut /> Sign out</Button>
    </div>
  );
}
