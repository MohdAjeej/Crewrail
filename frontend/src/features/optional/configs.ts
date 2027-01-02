import { CHANNELS, CHANNEL_LABEL, CRAFTS } from '@/lib/constants';
import { defineRegister, opts, type RegisterField, type RegisterRecord } from '../register/types';
import { employeeField, qualificationsField, terminalField, trainField } from '../register/sources';
import { expiryState } from '../register/model';

const on = (key: string, ...values: string[]) => (rows: RegisterRecord[]) => rows.filter((r) => values.includes(String(r[key]))).length;
const expiring = (state: string, ...keys: string[]) => (rows: RegisterRecord[]) => rows.filter((r) => keys.some((k) => expiryState(r[k]) === state)).length;
/** Open items whose due date has passed. */
const overdue = (...done: string[]) => (rows: RegisterRecord[]) => rows.filter((r) => !done.includes(r.status ?? '') && expiryState(r.dueOn) === 'EXPIRED').length;
const channel: RegisterField = { key: 'channel', label: 'Channel', type: 'select', required: true, filter: true, options: CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] })) };
const SEVERITY = opts('CRITICAL', 'HIGH', 'NORMAL', 'LOW');
const activeSwitch = { ACTIVE: [{ to: 'INACTIVE', label: 'Deactivate', reason: true, destructive: true }], INACTIVE: [{ to: 'ACTIVE', label: 'Activate' }] };
const str = (v: unknown) => (v == null ? '' : String(v));

// ── Motor coach ─────────────────────────────────────────────────────
const driver = (f: { key: string; label: string; required?: boolean; filter?: boolean }): RegisterField => ({ type: 'select', source: 'coach.drivers.list', noun: 'driver', ...f });
export const COACH = [
  defineRegister({
    key: 'coach.trips', label: 'Trips', singular: 'Trip', description: 'Driver schedule by route. The backend checks the driver’s licence, qualifications and hours.', titleField: 'routeId', write: 'coach:write',
    fields: [
      { key: 'routeId', label: 'Route', type: 'select', required: true, filter: true, source: 'coach.routes.list', noun: 'route', optionLabel: (r) => `${str(r.code)} · ${str(r.name)}` },
      driver({ key: 'driverId', label: 'Driver', filter: true }),
      { key: 'vehicle', label: 'Coach number', type: 'text' },
      { key: 'startAt', label: 'Departure', type: 'datetime', required: true },
      { key: 'endAt', label: 'Arrival', type: 'datetime', required: true, after: 'startAt' },
      { key: 'note', label: 'Note', type: 'textarea' },
    ],
    transitions: {
      PLANNED: [{ to: 'CONFIRMED', label: 'Confirm' }, { to: 'CANCELLED', label: 'Cancel trip', reason: true, destructive: true }],
      CONFIRMED: [{ to: 'IN_PROGRESS', label: 'Start' }, { to: 'CANCELLED', label: 'Cancel trip', reason: true, destructive: true }],
      IN_PROGRESS: [{ to: 'COMPLETED', label: 'Complete' }],
    },
    locked: ['COMPLETED', 'CANCELLED'],
    kpis: [
      { label: 'Planned', count: on('status', 'PLANNED') }, { label: 'Confirmed', tone: 'success', count: on('status', 'CONFIRMED') },
      { label: 'Without a driver', tone: 'danger', count: (r) => r.filter((x) => !x.driverId && !['CANCELLED', 'COMPLETED'].includes(x.status ?? '')).length }, { label: 'Cancelled', count: on('status', 'CANCELLED') },
    ],
  }),
  defineRegister({
    key: 'coach.calls', label: 'Driver calls', singular: 'Driver call', description: 'Calls to drivers for a trip, with the answer and its time.', titleField: 'driverId', write: 'coach:write', defaults: { channel: 'VOICE' },
    fields: [
      driver({ key: 'driverId', label: 'Driver', required: true, filter: true }),
      { key: 'tripId', label: 'Trip', type: 'select', required: true, source: 'coach.trips.list', noun: 'trip', optionLabel: (r) => `${str(r.routeName ?? r.routeId)} · ${str(r.startAt).slice(0, 10)}` },
      channel,
      { key: 'calledAt', label: 'Called at', type: 'datetime', required: true },
      { key: 'note', label: 'Note', type: 'textarea' },
    ],
    transitions: { PENDING: [{ to: 'ACCEPTED', label: 'Accepted' }, { to: 'REFUSED', label: 'Refused', reason: true }, { to: 'NO_ANSWER', label: 'No answer' }] },
    locked: ['ACCEPTED', 'REFUSED', 'NO_ANSWER'],
  }),
  defineRegister({
    key: 'coach.drivers', label: 'Drivers', singular: 'Driver', description: 'Licences, medical certificates and driver qualifications.', titleField: 'name', write: 'coach:write',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      employeeField({ key: 'employeeId', label: 'Employee record', hideInTable: true }),
      { key: 'licenceClass', label: 'Licence class', type: 'text', required: true },
      { key: 'licenceExpiresOn', label: 'Licence expires', type: 'date', required: true, expiry: true },
      { key: 'medicalExpiresOn', label: 'Medical expires', type: 'date', expiry: true },
      { key: 'qualifications', label: 'Qualifications', type: 'multi', options: opts('AIR_BRAKE', 'WINTER_DRIVING', 'ACCESSIBLE_SERVICE', 'NIGHT_SERVICE', 'CHARTER') },
      terminalField({ key: 'baseTerminalId', label: 'Base', filter: true }),
    ],
    transitions: activeSwitch,
    kpis: [{ label: 'Active', tone: 'success', count: on('status', 'ACTIVE') }, { label: 'Expiring soon', tone: 'warning', count: expiring('EXPIRING', 'licenceExpiresOn', 'medicalExpiresOn') }, { label: 'Expired', tone: 'danger', count: expiring('EXPIRED', 'licenceExpiresOn', 'medicalExpiresOn') }],
  }),
  defineRegister({
    key: 'coach.routes', label: 'Routes', singular: 'Route', description: 'Routes and the qualifications each one needs.', titleField: 'name', write: 'coach:write',
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'origin', label: 'From', type: 'text', required: true },
      { key: 'destination', label: 'To', type: 'text', required: true },
      { key: 'distanceKm', label: 'Distance (km)', type: 'number', min: 1 },
      { key: 'durationMinutes', label: 'Driving time (min)', type: 'number', min: 1, required: true },
      { key: 'requiredQualifications', label: 'Required qualifications', type: 'multi', options: opts('AIR_BRAKE', 'WINTER_DRIVING', 'ACCESSIBLE_SERVICE', 'NIGHT_SERVICE', 'CHARTER') },
    ],
    transitions: activeSwitch,
  }),
];

