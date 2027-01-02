import type { DatasetDef } from './datasets';

/**
 * Report data CrewRail can assemble in the browser from calls the backend already offers.
 * `requires` lists the permissions a user needs; `limits` says what the data does not cover.
 */
export interface LiveDataset extends DatasetDef { requires: string[]; limits?: string }

const s = (key: string, label: string) => ({ key, label, type: 'string' as const });
const n = (key: string, label: string) => ({ key, label, type: 'number' as const });
const d = (key: string, label: string) => ({ key, label, type: 'date' as const });
const dt = (key: string, label: string) => ({ key, label, type: 'datetime' as const });

export const LIVE_DATASETS: LiveDataset[] = [
  { key: 'employees', label: 'Employees', description: 'Employees with classification, seniority and qualification count', requires: ['employees:read'], columns: [s('number', 'Employee #'), s('name', 'Name'), s('craft', 'Classification'), s('terminal', 'Home terminal'), s('status', 'Status'), s('availability', 'Availability'), d('seniorityDate', 'Seniority date'), n('seniorityRank', 'Seniority rank'), n('qualifications', 'Qualifications held'), n('count', 'Count')] },
  { key: 'vacancies', label: 'Open vacancies', description: 'Vacancies that are open now', limits: 'Open vacancies only, so no fill rate is shown.', requires: ['vacancies:read'], columns: [s('id', 'Vacancy'), s('job', 'Job'), s('terminal', 'Terminal'), s('position', 'Position'), s('priority', 'Priority'), s('status', 'Status'), dt('startAt', 'Start'), n('hours', 'Expected hours'), s('qualifications', 'Required qualifications'), n('count', 'Count')] },
  { key: 'dutyRest', label: 'Duty & rest', description: 'Compliance status of each employee as calculated by the backend', requires: ['dutyrest:read', 'employees:read'], columns: [s('employee', 'Employee'), s('terminal', 'Terminal'), s('state', 'State'), n('used24h', 'Used 24h (h)'), n('used7d', 'Used 7d (h)'), n('used28d', 'Used 28d (h)'), n('highestPercent', 'Highest limit used (%)'), n('hoursToLimit', 'Hours to limit'), s('ruleVersion', 'Rule version'), dt('evaluatedAt', 'Evaluated'), s('explanation', 'Explanation'), n('count', 'Count')] },
  { key: 'seniority', label: 'Seniority', description: 'Seniority as held for each employee', requires: ['employees:read'], columns: [s('employee', 'Employee'), s('craft', 'Classification'), s('terminal', 'Terminal'), d('seniorityDate', 'Seniority date'), n('rank', 'Rank'), n('count', 'Count')] },
  { key: 'leave', label: 'Leave requests', description: 'Pending and decided leave requests', requires: ['leave:read'], columns: [s('employee', 'Employee'), s('type', 'Type'), dt('from', 'From'), dt('to', 'To'), s('status', 'Status'), n('days', 'Days'), n('count', 'Count')] },
  { key: 'exceptions', label: 'Exceptions', description: 'Situations that need attention, from duty and rest, vacancies and recorded overrides', requires: ['dutyrest:read', 'employees:read', 'vacancies:read'], columns: [s('severity', 'Severity'), s('kind', 'Exception'), s('subject', 'Employee or vacancy'), s('detail', 'Detail'), dt('raisedAt', 'Raised'), n('count', 'Count')] },
  { key: 'staffing', label: 'Vacancy staffing', description: 'Open vacancies and how many employees the backend finds eligible', limits: 'Covers open vacancies only. Scheduled work and approved leave are not provided yet, so this is not a full staffing forecast.', requires: ['vacancies:read'], columns: [s('vacancy', 'Vacancy'), d('day', 'Day'), dt('startAt', 'Start'), n('eligible', 'Eligible employees'), n('notStated', 'Eligibility not stated'), s('cover', 'Cover'), n('count', 'Count')] },
];
export const liveDataset = (key: string) => LIVE_DATASETS.find((x) => x.key === key);
