import type { SavedReport } from '@/types/domain';

/** The 11 standard reports. Each is a fixed query definition executed by the backend reporting API. */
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
  { key: 'absence', title: 'Leave & absence', description: 'Leave requests by type and status.', dataset: 'leave', columns: ['employee', 'type', 'from', 'to', 'status', 'days'], summary: { groupBy: 'type', aggregation: 'SUM', measure: 'days', chart: 'BAR', label: 'Leave days by type' }, dateField: 'from' },
  { key: 'qualifications', title: 'Qualification expiry', description: 'Qualifications expiring and verification state.', dataset: 'qualifications', columns: ['employee', 'qualification', 'kind', 'expiresOn', 'daysToExpiry', 'verification'], summary: { groupBy: 'qualification', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Records by qualification' } },
  { key: 'seniority', title: 'Seniority roster', description: 'Seniority by classification and terminal.', dataset: 'seniority', columns: ['rank', 'employee', 'craft', 'terminal', 'seniorityDate'], summary: { groupBy: 'craft', aggregation: 'COUNT', measure: 'count', chart: 'PIE', label: 'Employees by classification' } },
  { key: 'overrides', title: 'Overrides & exceptions', description: 'Override requests and their outcomes.', dataset: 'overrides', columns: ['kind', 'employee', 'reasonCode', 'status', 'submittedAt'], summary: { groupBy: 'status', aggregation: 'COUNT', measure: 'count', chart: 'BAR', label: 'Overrides by status' }, dateField: 'submittedAt' },
];

export const reportByKey = (k: string) => STANDARD_REPORTS.find((r) => r.key === k);
