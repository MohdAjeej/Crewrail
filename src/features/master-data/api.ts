import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { terminalPayload } from '@/lib/api/payloads';
import { sendOnce } from '@/lib/api/hooks';
import { asArray, request } from '@/lib/api/client';
import type { EndpointId } from '@/lib/api/endpoints';
import type { AssignmentType, Job, Position, Terminal, Train, Yard } from '@/types/domain';

export function normalizeTerminal(raw: Partial<Terminal> & { id?: string }): Terminal {
  return { id: String(raw.id ?? ''), code: raw.code ?? '', name: raw.name ?? raw.code ?? '', region: raw.region, timezone: raw.timezone, status: raw.status, yardCount: raw.yardCount, employeeCount: raw.employeeCount };
}

export function useTerminals() {
  return useQuery({
    queryKey: ['terminals'],
    queryFn: ({ signal }) => request<unknown>('terminals.list', { signal }).then((d) => asArray<Terminal>(d).map(normalizeTerminal)),
    staleTime: 5 * 60_000,
  });
}

export function useTerminalName() {
  const { data } = useTerminals();
  return (id?: string | null) => (id ? data?.find((t) => t.id === id)?.name ?? id : '—');
}

type Entity = 'terminals' | 'yards' | 'trains' | 'jobs' | 'positions' | 'assignmentTypes';
const listId: Record<Entity, EndpointId> = { terminals: 'terminals.list', yards: 'yards.list', trains: 'trains.list', jobs: 'jobs.list', positions: 'positions.list', assignmentTypes: 'assignmentTypes.list' };
const createId: Record<Entity, EndpointId> = { terminals: 'terminals.create', yards: 'yards.create', trains: 'trains.create', jobs: 'jobs.create', positions: 'positions.create', assignmentTypes: 'assignmentTypes.create' };
const updateId: Record<Entity, EndpointId> = { terminals: 'terminals.update', yards: 'yards.update', trains: 'trains.update', jobs: 'jobs.update', positions: 'positions.update', assignmentTypes: 'assignmentTypes.update' };

export interface EntityMap {
  terminals: Terminal;
  yards: Yard;
  trains: Train;
  jobs: Job;
  positions: Position;
  assignmentTypes: AssignmentType;
}

export const masterIds = { listId, createId, updateId };

export function useMasterList<E extends Entity>(entity: E) {
  return useQuery({
    queryKey: [entity],
    queryFn: ({ signal }) =>
      request<unknown>(listId[entity], { signal }).then((d) => {
        const arr = asArray<EntityMap[E]>(d);
        return (entity === 'terminals' ? arr.map((t) => normalizeTerminal(t as Terminal)) : arr) as EntityMap[E][];
      }),
    staleTime: 2 * 60_000,
  });
}

export function useSaveMaster<E extends Entity>(entity: E) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: string; values: Partial<EntityMap[E]> }) =>
      sendOnce(id ? updateId[entity] : createId[entity], [id, values], () =>
        id
          ? request<EntityMap[E]>(updateId[entity], { params: { id }, body: values })
          : request<EntityMap[E]>(createId[entity], { body: entity === 'terminals' ? terminalPayload(values as Partial<Terminal>) : values }),
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [entity] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export const useJobs = () => useMasterList('jobs');
export const usePositions = () => useMasterList('positions');
export const useTrains = () => useMasterList('trains');
