import { useNavigate } from 'react-router-dom';
import { LogOut, Menu, Monitor, Moon, Search, Sun, UserCircle, Check, Building, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, Kbd } from '@/components/ui/misc';
import { NativeSelect } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/lib/auth/store';
import { ROLES } from '@/lib/auth/permissions';
import { signOut } from '@/lib/auth/session';
import { useUiStore, type Theme } from '@/stores/ui';
import { useTerminals } from '@/features/master-data/api';
import { Breadcrumbs } from './Breadcrumbs';
import { NotificationCenter } from './NotificationCenter';
import { ConnectionPill } from './Banners';
import type { RoleKey } from '@/types/domain';

export function TerminalSelector({ className }: { className?: string }) {
  const { terminalId, setTerminal } = useUiStore();
  const { data } = useTerminals();
  return (
    <div className={className}>
      <label className="sr-only" htmlFor="terminal-select">Terminal</label>
      <div className="relative">
        <Building className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
        <NativeSelect id="terminal-select" value={terminalId} onChange={(e) => setTerminal(e.target.value)} className="h-9 w-[170px] pl-8">
          <option value="">All terminals</option>
          {data?.map((t) => (
            <option key={t.id} value={t.id}>{t.name} ({t.code})</option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function ThemeSwitcher() {
  const { theme, setTheme } = useUiStore();
  const Icon = themes.find((t) => t.value === theme)?.icon ?? Monitor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Theme: ${theme}`}>
          <Icon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        {themes.map((t) => (
          <DropdownMenuItem key={t.value} onSelect={() => setTheme(t.value)}>
            <t.icon /> {t.label} {theme === t.value && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProfileMenu() {
  const user = useAuthStore((s) => s.user)!;
  const switchRole = useAuthStore((s) => s.switchRole);
  const nav = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex items-center gap-2 rounded-full p-0.5 pr-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:pr-2">
          <span className="sr-only">Account menu</span>
          <span aria-hidden><Avatar name={user.name} /></span>
          <span className="hidden text-left leading-tight xl:block">
            <span className="block text-sm font-medium">{user.name}</span>
            <span className="block text-[11px] text-muted-foreground">{ROLES[user.activeRole].label}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="px-2 py-2">
          <p className="text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Signed in via {user.provider === 'entra' ? 'Microsoft Entra ID' : 'development sign-in'}
          </p>
        </div>
        <DropdownMenuSeparator />
        {user.roles.length > 1 && (
          <>
            <DropdownMenuLabel className="flex items-center gap-1.5"><Repeat className="h-3 w-3" /> Switch workspace</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={user.activeRole} onValueChange={(r) => { switchRole(r as RoleKey); nav(ROLES[r as RoleKey].home); }}>
              {user.roles.map((r) => (
                <DropdownMenuRadioItem key={r} value={r}>{ROLES[r].label}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </>
        )}
        {user.activeRole === 'EMPLOYEE' && (
          <DropdownMenuItem onSelect={() => nav('/me/profile')}>
            <UserCircle /> My profile
          </DropdownMenuItem>
        )}
        <DropdownMenuItem destructive onSelect={() => nav('/logout')}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const role = useAuthStore((s) => s.user?.activeRole);
  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card/90 px-3 backdrop-blur supports-[backdrop-filter]:bg-card/75 sm:px-4">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <Menu />
      </Button>
      <Breadcrumbs />
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button type="button" onClick={onSearch} className="flex h-9 items-center gap-2 rounded-md border bg-background px-2.5 text-sm text-muted-foreground shadow-sm hover:bg-muted sm:w-56 md:w-64" aria-keyshortcuts="Control+K">
          <Search className="h-4 w-4" aria-hidden />
          <span className="sr-only flex-1 text-left sm:not-sr-only">Search…</span>
          <Kbd className="hidden sm:inline-flex">Ctrl K</Kbd>
        </button>
        {role !== 'EMPLOYEE' && <TerminalSelector className="hidden md:block" />}
        <ConnectionPill />
        <ThemeSwitcher />
        <NotificationCenter />
        <ProfileMenu />
      </div>
    </header>
  );
}

export { signOut };