// ── Rail safety ─────────────────────────────────────────────────────
export const SAFETY = [
  defineRegister({
    key: 'safety.occurrences', label: 'Occurrences', singular: 'Occurrence', description: 'Hazards, near misses and events reported by staff.', titleField: 'title', write: ['safety:report', 'safety:manage'], defaults: { severity: 'NORMAL' },
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'type', label: 'Type', type: 'select', required: true, filter: true, options: opts('HAZARD', 'NEAR_MISS', 'DERAILMENT', 'COLLISION', 'CROSSING', 'INJURY', 'RULE_VIOLATION', 'OTHER') },
      { key: 'severity', label: 'Severity', type: 'select', required: true, filter: true, options: SEVERITY },
      { key: 'occurredAt', label: 'Occurred at', type: 'datetime', required: true },
      terminalField({ key: 'terminalId', label: 'Terminal' }),
      { key: 'location', label: 'Location', type: 'text', required: true, hint: 'Subdivision and mile, yard track or building' },
      trainField({ key: 'trainId', label: 'Train', hideInTable: true }),
      { key: 'description', label: 'What happened', type: 'textarea', required: true },
      { key: 'immediateAction', label: 'Immediate action taken', type: 'textarea' },
    ],
    transitions: {
      REPORTED: [{ to: 'IN_REVIEW', label: 'Start review', permission: 'safety:manage' }],
      IN_REVIEW: [{ to: 'ESCALATED', label: 'Escalate to incident', reason: true, permission: 'safety:manage' }, { to: 'CLOSED', label: 'Close', reason: true, permission: 'safety:manage' }],
      ESCALATED: [{ to: 'CLOSED', label: 'Close', reason: true, permission: 'safety:manage' }],
    },
    locked: ['ESCALATED', 'CLOSED'],
    kpis: [{ label: 'New', tone: 'warning', count: on('status', 'REPORTED') }, { label: 'In review', tone: 'primary', count: on('status', 'IN_REVIEW') }, { label: 'Critical and open', tone: 'danger', count: (r) => r.filter((x) => x.severity === 'CRITICAL' && x.status !== 'CLOSED').length }],
  }),
  defineRegister({
    key: 'safety.incidents', label: 'Incidents', singular: 'Incident', description: 'Occurrences that need managing until they are closed.', titleField: 'title', write: 'safety:manage', defaults: { severity: 'HIGH' },
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'occurrenceId', label: 'Occurrence', type: 'select', source: 'safety.occurrences.list', noun: 'occurrence' },
      { key: 'classification', label: 'Classification', type: 'select', required: true, filter: true, options: opts('ACCIDENT', 'INCIDENT', 'INJURY', 'ENVIRONMENTAL', 'SECURITY') },
      { key: 'severity', label: 'Severity', type: 'select', required: true, filter: true, options: SEVERITY },
      { key: 'occurredAt', label: 'Occurred at', type: 'datetime', required: true },
      employeeField({ key: 'ownerId', label: 'Owner', required: true }),
      { key: 'reportable', label: 'Reportable to the regulator', type: 'switch' },
      { key: 'description', label: 'Description', type: 'textarea', required: true },
    ],
    transitions: { OPEN: [{ to: 'IN_PROGRESS', label: 'Start work' }, { to: 'CLOSED', label: 'Close', reason: true }], IN_PROGRESS: [{ to: 'CLOSED', label: 'Close', reason: true }], CLOSED: [{ to: 'OPEN', label: 'Reopen', reason: true }] },
    locked: ['CLOSED'],
  }),
  defineRegister({
    key: 'safety.investigations', label: 'Investigations', singular: 'Investigation', description: 'Findings and root cause for an incident.', titleField: 'title', write: 'safety:manage',
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'incidentId', label: 'Incident', type: 'select', required: true, source: 'safety.incidents.list', noun: 'incident' },
      employeeField({ key: 'leadId', label: 'Lead investigator', required: true }),
      { key: 'startedOn', label: 'Started', type: 'date', required: true },
      { key: 'dueOn', label: 'Due', type: 'date', required: true, after: 'startedOn' },
      { key: 'method', label: 'Method', type: 'select', options: opts('FIVE_WHYS', 'FISHBONE', 'FAULT_TREE', 'TIMELINE', 'OTHER') },
      { key: 'findings', label: 'Findings', type: 'textarea' },
      { key: 'rootCause', label: 'Root cause', type: 'textarea' },
    ],
    transitions: {
      OPEN: [{ to: 'IN_PROGRESS', label: 'Start' }],
      IN_PROGRESS: [{ to: 'AWAITING_APPROVAL', label: 'Submit for approval' }],
      AWAITING_APPROVAL: [{ to: 'COMPLETED', label: 'Approve', reason: true }, { to: 'IN_PROGRESS', label: 'Return', reason: true }],
    },
    locked: ['AWAITING_APPROVAL', 'COMPLETED'],
    kpis: [{ label: 'Open', tone: 'primary', count: on('status', 'OPEN', 'IN_PROGRESS') }, { label: 'Awaiting approval', tone: 'warning', count: on('status', 'AWAITING_APPROVAL') }, { label: 'Overdue', tone: 'danger', count: overdue('COMPLETED') }],
  }),
  defineRegister({
    key: 'safety.actions', label: 'Corrective actions', singular: 'Corrective action', description: 'Actions, their owners and the check that they worked.', titleField: 'title', write: 'safety:manage', defaults: { priority: 'NORMAL' },
    fields: [
      { key: 'title', label: 'Action', type: 'text', required: true },
      { key: 'investigationId', label: 'Investigation', type: 'select', source: 'safety.investigations.list', noun: 'investigation' },
      employeeField({ key: 'ownerId', label: 'Owner', required: true }),
      { key: 'priority', label: 'Priority', type: 'select', required: true, filter: true, options: SEVERITY },
      { key: 'dueOn', label: 'Due', type: 'date', required: true },
      { key: 'description', label: 'What must be done', type: 'textarea', required: true },
      { key: 'verification', label: 'How it will be verified', type: 'textarea' },
    ],
    transitions: { OPEN: [{ to: 'IN_PROGRESS', label: 'Start' }], IN_PROGRESS: [{ to: 'COMPLETED', label: 'Mark as done', reason: true }], COMPLETED: [{ to: 'VERIFIED', label: 'Verify', reason: true }, { to: 'IN_PROGRESS', label: 'Return', reason: true }] },
    locked: ['COMPLETED', 'VERIFIED'],
    kpis: [{ label: 'Open', tone: 'primary', count: on('status', 'OPEN', 'IN_PROGRESS') }, { label: 'To verify', tone: 'warning', count: on('status', 'COMPLETED') }, { label: 'Overdue', tone: 'danger', count: overdue('COMPLETED', 'VERIFIED') }, { label: 'Verified', tone: 'success', count: on('status', 'VERIFIED') }],
  }),
];

