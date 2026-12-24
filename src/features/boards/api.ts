import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { Board, BoardHistoryEntry, BoardMember } from '@/types/domain';

export function normalizeBoard(raw: Partial<Board> & Record<string, unknown>): Board {
  const members = (Array.isArray(raw.members) ? raw.members : []) as (Partial<BoardMember> & { id?: string })[];
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    terminalId: String(raw.terminalId ?? ''),
    terminalName: raw.terminalName,
    ordering: raw.ordering ?? 'FIFO',
    type: raw.type ?? 'SPARE',
    craft: raw.craft,
    status: raw.status ?? 'ACTIVE',
    updatedAt: raw.updatedAt,
    members: members.map((m, i) => ({
      employeeId: String(m.employeeId ?? m.id ?? ''),
      name: m.name ?? String(m.employeeId ?? m.id ?? ''),
      number: m.number ?? '',
      position: m.position ?? i + 1,
      craft: m.craft ?? '',
      terminalName: m.terminalName,
      availability: m.availability ?? 'AVAILABLE',
      restStatus: m.restStatus ?? 'RESTED',
      qualificationStatus: m.qualificationStatus ?? 'VALID',
      mileage: m.mileage ?? 0,
      overtimeHours: m.overtimeHours ?? 0,
      availableAt: m.availableAt ?? null,
      lastAssignment: m.lastAssignment,
    })),
  };
}

export const useBoards = (terminalId?: string) => useApiList<Board>(['boards', 'list', terminalId ?? ''], 'boards.list', { query: { terminalId }, map: normalizeBoard });
export const useBoard = (id?: string, refetchInterval?: number | false) => useApiItem<Board>(['boards', id], 'boards.get', { params: { id: id ?? '' }, map: normalizeBoard, enabled: !!id, refetchInterval });
export const useBoardHistory = (id: string) => useApiList<BoardHistoryEntry>(['boards', id, 'history'], 'boards.history', { params: { id } });
export const useBoardSnapshot = (id: string, at: string) => useApiItem<Board>(['boards', id, 'snapshot', at], 'boards.snapshot', { params: { id }, query: { at }, map: normalizeBoard, enabled: !!at });
export const useCreateBoard = () => useApiMutation<Board>('boards.create', { invalidate: [['boards']], success: (b) => `Board ${b.name ?? ''} created` });
export const useUpdateBoard = () => useApiMutation<Board>('boards.update', { invalidate: [['boards']], success: 'Board configuration saved' });
export const useAddBoardMember = () => useApiMutation('boards.addMember', { invalidate: [['boards']], success: 'Employee added to board' });
export const useRemoveBoardMember = () => useApiMutation('boards.removeMember', { invalidate: [['boards']], success: 'Employee removed from board' });
