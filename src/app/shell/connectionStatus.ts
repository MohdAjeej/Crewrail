import type { ApiMode } from '@/lib/env';

export type EventMode = 'sse' | 'mock' | 'polling';
export type ConnectionTone = 'offline' | 'live' | 'mock' | 'neutral';

export interface ConnectionStatus {
  label: string;
  detail: string;
  tone: ConnectionTone;
}

export function getConnectionStatus(input: {
  online: boolean;
  apiMode: ApiMode;
  eventMode: EventMode;
  eventConnected: boolean;
}): ConnectionStatus {
  if (!input.online) {
    return { label: 'Offline', detail: 'This device is offline. Operational changes are disabled.', tone: 'offline' };
  }

  if (input.eventMode === 'sse') {
    return input.eventConnected
      ? { label: 'Live events', detail: 'Connected to the backend event stream.', tone: 'live' }
      : { label: 'Events reconnecting', detail: 'The event stream is reconnecting. Screens continue polling for updates.', tone: 'neutral' };
  }

  if (input.apiMode === 'mock') {
    return { label: 'Mock mode', detail: 'Displayed API data comes from synthetic development fixtures.', tone: 'mock' };
  }

  if (input.apiMode === 'hybrid') {
    return {
      label: 'Hybrid · polling',
      detail: 'Collection endpoints request backend data; proposed endpoints use development fixtures. This status does not confirm backend availability. Screens refresh periodically.',
      tone: 'neutral',
    };
  }

  return {
    label: 'API polling',
    detail: 'Requests use the backend. No live event stream is configured, so screens refresh periodically.',
    tone: 'neutral',
  };
}
