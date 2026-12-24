import { useMutation } from '@tanstack/react-query';
import { request } from '@/lib/api/client';
import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import { downloadBlob } from '@/lib/utils';
import type { DashboardReport, SavedReport } from '@/types/domain';

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? 0) || 0);

/** Backend shape for /v1/reports/dashboard is not yet specified; missing fields render as 0 / empty. */
export function normalizeDashboard(r: Partial<DashboardReport> & Record<string, unknown>): DashboardReport {
  return {
    totalEmployees: num(r.totalEmployees),
    availableCrew: num(r.availableCrew),
    onDutyCrew: num(r.onDutyCrew),
    restingCrew: num(r.restingCrew),
    onLeave: num(r.onLeave),
    openVacancies: num(r.openVacancies),
    filledVacancies: num(r.filledVacancies),
    totalTrains: num(r.totalTrains),
    totalTerminals: num(r.totalTerminals),
    totalYards: num(r.totalYards),
    complianceAlerts: num(r.complianceAlerts),
    expiringQualifications: num(r.expiringQualifications),
    availabilityTrend: arr(r.availabilityTrend),
    workforceByCraft: arr(r.workforceByCraft),
    vacancyTrend: arr(r.vacancyTrend),
    callingPerformance: arr(r.callingPerformance),
    coverage: arr(r.coverage),
    compliance: arr(r.compliance),
    generatedAt: String(r.generatedAt ?? new Date().toISOString()),
  };
}

export interface DashboardFilters {
  from?: string;
  to?: string;
  terminalId?: string;
  craft?: string;
  boardId?: string;
}
export const useDashboard = (f: DashboardFilters = {}) => useApiItem<DashboardReport>(['dashboard', f], 'reports.dashboard', { query: { ...f }, map: normalizeDashboard, refetchInterval: 60_000 });

export interface Analytics extends DashboardReport {
  responseTimes: { date: string; p50: number; p90: number }[];
  overtime: { date: string; hours: number }[];
  mileage: { date: string; miles: number }[];
  overrides: { date: string; requested: number; approved: number }[];
  demand: { date: string; demand: number; supply: number; forecast: boolean }[];
  qualificationExpiry: { month: string; expiring: number }[];
}
export const useAnalytics = (f: DashboardFilters) => useApiItem<Analytics>(['analytics', f], 'reports.analytics', { query: { ...f } });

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
}
/** POST query (the generic item hook is GET-only), so run via mutation-style fetch. */
export function useReportQuery() {
  return useMutation({ mutationFn: (q: ReportQuery) => request<ReportResult>('reports.run', { body: q }), meta: { silent: false } });
}
export const useSavedReports = () => useApiList<SavedReport>(['reports', 'saved'], 'reports.saved');
export const useSaveReport = () => useApiMutation<SavedReport>('reports.save', { invalidate: [['reports', 'saved']], success: (r) => `Report “${r.name}” saved` });

export function useDownloadCallLog() {
  return useMutation({
    mutationFn: async ({ from, to }: { from: string; to: string }) => {
      const csv = await request<string>('reports.callLogCsv', { query: { from, to }, responseType: 'text' });
      downloadBlob(csv, `call-log-${from.slice(0, 10)}-to-${to.slice(0, 10)}.csv`);
    },
  });
}
