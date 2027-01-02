import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assignmentTypePayload, jobPayload, terminalPayload, trainPayload, yardPayload } from '@/lib/api/payloads';
import { numberOrNull, sendOnce } from '@/lib/api/hooks';
import { asArray, request } from '@/lib/api/client';
import { endpoints, type EndpointId } from '@/lib/api/endpoints';
import type { AssignmentType, Job, Position, Terminal, Train, Yard } from '@/types/domain';

export function normalizeTerminal(raw: Partial<Terminal> & { id?: string }): Terminal {
  return { id: String(raw.id ?? ''), code: raw.code ?? '', name: raw.name ?? raw.code ?? '', region: raw.region, timezone: raw.timezone, status: raw.status, yardCount: raw.yardCount, employeeCount: raw.employeeCount };
}

type Raw<T> = Partial<T> & Record<string, unknown>;
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
export const normalizeYard = (raw: Raw<Yard>): Yard => ({ ...raw, id: String(raw.id ?? ''), code: raw.code ?? '', name: raw.name ?? '', terminalId: String(raw.terminalId ?? ''), tracks: numberOrNull(raw.tracks), status: raw.status ?? 'UNKNOWN' });
export const normalizeTrain = (raw: Raw<Train>): Train => ({
  ...raw, id: String(raw.id ?? ''), number: String(raw.number ?? ''), symbol: raw.symbol ?? '', origin: raw.origin ?? '', destination: raw.destination ?? '',
  departureAt: raw.departureAt ?? '', arrivalAt: raw.arrivalAt ?? '', requiredPositions: list(raw.requiredPositions), requiredQualifications: list(raw.requiredQualifications),
  daysOfOperation: list(raw.daysOfOperation), delayMinutes: numberOrNull(raw.delayMinutes), status: raw.status ?? 'UNKNOWN',
});
export const normalizeJob = (raw: Raw<Job>): Job => ({
  ...raw, id: String(raw.id ?? ''), code: raw.code ?? '', name: raw.name ?? raw.code ?? '', terminalId: String(raw.terminalId ?? ''), type: raw.type ?? 'UNKNOWN', startTime: raw.startTime ?? '',
  durationMinutes: numberOrNull(raw.durationMinutes), positions: list(raw.positions), requiredQualifications: list(raw.requiredQualifications), status: raw.status ?? 'UNKNOWN',
});
export const normalizeAssignmentType = (raw: Raw<AssignmentType>): AssignmentType => ({ ...raw, id: String(raw.id ?? ''), code: raw.code ?? '', name: raw.name ?? raw.code ?? '', description: raw.description ?? '', countsAsDuty: typeof raw.countsAsDuty === 'boolean' ? raw.countsAsDuty : null, status: raw.status ?? 'UNKNOWN' });

/** Trains carry terminal IDs; older records carry plain place names. */
export const trainRoute = (t: Train, termName: (id?: string | null) => string) =>
  [t.originTerminalId ? termName(t.originTerminalId) : t.origin, t.destinationTerminalId ? termName(t.destinationTerminalId) : t.destination].map((x) => x || '—').join(' → ');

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

const normalizers: { [E in Entity]?: (raw: never) => EntityMap[E] } = { terminals: normalizeTerminal, yards: normalizeYard, trains: normalizeTrain, jobs: normalizeJob, assignmentTypes: normalizeAssignmentType };
const payloads: { [E in Entity]?: (v: Partial<EntityMap[E]>) => object } = { terminals: terminalPayload, yards: yardPayload, trains: trainPayload, jobs: jobPayload, assignmentTypes: assignmentTypePayload };
/** Endpoints in the backend's contract accept only the contract's fields. The others exist in the mock only. */
export const contractOnly = (id: EndpointId) => endpoints[id].status === 'available';

export const masterIds = { listId, createId, updateId };

export function useMasterList<E extends Entity>(entity: E) {
  return useQuery({
    queryKey: [entity],
    queryFn: ({ signal }) =>
      request<unknown>(listId[entity], { signal }).then((d) => {
        const arr = asArray<EntityMap[E]>(d);
        const map = normalizers[entity] as ((raw: unknown) => EntityMap[E]) | undefined;
        return map ? arr.map(map) : arr;
      }),
    staleTime: 2 * 60_000,
  });
}

export function useSaveMaster<E extends Entity>(entity: E) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: string; values: Partial<EntityMap[E]> }) => {
      const endpoint = id ? updateId[entity] : createId[entity];
      const build = payloads[entity] as ((v: Partial<EntityMap[E]>) => object) | undefined;
      const body = build && contractOnly(endpoint) ? build(values) : values;
      return sendOnce(endpoint, [id, body], () => request<EntityMap[E]>(endpoint, { params: id ? { id } : undefined, body }));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [entity] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export const useJobs = () => useMasterList('jobs');
export const usePositions = () => useMasterList('positions');
export const useTrains = () => useMasterList('trains');
