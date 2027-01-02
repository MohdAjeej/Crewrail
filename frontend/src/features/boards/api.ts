import { useMemo } from 'react';
import { useEmployeeLookup } from '@/features/employees/names';
import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { Board, BoardHistoryEntry, BoardMember } from '@/types/domain';

/** Anything the backend leaves out stays UNKNOWN / null; it is never assumed to be available, rested or valid. */
export function normalizeBoard(raw: Partial<Board> & Record<string, unknown>): Board {
  const entries: unknown[] = Array.isArray(raw.members) ? raw.members : [];
  const members = entries.map((entry): Partial<BoardMember> & { id?: string } => {
    if (typeof entry === 'string') return { employeeId: entry };
    return entry && typeof entry === 'object' ? entry : {};
  });
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    terminalId: String(raw.terminalId ?? ''),
    terminalName: raw.terminalName,
    ordering: raw.ordering ?? 'UNKNOWN',
    type: raw.type ?? 'UNKNOWN',
    craft: raw.craft,
    status: raw.status ?? 'UNKNOWN',
    updatedAt: raw.updatedAt,
    members: members.map((m, i) => ({
      employeeId: String(m.employeeId ?? m.id ?? ''),
      name: m.name ?? String(m.employeeId ?? m.id ?? ''),
      number: m.number ?? '',
      position: m.position ?? i + 1,
      craft: m.craft ?? '',
      terminalName: m.terminalName,
      availability: m.availability ?? 'UNKNOWN',
      restStatus: m.restStatus ?? 'UNKNOWN',
      qualificationStatus: m.qualificationStatus ?? 'UNKNOWN',
      mileage: m.mileage ?? null,
      overtimeHours: m.overtimeHours ?? null,
      availableAt: m.availableAt ?? null,
      lastAssignment: m.lastAssignment,
    })),
  };
}

/** The list takes no filter, so the terminal is applied here. */
export function useBoards(terminalId?: string) {
  const q = useApiList<Board>(['boards', 'list'], 'boards.list', { map: normalizeBoard });
  const data = useMemo(() => q.data?.filter((b) => !terminalId || b.terminalId === terminalId), [q.data, terminalId]);
  return { ...q, data } as typeof q;
}
const useBoardRecord = (id?: string, refetchInterval?: number | false) => useApiItem<Board>(['boards', id], 'boards.get', { params: { id: id ?? '' }, map: normalizeBoard, enabled: !!id, refetchInterval });
/** The deployed board lists its members as IDs only; name, number and classification come from the employee list. */
export function useBoard(id?: string, refetchInterval?: number | false) {
  const q = useBoardRecord(id, refetchInterval);
  const bare = !!q.data?.members.some((m) => m.name === m.employeeId);
  const names = useEmployeeLookup(bare);
  const data = useMemo(() => q.data && { ...q.data, members: q.data.members.map((m) => {
    const e = m.name === m.employeeId ? names.get(m.employeeId) : undefined;
    return e ? { ...m, name: e.name || m.name, number: m.number || e.number, craft: m.craft || e.craft } : m;
  }) }, [q.data, names]);
  return { ...q, data } as typeof q;
}
export const useBoardHistory = (id: string) => useApiList<BoardHistoryEntry>(['boards', id, 'history'], 'boards.history', { params: { id } });
export const useBoardSnapshot = (id: string, at: string) => useApiItem<Board>(['boards', id, 'snapshot', at], 'boards.snapshot', { params: { id }, query: { at }, map: normalizeBoard, enabled: !!at });
export const useCreateBoard = () => useApiMutation<Board>('boards.create', { invalidate: [['boards'], ['dashboard']], remember: 'board', success: (b) => `Board ${b.name ?? ''} created` });
export const useUpdateBoard = () => useApiMutation<Board>('boards.update', { invalidate: [['boards']], success: 'Board configuration saved' });
export const useAddBoardMember = () => useApiMutation('boards.addMember', { invalidate: [['boards'], ['dashboard']], success: 'Employee added to board' });
export const useRemoveBoardMember = () => useApiMutation('boards.removeMember', { invalidate: [['boards']], success: 'Employee removed from board' });
