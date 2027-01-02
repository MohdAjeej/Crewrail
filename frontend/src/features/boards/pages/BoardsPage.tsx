import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpDown, ListOrdered, Plus, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Can, CardsSkeleton, EmptyState, ErrorState, FilterSelect, OpenById, PageHeader, SearchInput, StatusBadge } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { endpointAvailable } from '@/lib/api/client';
import { useUiStore } from '@/stores/ui';
import { BOARD_TYPES } from '@/lib/constants';
import { fmtRelative } from '@/lib/format';
import { useBoards } from '../api';
import { BoardForm, ORDERING_LABEL } from '../components/BoardForm';

export function BoardsPage() {
  const nav = useNavigate();
  const listed = endpointAvailable('boards.list');
  const terminalId = useUiStore((s) => s.terminalId);
  const [term, setTerm] = useState('');
  const activeTerminal = term || terminalId;
  const q = useBoards(activeTerminal || undefined);
  const terminals = useTerminals();
  const [type, setType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const boards = useMemo(() => (q.data ?? []).filter((b) => (type === 'ALL' || b.type === type) && (!search || b.name.toLowerCase().includes(search.toLowerCase()))), [q.data, type, search]);
  const countFor = (t: string) => (q.data ?? []).filter((b) => t === 'ALL' || b.type === t).length;

  const typeButton = (value: string, label: string) => (
    <button key={value} type="button" aria-pressed={type === value} onClick={() => setType(value)} className={cn('-mb-px inline-flex h-10 shrink-0 items-center border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground', type === value && 'border-primary text-foreground')}>{label} <Badge tone="neutral" className="ml-1.5">{countFor(value)}</Badge></button>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Crew boards"
        description="Regular, spare, pool, extra-list, relief and assigned-job boards. Order is maintained by the backend."
        icon={<ListOrdered />}
        sources={['boards.list']}
        actions={<Can permission="boards:write"><Button onClick={() => setCreateOpen(true)}><Plus /> Create board</Button></Can>}
      />
      {!listed && <OpenById kind="board" noun="board" to={(id) => `/boards/${encodeURIComponent(id)}`} />}
      {listed && <><div role="group" aria-label="Board type" className="flex max-w-full gap-1 overflow-x-auto border-b">
          {typeButton('ALL', 'All')}
          {BOARD_TYPES.map((t) => typeButton(t.value, t.label.replace(' board', '').replace('Regular crew', 'Regular')))}
      </div>
      <div className="flex flex-wrap gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search boards…" className="w-64" />
        <FilterSelect label="Terminal" value={term} onChange={setTerm} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
      </div></>}
      {q.isLoading ? <CardsSkeleton count={6} className="md:grid-cols-2 xl:grid-cols-3" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !boards.length ? (
        <EmptyState icon={<ListOrdered />} title="No boards match" description="Try another type or terminal." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {boards.map((b) => {
            const avail = b.members.filter((m) => m.availability === 'AVAILABLE').length;
            const flagged = b.members.filter((m) => !['RESTED', 'UNKNOWN'].includes(m.restStatus) || !['VALID', 'UNKNOWN'].includes(m.qualificationStatus)).length;
            const known = (k: 'availability' | 'restStatus') => !b.members.length || b.members.some((m) => m[k] !== 'UNKNOWN');
            return (
              <Link key={b.id} to={`/boards/${b.id}`} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="h-full transition-shadow group-hover:shadow-md">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold group-hover:text-primary">{b.name}</p>
                        <p className="text-xs text-muted-foreground">{b.terminalName ?? b.terminalId}{b.craft ? ` · ${b.craft}` : ''}</p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {b.type !== 'UNKNOWN' && <Badge tone="navy">{BOARD_TYPES.find((t) => t.value === b.type)?.label ?? b.type}</Badge>}
                      <Badge tone="outline"><ArrowUpDown className="mr-1 h-3 w-3" />{ORDERING_LABEL[b.ordering]}</Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 border-t pt-3 text-center">
                      <div><p className="text-lg font-semibold tabular">{b.members.length}</p><p className="text-[11px] text-muted-foreground">Members</p></div>
                      <div><p className="text-lg font-semibold text-success tabular">{known('availability') ? avail : '—'}</p><p className="text-[11px] text-muted-foreground">Available</p></div>
                      <div><p className={`text-lg font-semibold tabular ${flagged ? 'text-warning' : ''}`}>{known('restStatus') ? flagged : '—'}</p><p className="text-[11px] text-muted-foreground">Flagged</p></div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />Next up: {b.members[0]?.name ?? '—'}</span>
                      {b.updatedAt && <span>{fmtRelative(b.updatedAt)}</span>}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
      <BoardForm open={createOpen} onOpenChange={setCreateOpen} onCreated={(id) => { if (!listed && id) nav(`/boards/${encodeURIComponent(id)}`); }} />
    </div>
  );
}
