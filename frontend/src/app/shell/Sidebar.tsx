import { NavLink } from 'react-router-dom';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useAuthStore, hasPermission } from '@/lib/auth/store';
import { useUiStore } from '@/stores/ui';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { employeeNav, staffNav, type NavGroup } from '../nav';
import { Brand } from './Brand';
import { useNavBadges } from './useNavBadges';

export function useNavGroups(): NavGroup[] {
  const user = useAuthStore((s) => s.user);
  if (!user) return [];
  const groups = user.activeRole === 'EMPLOYEE' ? employeeNav : staffNav(user.activeRole);
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => hasPermission(user, i.permission)) })).filter((g) => g.items.length > 0);
}

export function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const groups = useNavGroups();
  const badges = useNavBadges();
  return (
    <nav aria-label="Main navigation" className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <div key={g.label}>
          {!collapsed && <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">{g.label}</p>}
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const count = item.badgeKey ? badges[item.badgeKey] : 0;
              const link = (
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-white focus-visible:ring-2 focus-visible:ring-cyan focus-visible:ring-offset-0',
                      isActive && 'bg-sidebar-accent text-white before:absolute before:left-0 before:top-1.5 before:h-6 before:w-[3px] before:rounded-r before:bg-cyan',
                      collapsed && 'justify-center px-0',
                    )
                  }
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {count > 0 && (
                    <span className={cn('ml-auto rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-[18px] text-primary-foreground tabular', collapsed && 'absolute right-1 top-0.5 ml-0 px-1 text-[9px] leading-[14px]')} aria-label={`${count} pending`}>
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </NavLink>
              );
              return <li key={item.to}>{collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link}</li>;
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useUiStore();
  return (
    <aside className={cn('no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex', sidebarCollapsed ? 'w-[68px]' : 'w-64')}>
      <div className={cn('flex h-14 items-center border-b border-sidebar-border px-4', sidebarCollapsed && 'justify-center px-0')}>
        <Brand collapsed={sidebarCollapsed} light />
      </div>
      <NavList collapsed={sidebarCollapsed} />
      <div className="border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={toggleSidebar}
          className={cn('flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs text-sidebar-muted hover:bg-sidebar-accent hover:text-white', sidebarCollapsed && 'justify-center px-0')}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
        >
          {sidebarCollapsed ? <ChevronsRight className="h-4 w-4" /> : (<><ChevronsLeft className="h-4 w-4" /> Collapse</>)}
        </button>
        {!sidebarCollapsed && <p className="mt-2 px-2.5 text-[10px] text-sidebar-muted">Developed by O2i–IRUS Software Corporation</p>}
      </div>
    </aside>
  );
}
