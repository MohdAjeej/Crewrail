import { useQuery } from '@tanstack/react-query';
import { asArray, endpointAvailable, request } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { mapPool } from '@/lib/api/pool';
import { normalizeEmployee } from '@/features/employees/api';
import { isWindowCode } from './windows';
import { numberOrNull, useApiItem, useApiList } from '@/lib/api/hooks';
import type { DutyProjection, DutyRestStatus } from '@/types/domain';

/** Compliance is calculated by the backend only. Missing values stay unknown; they are never read as rested or zero. */
const STATES = ['RESTED', 'ON_DUTY', 'RESTING', 'WARNING', 'HARD_STOP'];
const stateOf = (...given: unknown[]) => (given.find((s) => typeof s === 'string' && STATES.includes(s)) ?? 'UNKNOWN') as DutyRestStatus['state'];

/**
 * The deployed record is { employeeId, eligible, minutesWorked, restMinutesRemaining, nextAvailableAt, status };
 * windows, limits and rule evidence are read when a later version sends them.
 */
export function normalizeDutyRest(raw: Partial<DutyRestStatus> & Record<string, unknown>): DutyRestStatus {
  return {
    employeeId: String(raw.employeeId ?? ''),
    employeeName: raw.employeeName,
    state: stateOf(raw.state, raw.status),
    eligible: typeof raw.eligible === 'boolean' ? raw.eligible : null,
    restMinutesRemaining: numberOrNull(raw.restMinutesRemaining),
    reportedStatus: typeof raw.status === 'string' ? raw.status : undefined,
    windows: Array.isArray(raw.windows) ? raw.windows.filter((w) =>
      w != null && isWindowCode(w.window) &&
      Number.isFinite(w.usedMinutes) && w.usedMinutes >= 0 &&
      Number.isFinite(w.limitMinutes) && w.limitMinutes > 0 &&
      raw.windows?.filter((item) => item?.window === w.window).length === 1
    ) : [],
    currentDutyMinutes: numberOrNull(raw.currentDutyMinutes ?? raw.minutesWorked),
    completedRestMinutes: numberOrNull(raw.completedRestMinutes),
    requiredRestMinutes: numberOrNull(raw.requiredRestMinutes),
    remainingDutyMinutes: numberOrNull(raw.remainingDutyMinutes),
    timeToLimitMinutes: numberOrNull(raw.timeToLimitMinutes),
    projectedAvailableAt: raw.projectedAvailableAt ?? (typeof raw.nextAvailableAt === 'string' ? raw.nextAvailableAt : null),
    ruleVersion: String(raw.ruleVersion ?? 'not provided'),
    explanation: String(raw.explanation ?? ''),
    evaluatedAt: raw.evaluatedAt ?? null,
    timeline: raw.timeline,
  };
}

export function normalizeProjection(raw: Partial<DutyProjection> & Record<string, unknown>): DutyProjection {
  // "eligible: true" without a rule or limits is not proof of compliance, so only a refusal is taken at its word.
  const refused = raw.eligible === false ? false : null;
  return {
    start: String(raw.start ?? ''),
    minutes: Number(raw.minutes ?? 0),
    allowed: typeof raw.allowed === 'boolean' ? raw.allowed : refused,
    projectedState: stateOf(raw.projectedState, raw.status),
    projectedEnd: String(raw.projectedEnd ?? raw.nextAvailableAt ?? ''),
    violations: Array.isArray(raw.violations) ? raw.violations : [],
    ruleVersion: String(raw.ruleVersion ?? 'not provided'),
    explanation: String(raw.explanation ?? (raw.eligible === true && raw.allowed === undefined ? 'The backend answered "eligible" but sent no limits or rule to support it. Confirm with the crew office before assigning.' : '')),
  };
}

type OverviewFilter = { terminalId?: string; state?: string };