// ── Regulatory compliance ───────────────────────────────────────────
const ROLES = [{ value: 'EMPLOYEE', label: 'The employee' }, { value: 'SUPERVISOR', label: 'Supervisor' }, { value: 'MANAGER', label: 'Manager' }, { value: 'ADMIN', label: 'System administrator' }];
export const REGULATORY = [
  defineRegister({
    key: 'regulatory.certificates', label: 'Certificates', singular: 'Certificate', description: 'Certificates and approvals of employees and of the organization, with their expiry.', titleField: 'name', write: 'regulatory:write', defaults: { holderType: 'EMPLOYEE' },
    fields: [
      { key: 'name', label: 'Certificate', type: 'text', required: true },
      { key: 'holderType', label: 'Held by', type: 'select', required: true, filter: true, options: opts('EMPLOYEE', 'ORGANIZATION', 'EQUIPMENT') },
      employeeField({ key: 'employeeId', label: 'Employee', requiredWhen: { key: 'holderType', in: ['EMPLOYEE'] } }),
      { key: 'reference', label: 'Certificate number', type: 'text', required: true },
      { key: 'authority', label: 'Issued by', type: 'text', required: true },
      { key: 'issuedOn', label: 'Issued', type: 'date', required: true },
      { key: 'expiresOn', label: 'Expires', type: 'date', after: 'issuedOn', expiry: true, hint: 'Leave empty if it does not expire' },
      { key: 'note', label: 'Note', type: 'textarea' },
    ],
    transitions: {
      PENDING: [{ to: 'VERIFIED', label: 'Verify' }, { to: 'REJECTED', label: 'Reject', reason: true, destructive: true }],
      VERIFIED: [{ to: 'RENEWAL', label: 'Start renewal' }, { to: 'SUSPENDED', label: 'Suspend', reason: true, destructive: true }],
      RENEWAL: [{ to: 'VERIFIED', label: 'Renewed', reason: true }],
      SUSPENDED: [{ to: 'VERIFIED', label: 'Reinstate', reason: true }],
    },
    kpis: [{ label: 'Certificates', count: (r) => r.length }, { label: 'To verify', tone: 'primary', count: on('status', 'PENDING') }, { label: 'Expire within 90 days', tone: 'warning', count: expiring('EXPIRING', 'expiresOn') }, { label: 'Expired', tone: 'danger', count: expiring('EXPIRED', 'expiresOn') }],
  }),
  defineRegister({
    key: 'regulatory.reminders', label: 'Renewal reminders', singular: 'Reminder', description: 'Who is reminded, how, and how long before an expiry date.', titleField: 'name', write: 'regulatory:write', note: 'Reminders are sent by the notification service, not by this page.',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'appliesTo', label: 'Applies to', type: 'select', required: true, filter: true, options: opts('CERTIFICATES', 'QUALIFICATIONS', 'MEDICAL', 'TRAINING') },
      { key: 'daysBefore', label: 'Days before expiry', type: 'number', required: true, min: 1, max: 730 },
      channel,
      { key: 'recipientRole', label: 'Recipient', type: 'select', required: true, options: ROLES },
    ],
    transitions: activeSwitch,
  }),
];

