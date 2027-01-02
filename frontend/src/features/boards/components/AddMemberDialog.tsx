import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/misc';
import { SearchInput, StatusBadge } from '@/components/common';
import { useEmployees } from '@/features/employees/api';
import { cn } from '@/lib/utils';
import type { Board } from '@/types/domain';
import { useAddBoardMember } from '../api';
import { ORDERING_LABEL } from './BoardForm';

export function AddMemberDialog({ board, open, onOpenChange }: { board: Board; open: boolean; onOpenChange: (o: boolean) => void }) {
  const employees = useEmployees();
  const add = useAddBoardMember();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const onBoard = useMemo(() => new Set(board.members.map((m) => m.employeeId)), [board.members]);
  const list = useMemo(() => {
    const s = search.toLowerCase();
    return (employees.data ?? [])
      .filter((e) => !onBoard.has(e.id) && (e.status === 'ACTIVE' || e.status === 'UNKNOWN') && (!board.craft || e.craft === board.craft) && (!s || e.name.toLowerCase().includes(s) || e.number.toLowerCase().includes(s)))
      .slice(0, 50);
  }, [employees.data, onBoard, search, board.craft]);

  return (
    <Dialog open={open} onOpenChange={(o) => { setSelected(null); onOpenChange(o); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add employee to {board.name}</DialogTitle>
          <DialogDescription>The employee is placed according to the board’s ordering ({ORDERING_LABEL[board.ordering]}). The backend determines the final position.</DialogDescription>
        </DialogHeader>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or employee ID…" autoFocus delay={150} />
        <ul className="max-h-72 space-y-1 overflow-y-auto" role="listbox" aria-label="Employees">
          {list.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                role="option"
                aria-selected={selected === e.id}
                onClick={() => setSelected(e.id)}
                className={cn('flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left hover:bg-muted', selected === e.id && 'border-primary bg-primary/5')}
              >
                <Avatar name={e.name} className="h-8 w-8 text-xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.name}</p>
                  <p className="text-xs text-muted-foreground">{e.number} · {e.craft} · rank {e.seniorityRank ?? '—'}</p>
                </div>
                <StatusBadge status={e.availability} />
              </button>
            </li>
          ))}
          {!list.length && <li className="p-4 text-center text-sm text-muted-foreground">{employees.isLoading ? 'Loading…' : employees.isError ? 'Employees could not be loaded.' : 'No eligible employees match.'}</li>}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!selected} loading={add.isPending} onClick={async () => { await add.mutateAsync({ params: { id: board.id, employeeId: selected! } }); setSelected(null); onOpenChange(false); }}>Add to board</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
