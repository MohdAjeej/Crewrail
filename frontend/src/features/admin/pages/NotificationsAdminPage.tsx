import { ContractPanel, liveContract } from '@/features/common/ContractPanel';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Bell, Eye, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable, EmptyState, ErrorState, Field, FilterSelect, KpiCard, MockBadge, PageHeader, StatusBadge, TableSkeleton } from '@/components/common';
import { usePermission } from '@/lib/auth/store';
import { CHANNEL_LABEL } from '@/lib/constants';
import { fmtDateTime, fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { NotificationLog, NotificationTemplate } from '@/types/domain';
import { Register } from '@/features/register/Register';
import { ChannelSettings } from '../components/ChannelSettings';
import { ESCALATION_RULES, NOTICES } from '../notificationConfigs';
import { useNotificationLog, usePreviewTemplate, useRetryNotification, useSaveTemplate, useTemplates } from '../api';

export function NotificationsAdminPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Notifications" description="Templates, channels, escalation, employee notices and delivery history." icon={<Bell />} sources={['admin.templates', 'admin.notificationLog']} />
      <Tabs defaultValue="templates">
        <div className="overflow-x-auto overflow-y-hidden"><TabsList variant="line"><TabsTrigger value="templates">Templates</TabsTrigger><TabsTrigger value="channels">Channels</TabsTrigger><TabsTrigger value="escalation">Escalation</TabsTrigger><TabsTrigger value="notices">Notices</TabsTrigger><TabsTrigger value="log">Delivery log</TabsTrigger></TabsList></div>
        <TabsContent value="templates">{liveContract ? <ContractPanel name="notificationTemplates" /> : <Templates />}</TabsContent>
        <TabsContent value="channels"><ChannelSettings /></TabsContent>
        <TabsContent value="escalation"><Register config={ESCALATION_RULES} /></TabsContent>
        <TabsContent value="notices"><Register config={NOTICES} /></TabsContent>
        <TabsContent value="log">{liveContract ? <ContractPanel name="messages" /> : <DeliveryLog />}</TabsContent>
      </Tabs>
    </div>
  );
}

const SMS_LIMIT = 160;