const useBackendOverview = (f: OverviewFilter = {}, refetchInterval?: number | false, enabled = true) =>
  useApiList<DutyRestStatus>(['duty-rest', 'overview', f], 'dutyRest.overview', { query: f, map: normalizeDutyRest, refetchInterval, enabled });

/** False while the backend has no overview API; the overview is then read one employee at a time. */
export const OVERVIEW_AVAILABLE = endpointAvailable('dutyRest.overview');
const PARALLEL = 6;
const MAX_EMPLOYEES = 500;
const PER_EMPLOYEE_INTERVAL = 5 * 60_000;

/**
 * Overview built from the two calls the backend does have: the employee list and the status of
 * one employee. A status that fails to load is kept as a row marked unknown, never left out.
 */
export async function loadDutyOverview(signal?: AbortSignal): Promise<DutyRestStatus[]> {
  const employees = asArray<object>(await request<unknown>('employees.list', { signal })).map(normalizeEmployee).filter((e) => e.id && !['INACTIVE', 'TERMINATED'].includes(e.status));
  if (employees.length > MAX_EMPLOYEES) throw new ApiError(`There are ${employees.length} employees, too many to check one at a time. Open an employee instead.`, { kind: 'not_implemented', endpoint: 'dutyRest.overview' });
  const status = async (e: (typeof employees)[number]): Promise<DutyRestStatus> => {
    const raw = await request<Record<string, unknown>>('dutyRest.status', { signal, params: { id: e.id } });
    return { ...normalizeDutyRest(raw), employeeId: e.id, employeeName: e.name || e.number || e.id, homeTerminalId: e.homeTerminalId };
  };
  let loaded = 0;
  let failure: unknown;
  const attempt = async (e: (typeof employees)[number]) => {
    // Without permission or a connection every other request would fail too.
    if (failure instanceof ApiError && ['forbidden', 'unauthorized', 'network', 'insecure'].includes(failure.kind)) throw failure;
    try {
      const row = await status(e);
      loaded++;
      return row;
    } catch (error) {
      failure = error;
      return { ...normalizeDutyRest({}), employeeId: e.id, employeeName: e.name || e.number || e.id, homeTerminalId: e.homeTerminalId, loadError: error instanceof Error ? error.message : 'Could not be loaded' };
    }
  };
  const [first, ...rest] = employees;
  if (!first) return [];
  const rows = [await attempt(first), ...(await mapPool(rest, PARALLEL, attempt))];
  if (!loaded) throw failure;
  return rows;
}

export const dutyOverviewQuery = {
  queryKey: ['duty-rest', 'overview', 'per-employee'],
  queryFn: ({ signal }: { signal?: AbortSignal }) => loadDutyOverview(signal),
  staleTime: 2 * 60_000,
};

/** True when the terminal of at least one employee is known, so filtering by terminal means something. */
export const knowsTerminals = (rows: DutyRestStatus[]) => rows.some((r) => r.homeTerminalId);

const usePerEmployeeOverview = (f: OverviewFilter = {}, _refetchInterval?: number | false, enabled = true) =>
  useQuery({
    ...dutyOverviewQuery,
    enabled,
    refetchInterval: PER_EMPLOYEE_INTERVAL,
    refetchOnWindowFocus: false,
    select: (rows) => rows.filter((r) => (!f.terminalId || !knowsTerminals(rows) || r.homeTerminalId === f.terminalId) && (!f.state || r.state === f.state)),
  });

export const useDutyOverview = OVERVIEW_AVAILABLE ? useBackendOverview : usePerEmployeeOverview;
export const useDutyStatus = (id?: string) => useApiItem<DutyRestStatus>(['duty-rest', id], 'dutyRest.status', { params: { id: id ?? '' }, map: normalizeDutyRest, enabled: !!id, refetchInterval: 60_000 });
export const useDutyProjection = (id: string, start: string, minutes: number, enabled: boolean) =>
  useApiItem<DutyProjection>(['duty-rest', id, 'projection', start, minutes], 'dutyRest.projection', { params: { id }, query: { start, minutes }, map: normalizeProjection, enabled });
