import { useEffect, useState } from 'react';
import { FlaskConical, LockOpen, WifiOff, RefreshCw, Wifi, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from 'sonner';
import { env } from '@/lib/env';
import { useOnline } from '@/hooks';
import { useLiveStore } from '@/lib/realtime';
import { Tooltip } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { getConnectionStatus } from './connectionStatus';

export function MockEnvironmentBanner() {
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('crewrail-mock-banner') === 'hidden');
  if (env.apiMode === 'live' || hidden) return null;
  return (
    <div role="status" className="no-print flex items-center justify-center gap-2 border-b border-amber-300/60 bg-amber-50 px-3 py-1 text-center text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span><b>MOCK ENVIRONMENT</b> — all displayed data is synthetic development data. No calls or messages are sent to railway employees.</span>
      <button type="button" onClick={() => { sessionStorage.setItem('crewrail-mock-banner', 'hidden'); setHidden(true); }} className="ml-1 rounded p-0.5 hover:bg-amber-200/50" aria-label="Hide banner for this session">
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

/** Cannot be dismissed: anything typed here crosses the network unencrypted. */
export function InsecureConnectionBanner() {
  if (env.apiMode === 'mock' || !env.insecureApiHop) return null;
  return (
    <div role="status" className="no-print flex items-center justify-center gap-2 border-b border-amber-300/60 bg-amber-50 px-3 py-1 text-center text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
      <LockOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span><b>UNENCRYPTED CONNECTION</b> — this development backend uses plain HTTP. Enter synthetic data only, never real employee information.</span>
    </div>
  );
}

export function OfflineBanner() {
  const online = useOnline();
  const [wasOffline, setWasOffline] = useState(false);
  useEffect(() => {
    if (!online) setWasOffline(true);
    else if (wasOffline) {
      toast.success('Connection restored', { description: 'Live data is refreshing. Operational actions are re-enabled.' });
      setWasOffline(false);
    }
  }, [online, wasOffline]);
  if (online) return null;
  return (
    <div role="alert" className="no-print flex items-center justify-center gap-2 bg-destructive px-3 py-1.5 text-center text-xs font-medium text-white">
      <WifiOff className="h-3.5 w-3.5" aria-hidden />
      You are offline. Live calling, assignments and all operational changes are disabled. Data shown may be stale — see Offline & outage for snapshots.
    </div>
  );
}

export function ConnectionPill() {
  const online = useOnline();
  const { mode, connected, lastEventAt } = useLiveStore();
  const status = getConnectionStatus({ online, apiMode: env.apiMode, eventMode: mode, eventConnected: connected });
  const tone = status.tone === 'offline'
    ? 'border-destructive/40 text-destructive'
    : status.tone === 'live'
      ? 'border-success/40 text-success'
      : status.tone === 'mock'
        ? 'border-warning/40 text-warning'
        : 'text-muted-foreground';
  const dot = status.tone === 'offline'
    ? 'bg-destructive'
    : status.tone === 'live'
      ? 'animate-pulse-dot bg-success'
      : status.tone === 'mock'
        ? 'bg-warning'
        : 'bg-muted-foreground';
  return (
    <Tooltip content={<span>{status.detail}{mode === 'sse' && connected && lastEventAt ? ` · last event ${fmtRelative(lastEventAt)}` : ''}</span>}>
      <span role="status" tabIndex={0} className={cn('hidden h-7 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium sm:inline-flex', tone)}>
        {online ? <Wifi className="h-3 w-3" aria-hidden /> : <WifiOff className="h-3 w-3" aria-hidden />}
        <span className={cn('h-1.5 w-1.5 rounded-full', dot)} aria-hidden />
        <span className="hidden md:inline">{status.label}</span>
      </span>
    </Tooltip>
  );
}

/** Service-worker update notification. */
export function PwaUpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({ immediate: true });
  if (!needRefresh) return null;
  return (
    <div role="status" className="fixed bottom-20 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border bg-card p-3 shadow-elevated lg:bottom-4">
      <RefreshCw className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      <div className="text-sm">
        <p className="font-semibold">Update available</p>
        <p className="text-xs text-muted-foreground">A new version of CrewRail is ready.</p>
      </div>
      <div className="flex gap-1">
        <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>Later</Button>
        <Button size="sm" onClick={() => updateServiceWorker(true)}>Reload</Button>
      </div>
    </div>
  );
}
