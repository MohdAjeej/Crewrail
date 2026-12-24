import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/globals.css';
import { env } from '@/lib/env';
import { App } from '@/app/App';

async function bootstrap() {
  // Development fixtures: the first condition is a build-time constant, so production
  // builds without VITE_ENABLE_MOCKS=true contain no mock code at all.
  if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCKS === 'true') && env.apiMode !== 'live') {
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
