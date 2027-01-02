import type { SessionUser } from '@/lib/auth/store';
import { REPORT_SERVICE_AVAILABLE, datasetUsable, runsInBrowser } from './api';
import { LIVE_DATASETS, liveDataset } from './liveDatasets';

/** Report datasets offered by the report builder. Column keys must match the backend reporting API. */
export interface DatasetColumn {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'datetime';
}
export interface DatasetDef {
  key: string;
  label: string;
  description: string;
  columns: DatasetColumn[];
}

const s = (key: string, label: string): DatasetColumn => ({ key, label, type: 'string' });
const n = (key: string, label: string): DatasetColumn => ({ key, label, type: 'number' });
const d = (key: string, label: string): DatasetColumn => ({ key, label, type: 'date' });
const dt = (key: string, label: string): DatasetColumn => ({ key, label, type: 'datetime' });

export const DATASETS: DatasetDef[] = [
  { key: 'employees', label: 'Employees', description: 'Employee master with status and availability', columns: [s('number', 'Employee #'), s('name', 'Name'), s('craft', 'Classification'), s('terminal', 'Home terminal'), s('status', 'Status'), s('availability', 'Availability'), d('seniorityDate', 'Seniority date'), n('seniorityRank', 'Seniority rank'), n('count', 'Count')] },
  { key: 'assignments', label: 'Assignments', description: 'Scheduled and historical assignments', columns: [s('job', 'Job'), s('train', 'Train'), s('terminal', 'Terminal'), s('position', 'Position'), s('employee', 'Employee'), s('kind', 'Type'), s('status', 'Status'), dt('start', 'Start'), n('hours', 'Hours'), n('covered', 'Covered (1/0)'), n('count', 'Count')] },
  { key: 'calls', label: 'Crew calls', description: 'Call attempts and outcomes', columns: [s('callId', 'Call'), s('vacancy', 'Vacancy'), s('terminal', 'Terminal'), s('mode', 'Mode'), s('employee', 'Employee'), s('channel', 'Channel'), s('outcome', 'Outcome'), dt('startedAt', 'Started'), n('responseMinutes', 'Response (min)'), n('count', 'Count')] },
  { key: 'vacancies', label: 'Vacancies', description: 'Vacancies and their resolution', columns: [s('id', 'Vacancy'), s('job', 'Job'), s('terminal', 'Terminal'), s('position', 'Position'), s('priority', 'Priority'), s('status', 'Status'), dt('startAt', 'Start'), s('filledBy', 'Filled by'), n('count', 'Count')] },
  { key: 'dutyRest', label: 'Duty & rest', description: 'Backend-calculated compliance status', columns: [s('employee', 'Employee'), s('terminal', 'Terminal'), s('state', 'State'), n('used24h', 'Used 24h (h)'), n('used7d', 'Used 7d (h)'), n('used28d', 'Used 28d (h)'), s('ruleVersion', 'Rule version'), n('count', 'Count')] },
  { key: 'attendance', label: 'Attendance', description: 'Daily attendance and worked hours', columns: [s('employee', 'Employee'), d('date', 'Date'), s('status', 'Status'), s('source', 'Source'), n('hours', 'Worked hours'), s('approval', 'Approval'), n('count', 'Count')] },
  { key: 'overtime', label: 'Overtime', description: 'Overtime records', columns: [s('employee', 'Employee'), s('craft', 'Classification'), d('date', 'Date'), n('hours', 'Hours'), s('reason', 'Reason'), s('approval', 'Approval'), n('count', 'Count')] },
  { key: 'mileage', label: 'Mileage', description: 'Mileage records', columns: [s('employee', 'Employee'), s('craft', 'Classification'), d('date', 'Date'), s('train', 'Train'), n('miles', 'Miles'), n('count', 'Count')] },
  { key: 'leave', label: 'Leave & vacation', description: 'Leave requests', columns: [s('employee', 'Employee'), s('type', 'Type'), dt('from', 'From'), dt('to', 'To'), s('status', 'Status'), n('days', 'Days'), n('count', 'Count')] },
  { key: 'qualifications', label: 'Qualifications', description: 'Qualification records and expiry', columns: [s('employee', 'Employee'), s('qualification', 'Qualification'), s('kind', 'Kind'), d('expiresOn', 'Expires'), n('daysToExpiry', 'Days to expiry'), s('verification', 'Verification'), n('count', 'Count')] },
  { key: 'seniority', label: 'Seniority', description: 'Seniority rosters', columns: [s('employee', 'Employee'), s('craft', 'Classification'), s('terminal', 'Terminal'), d('seniorityDate', 'Seniority date'), n('rank', 'Rank'), n('count', 'Count')] },
  { key: 'bids', label: 'Job bidding', description: 'Bids and awards', columns: [s('cycle', 'Cycle'), s('employee', 'Employee'), n('seniorityRank', 'Seniority rank'), n('choices', 'Choices ranked'), n('revisions', 'Revisions'), s('awarded', 'Awarded job'), n('count', 'Count')] },
  { key: 'overrides', label: 'Overrides', description: 'Override requests and approvals', columns: [s('kind', 'Kind'), s('employee', 'Employee'), s('reasonCode', 'Reason'), s('status', 'Status'), dt('submittedAt', 'Submitted'), n('count', 'Count')] },
];

export const datasetByKey = (k: string) => (runsInBrowser(k) ? liveDataset(k) : undefined) ?? DATASETS.find((x) => x.key === k) ?? liveDataset(k);
/** Data the report builder can offer now. */
export const builderDatasets = (user: SessionUser | null) => (REPORT_SERVICE_AVAILABLE ? DATASETS : LIVE_DATASETS.filter((x) => datasetUsable(x.key, user)));
