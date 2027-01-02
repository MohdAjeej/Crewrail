import { Suspense, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/misc';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/store';
import { startLiveEvents } from '@/lib/realtime';
import { env } from '@/lib/env';
import { cn } from '@/lib/utils';
import { Sidebar, NavList } from './Sidebar';
import { Topbar, TerminalSelector } from './Topbar';
import { CommandPalette, useCommandPalette } from './CommandPalette';
import { InsecureConnectionBanner, MockEnvironmentBanner, OfflineBanner, PwaUpdatePrompt } from './Banners';
import { Brand } from './Brand';
import { employeeBottomNav } from '../nav';
import { RouteErrorBoundary } from '../ErrorBoundary';
import { useIdleTimeout } from './useIdleTimeout';

function PageFallback() {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

function BottomNav() {
  return (
    <nav aria-label="Primary" className="no-print safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur lg:hidden">
      <ul className="grid grid-cols-5">
        {employeeBottomNav.map((i) => (
          <li key={i.to}>
            <NavLink to={i.to} end={i.end} className={({ isActive }) => cn('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted-foreground')}>
              <i.icon className="h-5 w-5" aria-hidden />
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const palette = useCommandPalette();
  const role = useAuthStore((s) => s.user?.activeRole);
  const loc = useLocation();
  useIdleTimeout();
  useEffect(() => startLiveEvents(env.apiMode === 'mock'), []);
  useEffect(() => {
    setMobileOpen(false);
    document.getElementById('main')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  const isEmployee = role === 'EMPLOYEE';
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only z-50 rounded bg-primary px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Skip to content</a>
      <Sidebar />
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-14 items-center border-b border-sidebar-border px-4">
            <Brand light />
          </div>
          {!isEmployee && (
            <div className="border-b border-sidebar-border p-3 [&_select]:w-full [&_select]:border-sidebar-border [&_select]:bg-sidebar-accent [&_select]:text-white">
              <TerminalSelector />
            </div>
          )}
          <NavList onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <MockEnvironmentBanner />
        <InsecureConnectionBanner />
        <OfflineBanner />
        <Topbar onMenu={() => setMobileOpen(true)} onSearch={() => palette.setOpen(true)} />
        <main id="main" tabIndex={-1} className={cn('flex-1 px-3 py-4 outline-none sm:px-5 sm:py-5 xl:px-6', isEmployee && 'pb-24 lg:pb-6')}>
          <RouteErrorBoundary key={loc.pathname}>
            <Suspense fallback={<PageFallback />}>
              <Outlet />
            </Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
      {isEmployee && <BottomNav />}
      <CommandPalette open={palette.open} onOpenChange={palette.setOpen} />
      <PwaUpdatePrompt />
    </div>
  );
}
