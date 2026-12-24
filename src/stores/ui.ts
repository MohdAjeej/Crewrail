import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';

export interface SavedFilter {
  id: string;
  scope: string;
  name: string;
  value: Record<string, string>;
}

interface UiState {
  theme: Theme;
  sidebarCollapsed: boolean;
  terminalId: string; // '' = all terminals
  savedFilters: SavedFilter[];
  setTheme: (t: Theme) => void;
  toggleSidebar: () => void;
  setTerminal: (id: string) => void;
  saveFilter: (f: SavedFilter) => void;
  removeFilter: (id: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'system',
      sidebarCollapsed: false,
      terminalId: '',
      savedFilters: [],
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setTerminal: (terminalId) => set({ terminalId }),
      saveFilter: (f) => set((s) => ({ savedFilters: [...s.savedFilters.filter((x) => x.id !== f.id), f] })),
      removeFilter: (id) => set((s) => ({ savedFilters: s.savedFilters.filter((x) => x.id !== id) })),
    }),
    { name: 'crewrail-ui' },
  ),
);

export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}
