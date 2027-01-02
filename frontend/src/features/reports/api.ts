import { useMutation } from '@tanstack/react-query';
import { endpointAvailable, isMocked, request } from '@/lib/api/client';
import { numberOrNull, sendOnce, useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import { downloadBlob } from '@/lib/utils';
import { hasPermission, type SessionUser } from '@/lib/auth/store';
import type { Permission } from '@/lib/auth/permissions';
import { useAlertSettings } from '@/features/common/localNotifications';
import { liveDataset } from './liveDatasets';
import type { DashboardReport, SavedReport } from '@/types/domain';

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** Backend shape for /v1/reports/dashboard is not yet specified; missing figures stay null ("—") and missing series stay empty. */
export function normalizeDashboard(r: Partial<DashboardReport> & Record<string, unknown>): DashboardReport {
  return {
    totalEmployees: numberOrNull(r.totalEmployees),
    availableCrew: numberOrNull(r.availableCrew),
    onDutyCrew: numberOrNull(r.onDutyCrew),
    restingCrew: numberOrNull(r.restingCrew),
    onLeave: numberOrNull(r.onLeave),
    openVacancies: numberOrNull(r.openVacancies),
    filledVacancies: numberOrNull(r.filledVacancies),
    totalTrains: numberOrNull(r.totalTrains),
    totalTerminals: numberOrNull(r.totalTerminals),
    totalYards: numberOrNull(r.totalYards),
    complianceAlerts: numberOrNull(r.complianceAlerts),
    expiringQualifications: numberOrNull(r.expiringQualifications),
    activeCalls: numberOrNull(r.activeCalls),
    pendingLeaveRequests: numberOrNull(r.pendingLeaveRequests),
    availabilityTrend: arr(r.availabilityTrend),
    workforceByCraft: arr(r.workforceByCraft),
    vacancyTrend: arr(r.vacancyTrend),
    callingPerformance: arr(r.callingPerformance),
    coverage: arr(r.coverage),
    compliance: arr(r.compliance),
    generatedAt: typeof r.generatedAt === 'string' ? r.generatedAt : null,
  };
}

export interface DashboardFilters {
  from?: string;
  to?: string;
  terminalId?: string;
  craft?: string;
  boardId?: string;
}
/**
 * The collection defines no filters for the dashboard. Sending them would imply the figures are
 * filtered when they are not, so they are sent only once the backend has the analytics API.
 */
export const DASHBOARD_FILTERS_AVAILABLE = endpointAvailable('reports.analytics');
const contractFilters = (f: DashboardFilters) => (DASHBOARD_FILTERS_AVAILABLE ? { ...f } : {});
export const useDashboard = (f: DashboardFilters = {}) => useApiItem<DashboardReport>(['dashboard', contractFilters(f)], 'reports.dashboard', { query: contractFilters(f), map: normalizeDashboard, refetchInterval: 60_000 });

export interface Analytics extends DashboardReport {
  responseTimes: { date: string; p50: number; p90: number }[];
  overtime: { date: string; hours: number }[];
  mileage: { date: string; miles: number }[];
  overrides: { date: string; requested: number; approved: number }[];
  demand: { date: string; demand: number; supply: number; forecast: boolean }[];
  qualificationExpiry: { month: string; expiring: number }[];
}
/** Uses the dashboard endpoint while the backend has no analytics API; series it lacks stay empty. */
export const normalizeAnalytics = (r: Partial<Analytics> & Record<string, unknown>): Analytics => ({
  ...normalizeDashboard(r),
  responseTimes: arr(r.responseTimes),
  overtime: arr(r.overtime),
  mileage: arr(r.mileage),
  overrides: arr(r.overrides),
  demand: arr(r.demand),
  qualificationExpiry: arr(r.qualificationExpiry),
});
export const ANALYTICS_SOURCE = DASHBOARD_FILTERS_AVAILABLE ? 'reports.analytics' : 'reports.dashboard';
export const useAnalytics = (f: DashboardFilters) => useApiItem<Analytics>(['dashboard', 'analytics', contractFilters(f)], ANALYTICS_SOURCE, { query: contractFilters(f), map: normalizeAnalytics });

export interface ReportQuery {
  dataset: string;
  columns?: string[];
  filters?: { field: string; op: string; value: string }[];
  groupBy?: string | null;
  aggregation?: SavedReport['aggregation'];
  measure?: string | null;
  limit?: number;
}
export interface ReportResult {
  columns: string[];
  rows: Record<string, string | number | null>[];
  total: number;
  /** What the figures do not cover. */
  notes?: string[];
}

/** False while the backend has no reporting service; reports then run in the browser on live data. */
export const REPORT_SERVICE_AVAILABLE = isMocked('reports.run');
/** Reports only CrewRail itself can assemble, whichever way the others run. */
const BROWSER_ONLY = ['exceptions', 'staffing'];
export const runsInBrowser = (dataset: string) => !REPORT_SERVICE_AVAILABLE || BROWSER_ONLY.includes(dataset);
/** Whether a report on this data can run at all, and whether this user may see it. */
export function datasetUsable(dataset: string, user: SessionUser | null) {
  if (!runsInBrowser(dataset)) return true;
  const def = liveDataset(dataset);
  return !!def && def.requires.every((p) => hasPermission(user, p as Permission));
}
/** POST query (the generic item hook is GET-only), so run via mutation-style fetch. */
export function useReportQuery() {
  const { settings } = useAlertSettings();
  return useMutation({
    mutationFn: async (q: ReportQuery): Promise<ReportResult> => {
      if (!runsInBrowser(q.dataset)) return request<ReportResult>('reports.run', { body: q });
      const { runLiveReport } = await import('./liveRunner');
      return runLiveReport(q, settings);
    },
    meta: { silent: false },
  });
}
export const useSavedReports = () => useApiList<SavedReport>(['reports', 'saved'], 'reports.saved', { enabled: endpointAvailable('reports.saved') });
export const useSaveReport = () => useApiMutation<SavedReport>('reports.save', { invalidate: [['reports', 'saved']], success: (r) => `Report “${r.name}” saved` });

export function useDownloadCallLog() {
  return useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => sendOnce('reports.callLogCsv', [from, to], async () => {
      const csv = await request<string>('reports.callLogCsv', { query: { from, to }, responseType: 'text' });
      downloadBlob(csv, `call-log-${from.slice(0, 10)}-to-${to.slice(0, 10)}.csv`);
    }),
  });
}
