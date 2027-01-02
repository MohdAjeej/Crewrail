import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { queryClient } from '@/lib/api/query';
import { env } from '@/lib/env';

export interface LiveEvent {
  topic: string;
  data: unknown;
  at: string;
}

interface LiveState {
  mode: 'sse' | 'mock' | 'polling';
  connected: boolean;
  lastEventAt: string | null;
  set: (p: Partial<Omit<LiveState, 'set'>>) => void;
}
export const useLiveStore = create<LiveState>((set) => ({ mode: 'polling', connected: false, lastEventAt: null, set: (p) => set(p) }));

/** Topic prefix → TanStack Query keys to invalidate. */
const INVALIDATE: Record<string, string[][]> = {
  'call.': [['calls'], ['vacancies'], ['me', 'calls'], ['dashboard']],
  'vacancy.': [['vacancies'], ['dashboard']],
  'board.': [['boards']],
  'compliance.': [['duty-rest']],
  'approval.': [['approvals']],
  'notification.': [['notifications']],
  'operational.': [['register', 'ops.events'], ['trains'], ['jobs'], ['schedule'], ['vacancies']],
};

const listeners = new Set<(e: LiveEvent) => void>();

function dispatch(e: LiveEvent) {
  useLiveStore.getState().set({ lastEventAt: e.at });
  for (const [prefix, keys] of Object.entries(INVALIDATE)) if (e.topic.startsWith(prefix)) keys.forEach((k) => queryClient.invalidateQueries({ queryKey: k }));
  listeners.forEach((l) => l(e));
}

/**
 * Connects to the backend SSE stream when VITE_EVENTS_URL is configured, otherwise
 * listens to the development mock emitter. Without either, screens poll.
 * Call once from the authenticated shell.
 */
export function startLiveEvents(mockActive: boolean) {
  const store = useLiveStore.getState();
  const cleanups: (() => void)[] = [];
  if (env.eventsUrl) {
    const es = new EventSource(env.eventsUrl, { withCredentials: true });
    es.onopen = () => store.set({ mode: 'sse', connected: true });
    es.onerror = () => store.set({ connected: false });
    es.onmessage = (m) => {
      try {
        const parsed = JSON.parse(m.data) as LiveEvent;
        dispatch({ ...parsed, at: parsed.at ?? new Date().toISOString() });
      } catch {
        /* ignore malformed */
      }
    };
    cleanups.push(() => es.close());
  } else if (mockActive) {
    const h = (e: Event) => dispatch((e as CustomEvent<LiveEvent>).detail);
    window.addEventListener('crewrail:event', h);
    // The local mock emitter can invalidate caches but is not a backend event stream.
    // Keep polling enabled, as in live mode.
    store.set({ mode: 'mock', connected: false });
    cleanups.push(() => window.removeEventListener('crewrail:event', h));
  } else {
    store.set({ mode: 'polling', connected: false });
  }
  return () => cleanups.forEach((c) => c());
}

export function useLiveEvent(prefix: string, fn: (e: LiveEvent) => void) {
  useEffect(() => {
    const l = (e: LiveEvent) => e.topic.startsWith(prefix) && fn(e);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, [prefix, fn]);
}

/** Polling interval used when no push channel is connected. */
export function useLiveInterval(ms = 10_000) {
  const connected = useLiveStore((s) => s.connected);
  return connected ? false : ms;
}

export function useLastEvent() {
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  return useLiveStore((s) => s.lastEventAt);
}
