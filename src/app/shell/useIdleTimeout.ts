import { useEffect } from 'react';
import { useAuthStore } from '@/lib/auth/store';

const DEFAULT_TIMEOUT_MIN = 30;

/** Expires the session after inactivity (frontend courtesy; tokens still expire server-side). */
export function useIdleTimeout(minutes = DEFAULT_TIMEOUT_MIN) {
  useEffect(() => {
    let last = 0;
    const touch = () => {
      const now = Date.now();
      if (now - last > 15_000) {
        last = now;
        useAuthStore.getState().touch();
      }
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const timer = setInterval(() => {
      const s = useAuthStore.getState();
      if (s.status === 'authenticated' && Date.now() - s.lastActivity > minutes * 60_000) s.expire();
    }, 20_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch));
      clearInterval(timer);
    };
  }, [minutes]);
}
