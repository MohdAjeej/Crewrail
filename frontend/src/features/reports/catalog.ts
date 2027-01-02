import type { SavedReport } from '@/types/domain';
import { runsInBrowser } from './api';
import { liveDataset } from './liveDatasets';

/** Standard reports. Each is a fixed query definition for the reporting service or, without one, the browser. */
export interface StandardReport {
  key: string;
  title: string;
  description: string;
  dataset: string;
  columns: string[];
  summary: { groupBy: string; aggregation: NonNullable<SavedReport['aggregation']>; measure: string; chart: 'BAR' | 'PIE' | 'LINE'; label: string };
  dateField?: string;
}

export const STANDARD_REPORTS: StandardReport[] = [
  { key: 'workforce', title: 'Workforce availability', description: 'Headcount by availability, classification and terminal.', dataset: 'employees', columns: ['number', 'name', 'craft', 'terminal', 'status', 'availability'], summary: { groupBy: 'availability', aggregation: 'COUNT', measure: 'count', chart: 'PIE', label: 'Employees by availability' } },
  { key: 'coverage', title: 'Assignment coverage', description: 'Assignments and coverage by terminal and type.', dataset: 'assignments', columns: ['job', 'train', 'terminal', 'position', 'employee', 'kind', 'status', 'start', 'hours'], summary: { groupBy: 'terminal', aggregation: 'SUM', measure: 'hours', chart: 'BAR', label: 'Scheduled hours by terminal' }, dateField: 'start' },
  { key: 'vacancies', title: 'Vacancies & fill rate', description: 'Vacancies by status, priority and terminal.', dataset: 'vacancies', columns: ['id', 'job', 'terminal', 'position', 'priority', 'status', 'startAt', 'filledBy'], summary: { groupBy: 'status', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Vacancies by status' }, dateField: 'startAt' },
  { key: 'calling', title: 'Calling performance', description: 'Call attempts, outcomes and response times.', dataset: 'calls', columns: ['callId', 'vacancy', 'mode', 'employee', 'channel', 'outcome', 'startedAt', 'responseMinutes'], summary: { groupBy: 'outcome', aggregation: 'COUNT', measure: 'count', chart: 'PIE', label: 'Attempts by outcome' }, dateField: 'startedAt' },
  { key: 'compliance', title: 'Duty & rest compliance', description: 'Backend-evaluated duty/rest state per employee.', dataset: 'dutyRest', columns: ['employee', 'terminal', 'state', 'used24h', 'used7d', 'used28d', 'ruleVersion'], summary: { groupBy: 'state', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Employees by compliance state' } },
  { key: 'overtime', title: 'Overtime', description: 'Overtime hours by employee and classification.', dataset: 'overtime', columns: ['employee', 'craft', 'date', 'hours', 'reason', 'approval'], summary: { groupBy: 'craft', aggregation: 'SUM', measure: 'hours', chart: 'BAR', label: 'Overtime hours by classification' }, dateField: 'date' },
  { key: 'mileage', title: 'Mileage', description: 'Miles run by employee and classification.', dataset: 'mileage', columns: ['employee', 'craft', 'date', 'train', 'miles'], summary: { groupBy: 'craft', aggregation: 'SUM', measure: 'miles', chart: 'BAR', label: 'Miles by classification' }, dateField: 'date' },
  { key: 'attendance', title: 'Attendance & timesheets', description: 'Daily attendance, worked hours and approval per employee.', dataset: 'attendance', columns: ['employee', 'date', 'status', 'hours', 'source', 'approval'], summary: { groupBy: 'status', aggregation: 'SUM', measure: 'hours', chart: 'BAR', label: 'Worked hours by attendance status' }, dateField: 'date' },
  { key: 'absence', title: 'Leave & absence', description: 'Leave requests by type and status.', dataset: 'leave', columns: ['employee', 'type', 'from', 'to', 'status', 'days'], summary: { groupBy: 'type', aggregation: 'SUM', measure: 'days', chart: 'BAR', label: 'Leave days by type' }, dateField: 'from' },
  { key: 'qualifications', title: 'Qualification expiry', description: 'Qualifications expiring and verification state.', dataset: 'qualifications', columns: ['employee', 'qualification', 'kind', 'expiresOn', 'daysToExpiry', 'verification'], summary: { groupBy: 'qualification', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Records by qualification' } },
  { key: 'seniority', title: 'Seniority roster', description: 'Seniority by classification and terminal.', dataset: 'seniority', columns: ['rank', 'employee', 'craft', 'terminal', 'seniorityDate'], summary: { groupBy: 'craft', aggregation: 'COUNT', measure: 'count', chart: 'PIE', label: 'Employees by classification' } },
  { key: 'overrides', title: 'Overrides & exceptions', description: 'Override requests and their outcomes.', dataset: 'overrides', columns: ['kind', 'employee', 'reasonCode', 'status', 'submittedAt'], summary: { groupBy: 'status', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Overrides by status' }, dateField: 'submittedAt' },
  { key: 'exceptions', title: 'Exceptions', description: 'Hard stops, near limits, late or uncoverable vacancies and overrides.', dataset: 'exceptions', columns: ['severity', 'kind', 'subject', 'detail', 'raisedAt'], summary: { groupBy: 'kind', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Exceptions by type' }, dateField: 'raisedAt' },
  { key: 'staffing', title: 'Vacancy staffing', description: 'Eligible crew for each open vacancy, by start day.', dataset: 'staffing', columns: ['vacancy', 'startAt', 'eligible', 'notStated', 'cover'], summary: { groupBy: 'cover', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Open vacancies by cover' } },
];

/** Without a reporting service availability is not provided per employee, so group by classification instead. */
const inBrowser = (r: StandardReport): StandardReport => {
  const def = liveDataset(r.dataset);
  if (!def || !runsInBrowser(r.dataset)) return r;
  const columns = r.dataset === 'dutyRest' ? ['employee', 'state', 'used24h', 'used7d', 'used28d', 'highestPercent', 'hoursToLimit', 'explanation', 'ruleVersion', 'evaluatedAt'] : r.columns.filter((c) => def.columns.some((x) => x.key === c));
  return r.key === 'workforce' ? { ...r, title: 'Workforce', description: 'Employees by classification.', columns, summary: { ...r.summary, groupBy: 'craft', label: 'Employees by classification' } }
    : r.key === 'vacancies' ? { ...r, title: 'Open vacancies', description: 'Vacancies open now, by status.', columns }
    : r.key === 'absence' ? { ...r, title: 'Leave waiting for a decision', description: 'Pending requests by type.', columns }
    : { ...r, columns };
};
export const reportByKey = (k: string) => { const r = STANDARD_REPORTS.find((x) => x.key === k); return r && inBrowser(r); };
export const reportList = () => STANDARD_REPORTS.map(inBrowser);
