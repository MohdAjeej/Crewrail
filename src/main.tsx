import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/globals.css';
import { env } from '@/lib/env';
import { App } from '@/app/App';
import { hasEntraResponse } from '@/lib/auth/session';

async function bootstrap() {
  // MSAL renews tokens in a hidden iframe that returns to this app. Hand the response to the main
  // window and stop, or a second copy of CrewRail would start its own sign-in inside the iframe.
  if (window.parent !== window && hasEntraResponse()) {
    const { broadcastResponseToMainFrame } = await import('@azure/msal-browser/redirect-bridge');
    await broadcastResponseToMainFrame();
    return;
  }
  // Test fixtures: the first conditions are build-time constants, so production builds
  // contain no mock code at all. Mocks run only when VITE_API_MODE=mock (automated tests).
  if (import.meta.env.MODE !== 'production' && (import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCKS === 'true') && env.apiMode === 'mock') {
    const { startMocks } = await import('./mocks/browser');
    await startMocks();
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
