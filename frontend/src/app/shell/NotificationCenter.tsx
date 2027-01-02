import { endpointAvailable } from '@/lib/api/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Bell, CheckCheck, PhoneCall, ClipboardList, HeartPulse, CheckSquare, Info, Megaphone, Settings2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NOTIFICATION_FEED_AVAILABLE, useMarkNotificationsRead, useNotifications } from '@/features/common/api';
import { useAlertSettings } from '@/features/common/localNotifications';
import { AlertSettingsDialog } from '@/features/common/components/AlertSettingsDialog';
import { EmptyState, ErrorState, MockBadge } from '@/components/common';
import { fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AppNotification } from '@/types/domain';

const ICON = { CALL: PhoneCall, VACANCY: ClipboardList, COMPLIANCE: HeartPulse, APPROVAL: CheckSquare, SYSTEM: Info, NOTICE: Megaphone };
const TONE = { INFO: 'text-primary bg-primary/10', WARNING: 'text-warning bg-warning/15', CRITICAL: 'text-destructive bg-destructive/10' };

function Item({ n, onOpen }: { n: AppNotification; onOpen: (n: AppNotification) => void }) {
  const Icon = ICON[n.kind] ?? Info;
  return (
    <button type="button" onClick={() => onOpen(n)} className={cn('flex w-full gap-3 rounded-md px-2 py-2.5 text-left hover:bg-muted', !n.read && 'bg-primary/[0.03]')}>
      <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', TONE[n.severity])}>
        <Icon className="h-3.5 w-3.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{n.title}</span>
          {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
        </span>
        <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
        <span className="text-[11px] text-muted-foreground">{fmtRelative(n.at)}</span>
      </span>
    </button>
  );
}

export function NotificationCenter() {
  const q = useNotifications();
  const mark = useMarkNotificationsRead();
  const nav = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { settings } = useAlertSettings();
  const list = useMemo(() => q.data ?? [], [q.data]);
  const unread = list.filter((n) => !n.read);
  const open = (n: AppNotification) => {
    if (!n.read && (!NOTIFICATION_FEED_AVAILABLE || endpointAvailable('notifications.markRead'))) mark.mutate([n.id]);
    if (n.href) nav(n.href);
  };
  // Pop up critical alerts that appear while the user is working, not those already there at sign-in.
  const announced = useRef<Set<string> | null>(null);
  const loading = 'settled' in q ? !q.settled : q.isLoading;
  useEffect(() => {
    if (loading) return;
    const critical = list.filter((n) => n.severity === 'CRITICAL');
    const known = announced.current;
    announced.current = new Set([...(known ?? []), ...critical.map((n) => n.id)]);
    if (!known || !settings.popups) return;
    const fresh = critical.filter((n) => !n.read && !known.has(n.id));
    fresh.slice(0, 3).forEach((n) => toast.error(n.title, { id: n.id, position: 'bottom-right', description: n.body, action: n.href ? { label: 'Open', onClick: () => nav(n.href!) } : undefined }));
  }, [list, loading, settings.popups, nav]);
  return (
    <>
    <Popover onOpenChange={(o) => { if (o) announced.current?.forEach((id) => toast.dismiss(id)); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ''}`}>
          <Bell />
          {unread.length > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white">{unread.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">Notifications</p>
            <MockBadge sources={['notifications.list']} />
          </div>
          <div className="flex items-center">
            <Button variant="ghost" size="sm" disabled={!unread.length || (NOTIFICATION_FEED_AVAILABLE && !endpointAvailable('notifications.markRead'))} onClick={() => mark.mutate(unread.map((n) => n.id))}>
              <CheckCheck /> Mark all read
            </Button>
            {!NOTIFICATION_FEED_AVAILABLE && <Button variant="ghost" size="icon-sm" aria-label="Alert settings" onClick={() => setSettingsOpen(true)}><Settings2 /></Button>}
          </div>
        </div>
        {q.missing.length > 0 && !q.isError && <p role="status" className="border-b bg-warning/10 px-3 py-2 text-xs">Not checked: {q.missing.join(', ')}.</p>}
        <Tabs defaultValue="all" className="px-2 pb-2">
          <TabsList variant="pill" className="mt-2">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">Unread ({unread.length})</TabsTrigger>
            <TabsTrigger value="critical">Critical</TabsTrigger>
          </TabsList>
          {(['all', 'unread', 'critical'] as const).map((tab) => {
            const items = tab === 'all' ? list : tab === 'unread' ? unread : list.filter((n) => n.severity === 'CRITICAL');
            return (
              <TabsContent key={tab} value={tab} className="mt-2 max-h-[420px] overflow-y-auto">
                {q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : q.isLoading ? <EmptyState title="Checking…" compact /> : items.length === 0 ? <EmptyState title="You're all caught up" compact /> : items.map((n) => <Item key={n.id} n={n} onOpen={open} />)}
              </TabsContent>
            );
          })}
        </Tabs>
      </PopoverContent>
    </Popover>
    <AlertSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}