// ── Training ────────────────────────────────────────────────────────
const course = (f: Partial<RegisterField> = {}): RegisterField => ({ key: 'courseId', label: 'Course', type: 'select', required: true, filter: true, source: 'training.courses.list', noun: 'course', optionLabel: (r) => `${str(r.code)} · ${str(r.title)}`, ...f });
export const TRAINING = [
  defineRegister({
    key: 'training.courses', label: 'Courses', singular: 'Course', description: 'Course catalogue and how long each completion stays valid.', titleField: 'title', write: 'training:write',
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true, immutable: true },
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'category', label: 'Category', type: 'select', required: true, filter: true, options: opts('OPERATING_RULES', 'SAFETY', 'EQUIPMENT', 'TERRITORY', 'FIRST_AID', 'SOFTWARE') },
      { key: 'delivery', label: 'Delivery', type: 'select', required: true, options: opts('CLASSROOM', 'ON_THE_JOB', 'ONLINE', 'SIMULATOR') },
      { key: 'durationHours', label: 'Duration (hours)', type: 'number', required: true, min: 0.5 },
      { key: 'validityMonths', label: 'Valid for (months)', type: 'number', min: 1, hint: 'Leave empty if it does not expire' },
      qualificationsField({ key: 'competencies', label: 'Qualifications gained', hideInTable: true }),
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
    transitions: activeSwitch,
  }),
  defineRegister({
    key: 'training.sessions', label: 'Schedule', singular: 'Session', description: 'Planned sessions, instructors and who attends.', titleField: 'title', write: 'training:write',
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      course(),
      terminalField({ key: 'terminalId', label: 'Terminal' }),
      { key: 'instructor', label: 'Instructor', type: 'text', required: true },
      { key: 'startAt', label: 'Starts', type: 'datetime', required: true },
      { key: 'endAt', label: 'Ends', type: 'datetime', required: true, after: 'startAt' },
      { key: 'capacity', label: 'Places', type: 'number', min: 1, required: true },
      employeeField({ key: 'attendees', label: 'Attendees', type: 'multi', hideInTable: true }),
    ],
    transitions: { SCHEDULED: [{ to: 'COMPLETED', label: 'Complete' }, { to: 'CANCELLED', label: 'Cancel session', reason: true, destructive: true }] },
    locked: ['COMPLETED', 'CANCELLED'],
  }),
  defineRegister({
    key: 'training.completions', label: 'Completions', singular: 'Completion', description: 'Results and certificates per employee.', titleField: 'employeeId', write: 'training:write', defaults: { result: 'PASSED' },
    fields: [
      employeeField({ key: 'employeeId', label: 'Employee', required: true }),
      course(),
      { key: 'completedOn', label: 'Completed', type: 'date', required: true },
      { key: 'result', label: 'Result', type: 'select', required: true, filter: true, options: opts('PASSED', 'FAILED', 'ATTENDED') },
      { key: 'score', label: 'Score (%)', type: 'number', min: 0, max: 100 },
      { key: 'expiresOn', label: 'Valid until', type: 'date', after: 'completedOn', expiry: true },
      { key: 'certificateNumber', label: 'Certificate number', type: 'text', hideInTable: true },
    ],
    kpis: [{ label: 'Completions', count: (r) => r.length }, { label: 'Failed', tone: 'danger', count: on('result', 'FAILED') }, { label: 'Renew within 90 days', tone: 'warning', count: expiring('EXPIRING', 'expiresOn') }, { label: 'No longer valid', tone: 'danger', count: expiring('EXPIRED', 'expiresOn') }],
  }),
  defineRegister({
    key: 'training.competencies', label: 'Competencies', singular: 'Competency', description: 'Assessed competencies per employee.', titleField: 'employeeId', write: 'training:write',
    fields: [
      employeeField({ key: 'employeeId', label: 'Employee', required: true }),
      { key: 'competency', label: 'Competency', type: 'text', required: true },
      { key: 'level', label: 'Level', type: 'select', required: true, filter: true, options: opts('TRAINEE', 'SUPERVISED', 'COMPETENT', 'INSTRUCTOR') },
      { key: 'assessedOn', label: 'Assessed', type: 'date', required: true },
      { key: 'assessor', label: 'Assessor', type: 'text', required: true },
      { key: 'expiresOn', label: 'Reassess by', type: 'date', after: 'assessedOn', expiry: true },
      { key: 'note', label: 'Note', type: 'textarea' },
    ],
  }),
  defineRegister({
    key: 'training.requirements', label: 'Recurring requirements', singular: 'Requirement', description: 'Training that must be repeated, by classification.', titleField: 'name', write: 'training:write',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      course(),
      { key: 'crafts', label: 'Classifications', type: 'multi', required: true, options: CRAFTS.map((c) => ({ value: c, label: c })) },
      { key: 'intervalMonths', label: 'Repeat every (months)', type: 'number', required: true, min: 1 },
      { key: 'graceDays', label: 'Grace period (days)', type: 'number', min: 0 },
      { key: 'blocksAssignment', label: 'Overdue training blocks assignment', type: 'switch', hint: 'Applied by the backend when it checks eligibility' },
    ],
    transitions: activeSwitch,
  }),
];

