import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Personal in-app alert settings, kept in this browser. They only decide when CrewRail draws
 * attention to figures the backend returned; they never change a duty or rest limit.
 */
export interface AlertSettings {
  duty: boolean;
  vacancies: boolean;
  leave: boolean;
  shifts: boolean;
  popups: boolean;
  /** Alert when this share of a duty limit is used. */
  limitPercent: number;
  /** Alert when this many minutes or fewer remain before a duty limit. */
  limitMinutes: number;
  vacancyHours: number;
  shiftHours: number;
}
export const DEFAULT_ALERTS: AlertSettings = { duty: true, vacancies: true, leave: true, shifts: true, popups: true, limitPercent: 85, limitMinutes: 120, vacancyHours: 6, shiftHours: 12 };

interface UserAlerts { settings: AlertSettings; read: string[] }
interface AlertState {
  users: Record<string, UserAlerts>;
  save: (userId: string, settings: AlertSettings) => void;
  markRead: (userId: string, ids: string[]) => void;
}
const EMPTY: UserAlerts = { settings: DEFAULT_ALERTS, read: [] };
const MAX_READ = 500;

export const useAlertStore = create<AlertState>()(
  persist(
    (set) => ({
      users: {},
      save: (userId, settings) => set((s) => ({ users: { ...s.users, [userId]: { ...(s.users[userId] ?? EMPTY), settings } } })),
      markRead: (userId, ids) => set((s) => {
        const u = s.users[userId] ?? EMPTY;
        return { users: { ...s.users, [userId]: { ...u, read: [...new Set([...u.read, ...ids])].slice(-MAX_READ) } } };
      }),
    }),
    { name: 'crewrail-alerts' },
  ),
);
export const alertsOf = (s: AlertState, userId?: string) => (userId && s.users[userId]) || EMPTY;