function Templates() {
  const q = useTemplates();
  const save = useSaveTemplate();
  const preview = usePreviewTemplate();
  const canEdit = usePermission('admin:notifications');
  const [selId, setSelId] = useState<string | null>(null);
  const [draft, setDraft] = useState<NotificationTemplate | null>(null);
  const [sample, setSample] = useState<Record<string, string>>({});
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const sel = q.data?.find((t) => t.id === selId) ?? q.data?.[0];
  useEffect(() => { if (sel) { setDraft({ ...sel }); setSample(Object.fromEntries(sel.fields.map((f) => [f, '']))); preview.reset(); } }, [sel?.id, sel?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  if (q.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.length || !draft || !sel) return <EmptyState title="No templates" />;
  const unknown = [...draft.body.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]).filter((f) => !draft.fields.includes(f));
  const dirty = JSON.stringify(draft) !== JSON.stringify(sel);
  const insert = (f: string) => {
    const el = bodyRef.current; const token = `{{${f}}}`;
    if (!el) return setDraft({ ...draft, body: draft.body + token });
    const s = el.selectionStart, e = el.selectionEnd;
    setDraft({ ...draft, body: draft.body.slice(0, s) + token + draft.body.slice(e) });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
      <Card><CardContent className="space-y-1 p-2">
        {q.data.map((t) => (
          <button key={t.id} type="button" onClick={() => setSelId(t.id)} className={cn('w-full rounded-lg p-2.5 text-left text-sm hover:bg-muted/60', sel.id === t.id && 'bg-primary/10 ring-1 ring-primary')}>
            <div className="flex items-center justify-between gap-2"><span className="truncate font-medium">{t.name}</span><Badge tone="outline" className="shrink-0 text-[10px]">{CHANNEL_LABEL[t.channel]}</Badge></div>
            <p className="truncate text-xs text-muted-foreground">{t.event}{!t.active && ' · inactive'}</p>
          </button>
        ))}
      </CardContent></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">{sel.name}</CardTitle><CardDescription>Event <code>{sel.event}</code> · updated {fmtRelative(sel.updatedAt)}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <fieldset disabled={!canEdit} className="space-y-3">
              {(draft.channel === 'EMAIL' || draft.subject !== undefined) && <Field label="Subject" htmlFor="t-subj"><Input id="t-subj" value={draft.subject ?? ''} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></Field>}
              <Field label="Message body" htmlFor="t-body" error={unknown.length ? `Unknown fields: ${unknown.join(', ')}` : !draft.body.trim() ? 'Body is required' : undefined}
                hint={draft.channel === 'SMS' ? `${draft.body.length} characters${draft.body.length > SMS_LIMIT ? ` — will send as ${Math.ceil(draft.body.length / 153)} SMS segments` : ''}` : undefined}>
                <Textarea id="t-body" ref={bodyRef} rows={7} className="font-mono text-xs" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
              </Field>
              <div><p className="mb-1.5 text-xs font-medium text-muted-foreground">Insert field</p><div className="flex flex-wrap gap-1">{draft.fields.map((f) => <Button key={f} type="button" size="sm" variant="outline" className="h-6 px-2 font-mono text-[11px]" onClick={() => insert(f)}>{`{{${f}}}`}</Button>)}</div></div>
              <label className="flex items-center justify-between text-sm"><span>Active</span><Switch checked={draft.active} onCheckedChange={(c) => setDraft({ ...draft, active: c })} /></label>
            </fieldset>
            {canEdit && <div className="flex justify-end gap-2"><Button variant="ghost" disabled={!dirty} onClick={() => setDraft({ ...sel })}>Reset</Button><Button endpoint="admin.updateTemplate" disabled={!dirty || unknown.length > 0 || !draft.body.trim()} loading={save.isPending} onClick={() => save.mutate({ params: { id: sel.id }, body: { subject: draft.subject, body: draft.body, active: draft.active } })}>Save template</Button></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3"><CardTitle className="text-base">Preview</CardTitle><MockBadge sources={['admin.previewTemplate']} /></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">{draft.fields.map((f) => <Field key={f} label={f} htmlFor={`s-${f}`}><Input id={`s-${f}`} className="h-8" value={sample[f] ?? ''} onChange={(e) => setSample({ ...sample, [f]: e.target.value })} /></Field>)}</div>
            <Button endpoint="admin.previewTemplate" variant="outline" size="sm" loading={preview.isPending} onClick={() => preview.mutate({ params: { id: sel.id }, body: { sample, body: draft.body, subject: draft.subject } })}><Eye /> Render preview</Button>
            {preview.data && (
              <div className={cn('rounded-xl border p-3 text-sm', draft.channel === 'SMS' && 'max-w-[280px] rounded-2xl bg-primary/10')}>
                {preview.data.subject && <p className="mb-1 font-semibold">{preview.data.subject}</p>}
                <p className="whitespace-pre-line">{preview.data.body}</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Rendering is performed by the notification service; missing sample values show as [field].</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DeliveryLog() {
  const q = useNotificationLog();
  const retry = useRetryNotification();
  const canRetry = usePermission('admin:notifications');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const rows = (q.data ?? []).filter((n) => (!status || n.status === status) && (!channel || n.channel === channel));
  const columns = useMemo<ColumnDef<NotificationLog, unknown>[]>(() => [
    { accessorKey: 'at', header: 'Time', cell: ({ getValue }) => fmtDateTime(getValue() as string) },
    { accessorKey: 'channel', header: 'Channel', cell: ({ getValue }) => CHANNEL_LABEL[getValue() as string] },
    { accessorKey: 'recipient', header: 'Recipient' },
    { accessorKey: 'template', header: 'Template' },
    { accessorKey: 'attempts', header: 'Attempts', meta: { className: 'tabular' } },
    { accessorKey: 'status', header: 'Status', cell: ({ row: { original: n } }) => <div><StatusBadge status={n.status} />{n.error && <p className="mt-0.5 text-xs text-destructive">{n.error}</p>}</div> },
    { id: 'retry', header: () => <span className="sr-only">Retry</span>, enableSorting: false, cell: ({ row: { original: n } }) => n.status === 'FAILED' && canRetry ? <Button endpoint="admin.retryNotification" size="sm" variant="outline" className="h-7" disabled={retry.isPending} onClick={() => retry.mutate({ params: { id: n.id } })}><RotateCcw /> Retry</Button> : null },
  ], [canRetry, retry]);
  const all = q.data ?? [];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(['DELIVERED', 'SENT', 'QUEUED', 'FAILED'] as const).map((s) => <KpiCard key={s} label={s.toLowerCase()} value={all.filter((n) => n.status === s).length} tone={s === 'FAILED' ? 'danger' : s === 'DELIVERED' ? 'success' : 'default'} loading={q.isLoading} error={q.isError} />)}
      </div>
      <DataTable columns={columns} data={rows} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(n) => n.id} searchable exportName="notification-log" initialSort={[{ id: 'at', desc: true }]} caption="Notification delivery log"
        toolbar={<><FilterSelect label="Status" value={status} onChange={setStatus} options={['QUEUED', 'SENT', 'DELIVERED', 'FAILED'].map((s) => ({ value: s, label: s.toLowerCase() }))} /><FilterSelect label="Channel" value={channel} onChange={setChannel} options={Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }))} /></>} />
    </div>
  );
}