// ── Other workforce groups ──────────────────────────────────────────
const group = (f: Partial<RegisterField> = {}): RegisterField => ({ key: 'groupId', label: 'Group', type: 'select', required: true, filter: true, source: 'groups.groups.list', noun: 'group', ...f });
export const GROUPS = [
  defineRegister({
    key: 'groups.shifts', label: 'Shifts', singular: 'Shift', description: 'Shifts for On-Board Services, Stations, Call Centre and other groups.', titleField: 'position', write: 'groups:write',
    fields: [
      group(),
      { key: 'position', label: 'Position', type: 'text', required: true },
      employeeField({ key: 'employeeId', label: 'Employee', hint: 'Leave empty for an open shift' }),
      { key: 'startAt', label: 'Starts', type: 'datetime', required: true },
      { key: 'endAt', label: 'Ends', type: 'datetime', required: true, after: 'startAt' },
      { key: 'note', label: 'Note', type: 'textarea' },
    ],
    transitions: { PLANNED: [{ to: 'PUBLISHED', label: 'Publish' }, { to: 'CANCELLED', label: 'Cancel shift', reason: true, destructive: true }], PUBLISHED: [{ to: 'COMPLETED', label: 'Complete' }, { to: 'CANCELLED', label: 'Cancel shift', reason: true, destructive: true }] },
    locked: ['COMPLETED', 'CANCELLED'],
    kpis: [{ label: 'Planned', count: on('status', 'PLANNED') }, { label: 'Published', tone: 'success', count: on('status', 'PUBLISHED') }, { label: 'Open shifts', tone: 'danger', count: (r) => r.filter((x) => !x.employeeId && !['CANCELLED', 'COMPLETED'].includes(x.status ?? '')).length }],
  }),
  defineRegister({
    key: 'groups.groups', label: 'Groups', singular: 'Group', description: 'The workforce groups that can be scheduled here.', titleField: 'name', write: 'groups:write',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'kind', label: 'Kind', type: 'select', required: true, filter: true, options: opts('ON_BOARD_SERVICES', 'STATIONS', 'CALL_CENTRE', 'MAINTENANCE', 'OTHER') },
      terminalField({ key: 'terminalId', label: 'Terminal' }),
      { key: 'contactEmail', label: 'Contact email', type: 'text', email: true },
      { key: 'positions', label: 'Positions', type: 'text', hint: 'Separated by commas' },
      { key: 'minimumStaff', label: 'Minimum staff per shift', type: 'number', min: 0 },
    ],
    transitions: activeSwitch,
  }),
];

