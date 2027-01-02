/**
 * Display vocabularies for enumerations defined by the backend contract.
 * Operational values (terminals, boards, jobs, crafts in use…) always come from APIs.
 */
export const CRAFTS = ['Engineer', 'Conductor', 'Assistant Conductor', 'Yard Foreman', 'Trainperson'];
export const LEAVE_TYPES = ['PERSONAL', 'SICK', 'VACATION', 'BOOK_OFF', 'REST', 'BEREAVEMENT', 'TRAINING'] as const;
export const CALL_OUTCOMES = ['ACCEPTED', 'REFUSED', 'NO_ANSWER', 'UNAVAILABLE', 'INVALID_NUMBER', 'ACKNOWLEDGED'] as const;
export const CALL_MODES = [
  { value: 'AUTO', label: 'Fully automated', description: 'Backend contacts candidates in sequence until one accepts.' },
  { value: 'SUPERVISED', label: 'Supervised automated', description: 'Backend contacts one candidate at a time; you approve each next step.' },
  { value: 'MANUAL', label: 'Manual', description: 'You call the candidate and record the outcome.' },
] as const;
export const CHANNELS = ['SMS', 'VOICE', 'EMAIL', 'IN_APP'] as const;
export const CHANNEL_LABEL: Record<string, string> = { SMS: 'SMS', VOICE: 'Voice', EMAIL: 'Email', IN_APP: 'In-app' };
export const OVERRIDE_REASONS = [
  { value: 'EMERGENCY', label: 'Emergency / service protection' },
  { value: 'BOARD_EXHAUSTED', label: 'Board exhausted' },
  { value: 'QUALIFICATION_EQUIVALENT', label: 'Equivalent qualification on file' },
  { value: 'EMPLOYEE_REQUEST', label: 'Employee request' },
  { value: 'OTHER', label: 'Other (explain)' },
];
export const BOARD_TYPES = [
  { value: 'REGULAR', label: 'Regular crew board' },
  { value: 'SPARE', label: 'Spare board' },
  { value: 'POOL', label: 'Pool' },
  { value: 'EXTRA_LIST', label: 'Extra list' },
  { value: 'RELIEF', label: 'Relief board' },
  { value: 'ASSIGNED_JOB', label: 'Assigned jobs' },
] as const;
export const RULE_CATEGORIES = [
  { value: 'SENIORITY', label: 'Seniority' },
  { value: 'QUALIFICATIONS', label: 'Qualifications' },
  { value: 'AVAILABILITY', label: 'Availability' },
  { value: 'MILEAGE', label: 'Mileage' },
  { value: 'DUTY_HOURS', label: 'Duty hours' },
  { value: 'REST_PERIOD', label: 'Rest period' },
  { value: 'OVERTIME', label: 'Overtime' },
  { value: 'LEAVE', label: 'Leave' },
  { value: 'CALLING_ORDER', label: 'Calling order' },
  { value: 'VACATION_ALLOCATION', label: 'Vacation allocation' },
  { value: 'JOB_BIDDING', label: 'Job bidding' },
] as const;
export const PRIORITIES = ['CRITICAL', 'HIGH', 'NORMAL', 'LOW'] as const;
