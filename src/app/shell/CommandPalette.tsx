import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import { Search, CornerDownLeft, Loader2 } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useGlobalSearch } from '@/features/common/api';
import { useDebounce, useHotkeys } from '@/hooks';
import { useNavGroups } from './Sidebar';
import { Kbd } from '@/components/ui/misc';
import { usePermission } from '@/lib/auth/store';

export function useCommandPalette() {
  const [open, setOpen] = useState(false);
  useHotkeys({ 'mod+k': () => setOpen((o) => !o), '/': () => setOpen(true) });
  return { open, setOpen };
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState('');
  const dq = useDebounce(q, 250);
  const canSearch = usePermission(['employees:read', 'vacancies:read', 'masterdata:read']);
  const search = useGlobalSearch(canSearch ? dq : '');
  const groups = useNavGroups();
  const nav = useNavigate();
  useEffect(() => {
    if (!open) setQ('');
  }, [open]);
  const go = (href: string) => {
    onOpenChange(false);
    nav(href);
  };
  const grouped = (search.data ?? []).reduce<Record<string, typeof search.data>>((acc, r) => ({ ...acc, [r.type]: [...(acc[r.type] ?? []), r] }), {});
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border bg-popover shadow-elevated data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <DialogPrimitive.Title className="sr-only">Search CrewRail</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Search employees, trains, vacancies, boards and pages</DialogPrimitive.Description>
          <Command shouldFilter={false} label="Global search" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground">
            <div className="flex items-center gap-2 border-b px-3">
              <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
              <Command.Input value={q} onValueChange={setQ} placeholder="Search employees, trains, vacancies, boards, pages…" className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
              {search.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              <Kbd>Esc</Kbd>
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto p-1.5">
              <Command.Empty className="px-3 py-8 text-center text-sm text-muted-foreground">{dq.length < 2 ? 'Type at least 2 characters to search records.' : search.isError ? 'Search is unavailable right now.' : 'No results.'}</Command.Empty>
              {Object.entries(grouped).map(([type, items]) => (
                <Command.Group key={type} heading={type}>
                  {items!.map((r) => (
                    <Command.Item key={`${type}-${r.id}`} value={`${type}-${r.id}`} onSelect={() => go(r.href)} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-muted">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{r.label}</p>
                        {r.sublabel && <p className="truncate text-xs text-muted-foreground">{r.sublabel}</p>}
                      </div>
                      <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground opacity-0 [[aria-selected=true]_&]:opacity-100" aria-hidden />
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
              <Command.Group heading="Go to">
                {groups
                  .flatMap((g) => g.items)
                  .filter((i) => !q || i.label.toLowerCase().includes(q.toLowerCase()))
                  .slice(0, q ? 8 : 6)
                  .map((i) => (
                    <Command.Item key={i.to} value={`nav-${i.to}`} onSelect={() => go(i.to)} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-muted">
                      <i.icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                      {i.label}
                    </Command.Item>
                  ))}
              </Command.Group>
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
