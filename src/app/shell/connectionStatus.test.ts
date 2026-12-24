import { describe, expect, it } from 'vitest';
import { getConnectionStatus } from './connectionStatus';

describe('getConnectionStatus', () => {
  it('does not label the hybrid mock event listener as a live backend connection', () => {
    expect(getConnectionStatus({ online: true, apiMode: 'hybrid', eventMode: 'mock', eventConnected: true })).toMatchObject({
      label: 'Hybrid · polling',
      tone: 'neutral',
    });
  });

  it('clearly labels fully mocked API data', () => {
    expect(getConnectionStatus({ online: true, apiMode: 'mock', eventMode: 'mock', eventConnected: false })).toMatchObject({
      label: 'Mock mode',
      tone: 'mock',
    });
  });

  it('uses a live label only for a connected SSE event stream', () => {
    expect(getConnectionStatus({ online: true, apiMode: 'live', eventMode: 'sse', eventConnected: true })).toMatchObject({
      label: 'Live events',
      tone: 'live',
    });
  });

  it('reports offline before the configured API mode', () => {
    expect(getConnectionStatus({ online: false, apiMode: 'hybrid', eventMode: 'polling', eventConnected: false })).toMatchObject({
      label: 'Offline',
      tone: 'offline',
    });
  });
});