// ── Advanced analytics ──────────────────────────────────────────────
export const SCENARIOS = defineRegister({
  key: 'analytics.scenarios', label: 'Planning scenarios', singular: 'Scenario', description: 'What-if plans. The backend works out the staffing result after a scenario is saved.', titleField: 'name', write: 'analytics:plan',
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true },
    terminalField({ key: 'terminalId', label: 'Terminal' }),
    { key: 'craft', label: 'Classification', type: 'select', options: CRAFTS.map((c) => ({ value: c, label: c })) },
    { key: 'from', label: 'From', type: 'date', required: true },
    { key: 'to', label: 'To', type: 'date', required: true, after: 'from' },
    { key: 'demandChangePercent', label: 'Change in demand (%)', type: 'number', required: true, min: -100, max: 500 },
    { key: 'headcountChange', label: 'Change in headcount', type: 'number', required: true, min: -1000, max: 1000 },
    { key: 'resultRequired', label: 'Crew required', type: 'number', readOnly: true },
    { key: 'resultAvailable', label: 'Crew available', type: 'number', readOnly: true },
    { key: 'resultShortage', label: 'Short', type: 'number', readOnly: true },
    { key: 'note', label: 'Assumptions', type: 'textarea' },
  ],
  transitions: { DRAFT: [{ to: 'QUEUED', label: 'Calculate' }], COMPLETED: [{ to: 'QUEUED', label: 'Calculate again' }] },
  locked: ['QUEUED'],
});
