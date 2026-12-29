import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { queryClient } from '@/lib/api/query';
import { revalidateSession, wireAuthBridge } from '@/lib/auth/session';
import { applyTheme, useUiStore } from '@/stores/ui';
import { RouteErrorBoundary } from './ErrorBoundary';
import { createRouter } from './routes';

wireAuthBridge();

export function App() {
  const theme = useUiStore((s) => s.theme);
  const [router] = useState(createRouter);
  useEffect(() => { void revalidateSession(); }, []);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    const h = () => applyTheme('system');
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, [theme]);
  return (
    <RouteErrorBoundary fullPage>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={250}>
          <RouterProvider router={router} />
          <Toaster position="top-right" richColors closeButton theme={theme === 'system' ? 'system' : theme} />
        </TooltipProvider>
      </QueryClientProvider>
    </RouteErrorBoundary>
  );
}
