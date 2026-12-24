import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import { isMocked } from '@/lib/api/client';
import { env } from '@/lib/env';
import { buildHandlers, startMockTicker } from './handlers';

/** Starts Mock Service Worker for endpoints that are mocked in the current API mode. */
/**
 * Dev/test-only failure injection: set localStorage['crewrail.mockFail'] to a path regex
 * (e.g. "^/v1/admin/users") and matching mocked requests return HTTP 500. Used by E2E tests
 * to verify error states. Never shipped: the mocks bundle is excluded from production.
 */
const failureInjector = http.all('*', ({ request }) => {
  const pattern = localStorage.getItem('crewrail.mockFail');
  if (pattern && new RegExp(pattern).test(new URL(request.url).pathname)) {
    return HttpResponse.json({ message: 'Simulated server failure (mock)' }, { status: 500 });
  }
  return undefined;
});

export async function startMocks() {
  const worker = setupWorker(failureInjector, ...buildHandlers(isMocked));
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: '/mockServiceWorker.js' },
  });
  if (env.apiMode === 'mock' || isMocked('calls.start')) startMockTicker();
  console.info(`[CrewRail] Mock Service Worker active — API mode "${env.apiMode}". Synthetic data only.`);
}
