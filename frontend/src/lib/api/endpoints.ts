/**
 * Endpoint registry — single source of truth for every backend call the frontend makes.
 *
 *  status 'available' → present in the backend "Crew Rail API" Postman collection.
 *  status 'proposed'  → required by the UI but not provided by the backend. The path is only a
 *                        suggestion: the client refuses to call it and the UI disables the action.
 *
 * `npm run docs:api` regenerates API_ENDPOINT_MAPPING.md, MISSING_BACKEND_APIS.md and
 * API_REQUIREMENTS.md from this file.
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type EndpointStatus = 'available' | 'proposed';

export interface EndpointDef {
  method: HttpMethod;
  path: string;
  status: EndpointStatus;
  module: string;
  summary: string;
  permission: string;
  request?: string;
  response?: string;
  idempotent?: boolean;
  notes?: string;
  /** Part of an earlier backend collection and absent from the current one. Kept because screens still use it. */
  earlierContract?: boolean;
}

const A = 'available' as const;
const P = 'proposed' as const;

function ep(module: string, method: HttpMethod, path: string, status: EndpointStatus, permission: string, summary: string, extra: Partial<EndpointDef> = {}): EndpointDef {
  return { module, method, path, status, permission, summary, ...extra };
}

type RegisterEndpoints<K extends string> = Record<`${K}.list` | `${K}.create` | `${K}.update` | `${K}.transition`, EndpointDef>;

/** The four calls of a record register (features/register). None exists in the backend yet. */
function reg<K extends string>(key: K, module: string, path: string, read: string, write: string, noun: string, fields: string): RegisterEndpoints<K> {
  const record = `{ id, status, ${fields}, history?: { at, actor, action, note }[] }`;
  return {
    [`${key}.list`]: ep(module, 'GET', path, P, read, `List ${noun}s`, { response: `${record}[]` }),
    [`${key}.create`]: ep(module, 'POST', path, P, write, `Add ${noun}`, { request: `{ ${fields} }`, response: record, idempotent: true }),
    [`${key}.update`]: ep(module, 'PUT', `${path}/:id`, P, write, `Change ${noun}`, { request: `{ ${fields} }`, response: record }),
    [`${key}.transition`]: ep(module, 'POST', `${path}/:id/status`, P, write, `Change status of ${noun}`, { request: '{ status, reason? }', response: record }),
  } as RegisterEndpoints<K>;
}

export const endpoints = {
  // ── Session / shell ──────────────────────────────────────────────
  'auth.devLogin': ep('Auth', 'POST', '/v1/auth/dev-login', A, 'public', 'Development sign-in', { request: '{ username, name, roles: [RoleKey] }', response: '{ accessToken } (confirmed by the collection test script; other fields unknown)', notes: 'Development/test environments only. Never sent with a bearer token.' }),
  'auth.me': ep('Auth', 'GET', '/v1/auth/me', A, 'authenticated', 'Signed-in user, roles and dashboards', { response: 'No example in the collection. The UI reads id/username/name and roles.', notes: 'The only source of roles. Accepted values: SYSTEM_ADMIN (or ADMIN), DISPATCHER, SCHEDULER, SUPERVISOR, MANAGER, EMPLOYEE.' }),
  'auth.permissions': ep('Auth', 'GET', '/v1/auth/permissions', A, 'authenticated', 'Permissions of the signed-in user', { response: '{ roles, permissions: string[], dashboards }', notes: 'Called only when GET /v1/auth/me returns no permissions.' }),
  'auth.roles': ep('Auth', 'GET', '/v1/auth/roles', A, 'public', 'All roles and dashboards', { response: 'No example in the collection' }),

  'search.global': ep('Session', 'GET', '/v1/search', P, 'authenticated', 'Global search across employees, trains, vacancies, boards', { request: '?q=string&limit=number', response: '{ results: { type, id, label, sublabel, href }[] }' }),
  'notifications.list': ep('Notifications, Continuity & Privacy', 'GET', '/v1/notifications', A, 'authenticated', 'List Notifications'),
  'notifications.markRead': ep('Session', 'POST', '/v1/notifications/read', P, 'authenticated', 'Mark notifications as read', { request: '{ ids: string[] | "ALL" }' }),
  'activity.list': ep('Session', 'GET', '/v1/activity', P, 'dashboard:view', 'Recent operational activity', { request: '?terminalId&limit', response: 'ActivityItem[]' }),
  'events.stream': ep('Session', 'GET', '/v1/events', P, 'authenticated', 'Server-Sent Events stream (vacancy.*, call.*, board.*, compliance.*)', { response: 'text/event-stream; event: <topic>, data: JSON', notes: 'Until available the UI falls back to polling.' }),

  // ── Employees ────────────────────────────────────────────────────
  'employees.list': ep('Employees', 'GET', '/api/employees', A, 'employees:read', 'List employees', { response: 'Employee[]', notes: 'Postman has no pagination/filter params; UI paginates client-side until server-side pagination is added.' }),
  'employees.create': ep('Employees', 'POST', '/api/employees', A, 'employees:write', 'Create employee', { request: '{ number, name, craft, seniorityDate, seniorityRank, qualifications[] }', response: 'Employee' }),
  'employees.get': ep('Employees', 'GET', '/api/employees/:id', A, 'employees:read', 'Get employee by id', { response: 'Employee' }),
  'employees.update': ep('Employees', 'PUT', '/api/employees/:id', A, 'employees:write', 'Update employee profile', { request: '{ name, craft, status, homeTerminalId, restrictions: string, contactPreferences: "SMS,EMAIL" }', response: 'Employee' }),
  'employees.updateSeniority': ep('Employees', 'PUT', '/api/employees/:id/seniority', A, 'seniority:write', 'Update seniority date / rank', { request: '{ seniorityDate, seniorityRank }', response: 'Employee' }),
  'employees.updateQualifications': ep('Employees', 'PUT', '/api/employees/:id/qualifications', A, 'qualifications:write', 'Replace qualification codes', { request: '{ qualifications: string[] }', response: 'Employee' }),
  'employees.history': ep('Employees', 'GET', '/api/employees/:id/history', A, 'employees:read', 'Employee change history', { response: 'No example in the collection' }),
  'employees.assignments': ep('Employees', 'GET', '/v1/employees/:id/assignments', P, 'employees:read', 'Assignments for an employee', { response: 'Assignment[]' }),
  'employees.attendance': ep('Employees', 'GET', '/v1/employees/:id/attendance', P, 'attendance:read', 'Attendance records for an employee', { response: 'AttendanceRecord[]' }),
  'employees.leave': ep('Employees', 'GET', '/v1/employees/:id/leave-requests', P, 'leave:read', 'Leave requests for an employee', { response: 'LeaveRequest[]' }),
  'employees.boards': ep('Employees', 'GET', '/v1/employees/:id/boards', P, 'boards:read', 'Boards the employee belongs to', { response: '{ boardId, boardName, position, type }[]' }),

  // ── Master data ──────────────────────────────────────────────────
  'terminals.list': ep('Master data', 'GET', '/v1/terminals', A, 'masterdata:read', 'List terminals', { response: 'Terminal[]' }),
  'terminals.create': ep('Master data', 'POST', '/v1/terminals', A, 'masterdata:write', 'Create terminal', { request: '{ code, name }', response: 'Terminal' }),
  'terminals.update': ep('Master data', 'PUT', '/v1/terminals/:id', A, 'masterdata:write', 'Update terminal', { request: '{ code, name }', response: 'Terminal' }),
  'yards.list': ep('Master data', 'GET', '/v1/yards', A, 'masterdata:read', 'List yards', { response: 'Yard[]' }),
  'yards.create': ep('Master data', 'POST', '/v1/yards', A, 'masterdata:write', 'Create yard', { request: '{ code, name, terminalId }', response: 'Yard' }),
  'yards.update': ep('Master data', 'PUT', '/v1/yards/:id', P, 'masterdata:write', 'Update yard', { request: 'Partial<Yard>', response: 'Yard' }),
  'trains.list': ep('Master data', 'GET', '/v1/trains', A, 'masterdata:read', 'List trains', { response: 'Train[]' }),
  'trains.create': ep('Master data', 'POST', '/v1/trains', A, 'masterdata:write', 'Create train', { request: '{ number, symbol, name, originTerminalId, destinationTerminalId, status }', response: 'Train' }),
  'trains.update': ep('Master data', 'PUT', '/v1/trains/:id', P, 'masterdata:write', 'Update train incl. delay / cancellation', { request: 'Partial<Train>', response: 'Train' }),
  'jobs.list': ep('Master data', 'GET', '/v1/jobs', A, 'masterdata:read', 'List jobs', { response: 'Job[]' }),
  'jobs.create': ep('Master data', 'POST', '/v1/jobs', A, 'masterdata:write', 'Create job', { request: '{ code, name, craft, terminalId, requiredQualifications[] }', response: 'Job' }),
  'jobs.update': ep('Master data', 'PUT', '/v1/jobs/:id', P, 'masterdata:write', 'Update job', { request: 'Partial<Job>', response: 'Job' }),
  'positions.list': ep('Master data', 'GET', '/v1/positions', P, 'masterdata:read', 'List positions', { response: 'Position[]' }),
  'positions.create': ep('Master data', 'POST', '/v1/positions', P, 'masterdata:write', 'Create position', { request: 'Omit<Position,"id">', response: 'Position' }),
  'positions.update': ep('Master data', 'PUT', '/v1/positions/:id', P, 'masterdata:write', 'Update position', { request: 'Partial<Position>', response: 'Position' }),
  'assignmentTypes.list': ep('Master data', 'GET', '/v1/assignment-types', A, 'masterdata:read', 'List assignment types', { response: 'AssignmentType[]' }),
  'assignmentTypes.create': ep('Master data', 'POST', '/v1/assignment-types', A, 'masterdata:write', 'Create assignment type', { request: '{ code, name, countsAsDuty }', response: 'AssignmentType' }),
  'assignmentTypes.update': ep('Master data', 'PUT', '/v1/assignment-types/:id', P, 'masterdata:write', 'Update assignment type', { request: 'Partial<AssignmentType>', response: 'AssignmentType' }),

  // ── Boards ───────────────────────────────────────────────────────
  'boards.list': ep('Crew boards', 'GET', '/v1/boards', A, 'boards:read', 'List boards', { response: 'Board[]', notes: 'No filters in the collection; the UI filters by terminal and type.' }),
  'boards.create': ep('Crew boards', 'POST', '/v1/boards', A, 'boards:write', 'Create board', { request: '{ name, terminalId, ordering: FIFO|SENIORITY|ROTATION }', response: 'Board' }),
  'boards.get': ep('Crew boards', 'GET', '/v1/boards/:id', A, 'boards:read', 'Get board with ordered members', { response: 'Board (members ordered by backend)' }),
  'boards.update': ep('Crew boards', 'PUT', '/v1/boards/:id', A, 'boards:write', 'Update board configuration', { request: '{ name, terminalId, ordering }', response: 'Board' }),
  'boards.addMember': ep('Crew boards', 'PUT', '/v1/boards/:id/members/:employeeId', A, 'boards:write', 'Add employee to board', { response: 'Board' }),
  'boards.removeMember': ep('Crew boards', 'DELETE', '/v1/boards/:id/members/:employeeId', A, 'boards:write', 'Remove employee from board', { response: 'Board' }),
  'boards.history': ep('Crew boards', 'GET', '/v1/boards/:id/history', P, 'boards:read', 'Board ordering history', { response: 'BoardHistoryEntry[]' }),
  'boards.snapshot': ep('Crew boards', 'GET', '/v1/boards/:id/snapshot', P, 'boards:read', 'Historical board state at a timestamp', { request: '?at=ISO', response: 'Board' }),

  // ── Seniority & qualifications ───────────────────────────────────
  'seniority.roster': ep('Seniority', 'GET', '/v1/seniority/roster', P, 'seniority:read', 'Seniority roster', { request: '?district&terminalId&craft&asOf', response: 'SeniorityEntry[]' }),
  'seniority.districts': ep('Seniority', 'GET', '/v1/seniority/districts', P, 'seniority:read', 'Seniority districts', { response: '{ code, name, terminals: string[] }[]' }),
  'seniority.tieBreakers': ep('Seniority', 'GET', '/v1/seniority/tie-breakers', P, 'seniority:read', 'Tie-breaker configuration', { response: 'TieBreakerRule[]' }),
  'seniority.updateTieBreakers': ep('Seniority', 'PUT', '/v1/seniority/tie-breakers', P, 'seniority:write', 'Update tie-breaker configuration', { request: 'TieBreakerRule[]' }),
  'qualifications.catalogue': ep('Qualifications', 'GET', '/v1/qualifications', P, 'qualifications:read', 'Qualification catalogue', { response: 'QualificationDef[]' }),
  'qualifications.createDef': ep('Qualifications', 'POST', '/v1/qualifications', P, 'qualifications:write', 'Add catalogue entry', { request: 'QualificationDef', response: 'QualificationDef' }),
  'qualifications.records': ep('Qualifications', 'GET', '/v1/qualification-records', P, 'qualifications:read', 'Employee qualification records with expiry', { request: '?employeeId&expiringWithinDays&kind', response: 'EmployeeQualification[] (sensitive records redacted unless qualifications:sensitive)' }),
  'qualifications.uploadEvidence': ep('Qualifications', 'POST', '/v1/qualification-records/:id/evidence', P, 'qualifications:write', 'Upload evidence document', { request: 'multipart/form-data file', response: 'EmployeeQualification' }),
  'qualifications.verify': ep('Qualifications', 'POST', '/v1/qualification-records/:id/verify', P, 'qualifications:verify', 'Verify / reject record', { request: '{ verification: VERIFIED|REJECTED, note }', response: 'EmployeeQualification' }),

  // ── Scheduling ───────────────────────────────────────────────────
  'schedule.list': ep('Scheduling', 'GET', '/v1/assignments', A, 'schedule:read', 'List assignments', { response: 'Assignment[]', notes: 'No filters in the collection; the UI filters by date, terminal and employee.' }),
  'schedule.create': ep('Scheduling', 'POST', '/v1/assignments', A, 'schedule:write', 'Create assignment', { request: '{ employeeId, jobId, trainId, boardId, kind, startAt, endAt }', response: 'Assignment' }),
  'schedule.update': ep('Scheduling', 'PUT', '/v1/assignments/:id', P, 'schedule:write', 'Modify / move assignment', { request: 'Partial<Assignment>', response: 'Assignment' }),
  'schedule.cancel': ep('Scheduling', 'POST', '/v1/assignments/:id/cancel', A, 'schedule:write', 'Cancel assignment', { notes: 'No request body.' }),
  'schedule.validate': ep('Scheduling', 'POST', '/v1/assignments/validate', A, 'schedule:read', 'Validate an assignment before it is created', { request: '{ employeeId, jobId, trainId, boardId, kind, startAt, endAt }', response: 'No example in the collection. Without an explicit verdict the UI does not allow the assignment.' }),
  'schedule.replacement': ep('Scheduling', 'POST', '/v1/assignments/:id/replacement-request', P, 'schedule:write', 'Request replacement → creates vacancy', { request: '{ reason }', response: 'Vacancy' }),
  'schedule.templates': ep('Operational Events, Templates & Mileage', 'GET', '/v1/schedule-templates', A, 'schedule:read', 'List Schedule Templates'),
  'schedule.createTemplate': ep('Operational Events, Templates & Mileage', 'POST', '/v1/schedule-templates', A, 'schedule:write', 'Create Schedule Template', { request: 'code, name, craft, terminalId, boardId, jobId, daysOfWeek, startTimeLocal, durationMinutes, timezone' }),
  'schedule.applyTemplate': ep('Scheduling', 'POST', '/v1/schedule-templates/:id/apply', P, 'schedule:write', 'Generate assignments from template', { request: '{ from, to }', response: '{ created: number, conflicts: string[] }' }),

  // ── Vacancies ────────────────────────────────────────────────────
  'vacancies.listOpen': ep('Vacancies', 'GET', '/v1/vacancies', A, 'vacancies:read', 'List open vacancies', { response: 'Vacancy[]' }),
  'vacancies.create': ep('Vacancies', 'POST', '/v1/vacancies', A, 'vacancies:write', 'Create vacancy', { request: '{ jobId, boardId, startAt, expectedMinutes, requiredQualifications[] }', response: 'Vacancy' }),
  'vacancies.eligibleCrew': ep('Vacancies', 'GET', '/v1/vacancies/:id/eligible-crew', A, 'vacancies:read', 'Backend-ranked eligible crew with exclusion reasons', { response: 'EligibleCandidate[]' }),
  'vacancies.all': ep('Vacancies', 'GET', '/v1/vacancies/search', A, 'vacancies:read', 'Search vacancies', { response: 'Vacancy[]', notes: 'No filters in the collection; the UI filters by status, terminal and priority.' }),
  'vacancies.get': ep('Vacancies', 'GET', '/v1/vacancies/:id', A, 'vacancies:read', 'Vacancy detail', { response: 'Vacancy' }),
  'vacancies.history': ep('Vacancies', 'GET', '/v1/vacancies/:id/history', P, 'vacancies:read', 'Vacancy event history', { response: 'AuditEvent[]' }),
  'vacancies.cancel': ep('Vacancies', 'POST', '/v1/vacancies/:id/cancel', A, 'vacancies:write', 'Cancel vacancy', { notes: 'No request body.' }),
  'vacancies.escalate': ep('Vacancies', 'POST', '/v1/vacancies/:id/escalate', A, 'vacancies:write', 'Escalate vacancy', { notes: 'No request body.' }),

  // ── Calling ──────────────────────────────────────────────────────
  'calls.start': ep('Calling', 'POST', '/v1/calls', A, 'calls:initiate', 'Start crew call (backend sequences candidates & sends messages)', { request: '{ vacancyId, mode } (only AUTO is shown in the collection)', response: 'Call', idempotent: true }),
  'calls.get': ep('Calling', 'GET', '/v1/calls/:id', A, 'calls:read', 'Get call with attempts', { response: 'Call' }),
  'calls.recordOutcome': ep('Calling', 'POST', '/v1/calls/:id/attempts/:attemptId/outcome', A, 'calls:record', 'Record attempt outcome', { request: '{ outcome: ACCEPTED|REFUSED|NO_ANSWER|UNAVAILABLE|INVALID_NUMBER|ACKNOWLEDGED, note }', response: 'Call' }),
  'calls.requestOverride': ep('Calling', 'POST', '/v1/calls/:id/override', A, 'calls:override:request', 'Request override for a specific employee', { request: '{ employeeId, reasonCode, note }', response: 'OverrideRequest' }),
  'calls.approveOverride': ep('Calling', 'POST', '/v1/calls/overrides/:id/approve', A, 'calls:override:approve', 'Approve override (backend refuses hard-stop overrides)', { response: 'OverrideRequest' }),
  'calls.list': ep('Calling', 'GET', '/v1/calls', P, 'calls:read', 'Active and recent calls', { request: '?status&from&to', response: 'Call[]' }),
  'calls.cancel': ep('Calling', 'POST', '/v1/calls/:id/cancel', P, 'calls:initiate', 'Cancel an in-progress call', { request: '{ reason }' }),
  'calls.overrides': ep('Calling', 'GET', '/v1/calls/overrides', A, 'calls:read', 'Pending override requests', { response: 'OverrideRequest[]' }),
  'calls.advance': ep('Calling', 'POST', '/v1/calls/:id/advance', P, 'calls:initiate', 'Supervised mode: approve contacting next candidate', { response: 'Call' }),

  // ── Duty & rest ──────────────────────────────────────────────────
  'dutyRest.recordTime': ep('Duty & rest', 'POST', '/v1/time-records', A, 'time:write', 'Record on/off duty time', { request: '{ employeeId, onDuty, offDuty }', response: 'TimeRecord' }),
  'dutyRest.status': ep('Duty & rest', 'GET', '/v1/employees/:id/duty-rest', A, 'dutyrest:read', 'Backend-calculated duty/rest status', { response: 'DutyRestStatus' }),
  'dutyRest.projection': ep('Duty & rest', 'GET', '/v1/employees/:id/duty-rest/projection', A, 'dutyrest:read', 'Project status for a prospective assignment', { request: '?start=ISO&minutes=number', response: 'DutyProjection' }),
  'dutyRest.overview': ep('Duty & rest', 'GET', '/v1/duty-rest', P, 'dutyrest:read', 'Compliance overview for many employees', { request: '?terminalId&state', response: 'DutyRestStatus[]' }),

  // ── Rules ────────────────────────────────────────────────────────
  'rules.active': ep('Rules', 'GET', '/v1/rules', A, 'rules:read', 'Active rules on a date', { request: '?date=yyyy-MM-dd', response: 'Rule[]' }),
  'rules.draft': ep('Rules', 'POST', '/v1/rules', A, 'rules:write', 'Create draft rule', { request: '{ type, scope, condition: object, outcome, effectiveFrom, effectiveTo }', response: 'Rule' }),
  'rules.simulate': ep('Rules', 'POST', '/v1/rules/:id/simulate', A, 'rules:simulate', 'Simulate rule over historical period', { request: '{ from, to }', response: 'RuleSimulation' }),
  'rules.approve': ep('Rules', 'POST', '/v1/rules/:id/approve', A, 'rules:approve', 'Approve rule', { response: 'Rule' }),
  'rules.all': ep('Rules', 'GET', '/v1/rules/catalog', A, 'rules:read', 'Rule catalogue', { response: 'Rule[]', notes: 'No filters in the collection.' }),
  'rules.get': ep('Rules', 'GET', '/v1/rules/:id', P, 'rules:read', 'Rule detail', { response: 'Rule' }),
  'rules.update': ep('Rules', 'PUT', '/v1/rules/:id', P, 'rules:write', 'Edit draft (creates new version)', { request: 'Partial<Rule>', response: 'Rule' }),
  'rules.versions': ep('Rules', 'GET', '/v1/rules/:id/versions', P, 'rules:read', 'Version history', { response: 'Rule[]' }),
  'rules.schedule': ep('Rules', 'POST', '/v1/rules/:id/schedule', A, 'rules:approve', 'Schedule activation', { request: '{ effectiveFrom: yyyy-MM-dd }', response: 'Rule' }),
  'rules.schema': ep('Rules', 'GET', '/v1/rules/schema', A, 'rules:read', 'Rule schema', { response: 'No example in the collection. Used for suggestions only when it lists rule types.' }),

  // ── Leave & vacation ─────────────────────────────────────────────
  'leave.pending': ep('Leave', 'GET', '/v1/leave-requests', A, 'leave:read', 'Pending leave requests', { response: 'LeaveRequest[]' }),
  'leave.decide': ep('Leave', 'POST', '/v1/leave-requests/:id/decision', A, 'leave:approve', 'Approve / deny leave', { request: '{ approved: boolean, note }', response: 'LeaveRequest' }),
  'leave.history': ep('Leave', 'GET', '/v1/leave-requests/history', A, 'leave:read', 'Leave history', { response: 'LeaveRequest[]' }),
  'leave.calendar': ep('Leave', 'GET', '/v1/leave-calendar', P, 'leave:read', 'Approved absences for calendar', { request: '?from&to&terminalId', response: 'LeaveRequest[]' }),
  'leave.availability': ep('Leave', 'GET', '/v1/availability', P, 'leave:read', 'Availability summary by day', { request: '?from&to&terminalId', response: '{ date, available, onLeave, bookedOff, limit }[]' }),
  'vacation.previewRun': ep('Vacation', 'POST', '/v1/vacation-runs', A, 'vacation:admin', 'Run vacation allocation preview', { request: '{ craft, terminalId, year }', response: 'VacationRun' }),
  'vacation.publishRun': ep('Vacation', 'POST', '/v1/vacation-runs/:id/publish', A, 'vacation:publish', 'Publish vacation run', { response: 'VacationRun' }),
  'vacation.runs': ep('Bidding, Vacation & Integration', 'GET', '/v1/vacation-runs', A, 'vacation:admin', 'List Vacation Runs'),
  'vacation.reverse': ep('Vacation', 'POST', '/v1/vacation-runs/:id/reverse', P, 'vacation:publish', 'Reverse unpublished run', { request: '{ reason }' }),
  'vacation.allocate': ep('Vacation', 'PUT', '/v1/vacation-runs/:id/allocations/:employeeId', P, 'vacation:admin', 'Manual allocation override (pre-publication)', { request: '{ weeks: {start,end}[], reason }', response: 'VacationRun' }),
  'vacation.settings': ep('Vacation', 'GET', '/v1/vacation/settings', P, 'vacation:admin', 'Entitlements, periods, concurrency limits', { response: '{ entitlements: {yearsService, weeks}[], periods: {name,start,end,maxConcurrent}[], autoAllocate: boolean }' }),
  'vacation.updateSettings': ep('Vacation', 'PUT', '/v1/vacation/settings', P, 'vacation:admin', 'Update vacation settings'),
  'vacation.preferences': ep('Vacation', 'GET', '/v1/vacation/preferences', P, 'vacation:admin', 'All employee preferences', { request: '?year&craft&terminalId' }),

  // ── Attendance / mileage / overtime ──────────────────────────────
  'attendance.list': ep('Attendance & Time Corrections', 'GET', '/v1/attendance', A, 'attendance:read', 'List Attendance', { request: '?from&to' }),
  'attendance.manual': ep('Attendance & Time Corrections', 'POST', '/v1/attendance/manual', A, 'attendance:write', 'Record Attendance (Manual)', { request: 'employeeId, workDate, clockInAt, clockOutAt, status, miles, notes' }),
  'attendance.corrections': ep('Attendance & Time Corrections', 'GET', '/v1/time-corrections', A, 'attendance:read', 'List Time Corrections'),
  'attendance.requestCorrection': ep('Attendance & Time Corrections', 'POST', '/v1/time-corrections', A, 'attendance:write', 'Request Time Correction', { request: 'employeeId, requestedStartAt, requestedEndAt, reason' }),
  'attendance.decide': ep('Attendance', 'POST', '/v1/time-approvals/:id/decision', P, 'attendance:approve', 'Approve / deny time, mileage, overtime or correction', { request: '{ approved, note, kind }' }),
  'mileage.list': ep('Operational Events, Templates & Mileage', 'GET', '/v1/mileage', A, 'attendance:read', 'List Mileage Ledger', { request: '?from&to' }),
  'overtime.list': ep('Attendance', 'GET', '/v1/overtime', P, 'attendance:read', 'Overtime records', { response: 'OvertimeRecord[]' }),
  'equalization.summary': ep('Operational Events, Templates & Mileage', 'GET', '/v1/mileage/equalization', A, 'attendance:read', 'Mileage Equalization', { request: '?from&to' }),
  'payroll.export': ep('Attendance', 'GET', '/v1/integration/payroll-export', A, 'payroll:export', 'Payroll events for a period (preview / export)', { request: '?from=yyyy-MM-dd&to=yyyy-MM-dd', response: 'PayrollEvent[]' }),
  'payroll.batches': ep('Attendance', 'GET', '/v1/integration/payroll-export/batches', P, 'payroll:export', 'Payroll export batch status', { response: 'PayrollExportBatch[]' }),

  // ── Bidding ──────────────────────────────────────────────────────
  'bidding.open': ep('Bidding', 'POST', '/v1/bid-cycles', A, 'bidding:admin', 'Open bid cycle', { request: '{ jobIds[], opens, closes }', response: 'BidCycle' }),
  'bidding.preview': ep('Bidding', 'POST', '/v1/bid-cycles/:id/award-preview', A, 'bidding:admin', 'Batch award preview with explanations', { response: 'BidAward[]' }),
  'bidding.publish': ep('Bidding', 'POST', '/v1/bid-cycles/:id/publish', A, 'bidding:publish', 'Publish awards', { response: 'BidCycle' }),
  'bidding.cycles': ep('Bidding, Vacation & Integration', 'GET', '/v1/bid-cycles', A, 'bidding:read', 'List Bid Cycles'),
  'bidding.get': ep('Bidding, Vacation & Integration', 'GET', '/v1/bid-cycles/:id', A, 'bidding:read', 'Get Bid Cycle'),
  'bidding.bids': ep('Bidding', 'GET', '/v1/bid-cycles/:id/bids', P, 'bidding:admin', 'Submitted bids', { response: '{ employeeId, employeeName, seniorityRank, rankedJobIds[], submittedAt, revisions }[]' }),
  'bidding.awards': ep('Bidding', 'GET', '/v1/bid-cycles/:id/awards', P, 'bidding:read', 'Published awards', { response: 'BidAward[]' }),

  // ── Self-service ─────────────────────────────────────────────────
  'me.schedule': ep('Self-service', 'GET', '/v1/me/schedule', A, 'self:read', 'My schedule', { response: 'ScheduleItem[]' }),
  'me.requestLeave': ep('Self-service', 'POST', '/v1/me/leave-requests', A, 'self:write', 'Request leave / book-off / rest', { request: '{ type, from, to }', response: 'LeaveRequest' }),
  'me.submitBid': ep('Self-service', 'PUT', '/v1/me/bids/:cycleId', A, 'self:write', 'Submit / revise ranked bid', { request: '{ rankedJobIds: string[] }', earlierContract: true }),
  'me.ackNotice': ep('Self-service', 'POST', '/v1/me/notices/:id/acknowledge', A, 'self:write', 'Acknowledge notice', { earlierContract: true }),
  'me.leaveRequests': ep('Self-service', 'GET', '/v1/me/leave-requests', A, 'self:read', 'My leave requests', { response: 'LeaveRequest[]' }),
  'me.cancelLeave': ep('Self-service', 'POST', '/v1/me/leave-requests/:id/cancel', A, 'self:write', 'Cancel my leave request', { notes: 'No request body.' }),
  'me.balances': ep('Self-service', 'GET', '/v1/me/leave-balances', P, 'self:read', 'My leave balances', { response: 'LeaveBalance[]' }),
  'me.notices': ep('Notifications, Continuity & Privacy', 'GET', '/v1/me/notices', A, 'self:read', 'My Notices (Self Service)'),
  'me.profile': ep('Self-service', 'GET', '/v1/me/profile', A, 'self:read', 'My profile', { response: 'Employee' }),
  'me.updateContact': ep('Self-service', 'PUT', '/v1/me/contact-preferences', A, 'self:write', 'Update contact preferences', { request: '{ contactPreferences: "SMS,VOICE" }' }),
  'me.dutyRest': ep('Self-service', 'GET', '/v1/me/duty-rest', A, 'self:read', 'My duty/rest status', { response: 'DutyRestStatus' }),
  'me.board': ep('Notifications, Continuity & Privacy', 'GET', '/v1/me/board-position', A, 'self:read', 'My Board Position (Self Service)'),
  'me.calls': ep('Self-service', 'GET', '/v1/me/calls', P, 'self:read', 'My pending / recent call-outs', { response: '{ attemptId, callId, vacancyLabel, startAt, expiresAt, status, outcome }[]' }),
  'me.respondCall': ep('Self-service', 'POST', '/v1/me/calls/:attemptId/response', P, 'self:write', 'Accept / refuse call-out', { request: '{ outcome: ACCEPTED|REFUSED|UNAVAILABLE, note }' }),
  'me.bids': ep('Self-service', 'GET', '/v1/me/bids', P, 'self:read', 'Open cycles and my submitted bids', { response: '{ cycle: BidCycle, jobs: Job[], rankedJobIds: string[], award?: BidAward }[]' }),
  'me.vacationPrefs': ep('Self-service', 'GET', '/v1/me/vacation-preferences', P, 'self:read', 'My vacation preferences', { response: '{ year, choices: { start, end }[] }' }),
  'me.updateVacationPrefs': ep('Self-service', 'PUT', '/v1/me/vacation-preferences', P, 'self:write', 'Update vacation preferences'),

  // ── Approvals ────────────────────────────────────────────────────
  'approvals.list': ep('Approvals', 'GET', '/v1/approvals', P, 'approvals:read', 'Unified approval queue', { request: '?kind&status', response: 'ApprovalItem[]' }),
  'approvals.decide': ep('Approvals', 'POST', '/v1/approvals/:id/decision', P, 'approvals:decide', 'Approve / reject / escalate (multi-level)', { request: '{ decision: APPROVE|REJECT|ESCALATE, reasonCode, explanation }', response: 'ApprovalItem' }),

  // ── Reports ──────────────────────────────────────────────────────
  'reports.dashboard': ep('Reports', 'GET', '/v1/reports/dashboard', A, 'dashboard:view', 'Operational dashboard metrics', { response: 'DashboardReport', notes: 'The collection defines no date or terminal filters.' }),
  'reports.callLogCsv': ep('Reports', 'GET', '/v1/reports/call-log.csv', A, 'reports:export', 'Call log CSV export', { request: '?from=ISO&to=ISO', response: 'text/csv' }),
  'reports.analytics': ep('Reports', 'GET', '/v1/reports/analytics', P, 'reports:read', 'Management analytics series', { request: '?from&to&terminalId' }),
  'reports.run': ep('Notifications, Continuity & Privacy', 'POST', '/v1/reports/query', A, 'reports:read', 'Ad Hoc Report Query', { request: 'dataset, status, limit' }),
  'reports.saved': ep('Reports', 'GET', '/v1/reports/saved', P, 'reports:read', 'Saved reports', { response: 'SavedReport[]' }),
  'reports.save': ep('Reports', 'POST', '/v1/reports/saved', P, 'reports:write', 'Save / schedule report', { request: 'SavedReport' }),
  'reports.export': ep('Reports', 'POST', '/v1/reports/export', P, 'reports:export', 'Server-side export (XLSX / PDF / CSV)', { request: '{ definition, format }', response: 'binary file' }),

  // ── Audit ────────────────────────────────────────────────────────
  'audit.search': ep('Audit', 'GET', '/v1/audit', A, 'audit:read', 'Search audit events (read-only)', { request: '?from=ISO&to=ISO', response: 'AuditEvent[]' }),

  // ── Administration ───────────────────────────────────────────────
  'admin.users': ep('Administration', 'GET', '/v1/admin/users', P, 'admin:users', 'Users', { response: 'AppUser[]' }),
  'admin.updateUser': ep('Administration', 'PUT', '/v1/admin/users/:id', P, 'admin:users', 'Update roles / terminals / status', { request: 'Partial<AppUser>' }),
  'admin.inviteUser': ep('Administration', 'POST', '/v1/admin/users', P, 'admin:users', 'Provision user (Entra ID object id)', { request: '{ email, roles, terminals }' }),
  'admin.roles': ep('Administration', 'GET', '/v1/admin/roles', P, 'admin:roles', 'Roles and permissions', { response: 'RoleDef[]' }),
  'admin.updateRole': ep('Administration', 'PUT', '/v1/admin/roles/:key', P, 'admin:roles', 'Update role permissions', { request: '{ permissions: string[] }' }),
  'admin.permissions': ep('Administration', 'GET', '/v1/admin/permissions', P, 'admin:roles', 'Permission catalogue', { response: '{ key, label, group }[]' }),
  'admin.settings': ep('Administration', 'GET', '/v1/admin/settings', P, 'admin:settings', 'Organisation settings', { response: 'OrgSettings' }),
  'admin.updateSettings': ep('Administration', 'PUT', '/v1/admin/settings', P, 'admin:settings', 'Update organisation settings'),
  'admin.templates': ep('Notifications, Continuity & Privacy', 'GET', '/v1/notifications/templates', A, 'admin:notifications', 'List Notification Templates'),
  'admin.updateTemplate': ep('Administration', 'PUT', '/v1/admin/notification-templates/:id', P, 'admin:notifications', 'Update template'),
  'admin.previewTemplate': ep('Administration', 'POST', '/v1/admin/notification-templates/:id/preview', P, 'admin:notifications', 'Server-rendered template preview', { request: '{ sample: Record<string,string> }', response: '{ subject, body }' }),
  'admin.notificationLog': ep('Administration', 'GET', '/v1/admin/notifications', P, 'admin:notifications', 'Notification delivery history', { request: '?status&channel', response: 'NotificationLog[]' }),
  'admin.retryNotification': ep('Notifications, Continuity & Privacy', 'POST', '/v1/notifications/:id/retry', A, 'admin:notifications', 'Retry Notification'),
  'privacy.retention': ep('Notifications, Continuity & Privacy', 'GET', '/v1/privacy/retention-policies', A, 'privacy:admin', 'List Privacy Retention Policies'),
  'privacy.holds': ep('Notifications, Continuity & Privacy', 'GET', '/v1/privacy/legal-holds', A, 'privacy:admin', 'List Legal Holds'),
  'privacy.createHold': ep('Notifications, Continuity & Privacy', 'POST', '/v1/privacy/legal-holds', A, 'privacy:admin', 'Place Legal Hold', { request: 'employeeId, reason' }),
  'privacy.requests': ep('Notifications, Continuity & Privacy', 'GET', '/v1/privacy/requests', A, 'privacy:admin', 'List Privacy Requests'),
  'privacy.updateRequest': ep('Privacy', 'POST', '/v1/privacy/requests/:id/status', P, 'privacy:admin', 'Update request status', { request: '{ status, note }' }),

  // ── Offline continuity ────────────────────────────────────────────
  'offline.outageReport': ep('Offline', 'POST', '/v1/outage-reports', P, 'offline:access', 'Submit outage log captured while offline (reviewed by supervisor)', { request: '{ startedAt, endedAt?, terminal, summary, manualCalls: {employee, vacancy, outcome, at}[] }', idempotent: true }),

  // ── Integrations ─────────────────────────────────────────────────
  'integration.bulkEmployees': ep('Integrations', 'POST', '/v1/integration/employees/bulk', A, 'employees:import', 'Bulk import employees (HR feed / CSV)', { request: '{ externalId, name, status }[]', response: '{ processed, rejected, errors[] } (shape TBC)', idempotent: true }),
  'integrations.list': ep('Integrations', 'GET', '/v1/integrations', P, 'integrations:read', 'Integration status cards', { response: 'Integration[] (credentials never returned)' }),
  'integrations.updateConfig': ep('Integrations', 'PUT', '/v1/integrations/:key/config', P, 'integrations:admin', 'Update non-secret configuration', { request: 'Record<string, string|number|boolean>' }),
  'integrations.mappings': ep('Integrations', 'GET', '/v1/integrations/:key/mappings', P, 'integrations:read', 'Field mappings', { response: 'FieldMapping[]' }),
  'integrations.updateMappings': ep('Integrations', 'PUT', '/v1/integrations/:key/mappings', P, 'integrations:admin', 'Save field mappings'),
  'integrations.test': ep('Integrations', 'POST', '/v1/integrations/:key/test', P, 'integrations:admin', 'Request connection test (executed server-side)', { response: '{ ok: boolean, latencyMs, message }' }),
  'integrations.runs': ep('Integrations', 'GET', '/v1/integrations/:key/runs', P, 'integrations:read', 'Synchronization history', { response: 'SyncRun[]' }),
  'integrations.failed': ep('Integrations', 'GET', '/v1/integrations/failed-messages', P, 'integrations:read', 'Failed message queue', { response: 'FailedMessage[]' }),
  'integrations.retry': ep('Integrations', 'POST', '/v1/integrations/failed-messages/:id/retry', P, 'integrations:admin', 'Retry failed message', { idempotent: true }),
  'integrations.reconciliation': ep('Integrations', 'GET', '/v1/integrations/:key/reconciliation', P, 'integrations:read', 'Reconciliation report', { response: '{ source: number, crewrail: number, matched: number, missingInCrewRail: string[], missingInSource: string[], mismatched: {id, field, source, crewrail}[] }' }),
  // ── Operational updates ──────────────────────────────────────────
  ...reg('ops.events', 'Operational updates', '/v1/operational-events', 'ops:read', 'ops:write', 'operational event', 'type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description'),
  'ops.impact': ep('Operational updates', 'GET', '/v1/operational-events/:id/impact', P, 'ops:read', 'Assignments and crew affected by an event', { response: '{ assignments: { id, jobName, position, employeeName, start, end, status }[], crew: { employeeId, name, availability, availableAt }[], vacancyIds: string[] }' }),

  // ── Duty & rest: exceptions and history ──────────────────────────
  ...reg('dutyRest.exceptions', 'Duty & rest', '/v1/duty-rest/exceptions', 'dutyrest:read', 'calls:override:request', 'duty and rest exception', 'employeeId, kind, startAt, endAt, vacancyId, justification'),
  'dutyRest.history': ep('Duty & rest', 'GET', '/v1/employees/:id/duty-rest/history', A, 'dutyrest:read', 'Duty and rest history', { response: 'No example in the collection', notes: 'No filters in the collection; the UI filters by date.' }),

  // ── Rules: switch and conflict check ─────────────────────────────
  'rules.setEnabled': ep('Rules', 'POST', '/v1/rules/:id/enabled', P, 'rules:approve', 'Enable or disable an approved rule', { request: '{ enabled: boolean, reason: string }', response: 'Rule (status ACTIVE or DISABLED)' }),
  'rules.validate': ep('Rules', 'POST', '/v1/rules/validate', P, 'rules:write', 'Check a draft for conflicts with other rules', { request: '{ id?, type, scope, condition, outcome, priority, effectiveFrom, effectiveTo }', response: '{ valid: boolean, conflicts: { ruleId, ruleName, message }[], warnings: string[] }' }),

  // ── Leave recorded by staff ──────────────────────────────────────
  'leave.record': ep('Leave', 'POST', '/v1/leave-requests', P, 'leave:write', 'Record absence, sick time or leave for an employee', { request: '{ employeeId, type, from, to, note }', response: 'LeaveRequest', idempotent: true }),

  // ── Notices and notification rules ───────────────────────────────
  ...reg('notices', 'Notifications', '/v1/notices', 'admin:notifications', 'admin:notifications', 'notice', 'title, body, severity, audience, terminalId, craft, publishAt, requiresAck'),
  'notices.acknowledgements': ep('Notifications', 'GET', '/v1/notices/:id/acknowledgements', P, 'admin:notifications', 'Who has acknowledged a notice', { response: '{ recipients: number, acknowledged: { employeeId, name, at }[] }' }),
  ...reg('escalation', 'Notifications', '/v1/admin/escalation-rules', 'admin:notifications', 'admin:notifications', 'escalation rule', 'name, trigger, afterMinutes, channel, recipientRole, repeat'),
  'admin.channels': ep('Notifications', 'GET', '/v1/admin/notification-channels', P, 'admin:notifications', 'Email, SMS, voice and in-app channel settings', { response: '{ channel, enabled, sender, retries, retryMinutes, respectQuietHours, providerStatus }[] (credentials never returned)' }),
  'admin.updateChannel': ep('Notifications', 'PUT', '/v1/admin/notification-channels/:channel', P, 'admin:notifications', 'Change channel settings', { request: '{ enabled, sender, retries, retryMinutes, respectQuietHours }' }),

  // ── Privacy: remaining workflows ─────────────────────────────────
  'privacy.createRequest': ep('Notifications, Continuity & Privacy', 'POST', '/v1/privacy/requests', A, 'privacy:admin', 'Create Privacy Request', { request: 'employeeId, requestType, notes' }),
  'privacy.updateRetention': ep('Privacy', 'PUT', '/v1/privacy/retention-policies/:id', P, 'privacy:admin', 'Change a retention period', { request: '{ retentionYears, action, basis, reason }' }),
  'privacy.releaseHold': ep('Notifications, Continuity & Privacy', 'POST', '/v1/privacy/legal-holds/:id/release', A, 'privacy:admin', 'Release Legal Hold'),

  // ── Data export, service information, forecast ───────────────────
  ...reg('dataExports', 'Data ownership', '/v1/data-exports', 'reports:export', 'reports:export', 'data export', 'name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt?'),
  'service.info': ep('Service', 'GET', '/v1/service-info', P, 'authenticated', 'Environment, release, data location, support and recovery information', { response: '{ environment, version, releasedAt, components: { name, status, since }[], availability: { targetPercent, last30DaysPercent, maintenanceWindow }, dataLocations: { purpose, provider, region, country }[], support: { hours, email, phone, severities: { level, definition, response, restoration }[] }, recovery: { backupFrequency, lastBackupAt, lastRestoreTestAt, rpo, rto } }' }),
  'reports.forecast': ep('Notifications, Continuity & Privacy', 'GET', '/v1/reports/staffing-forecast', A, 'reports:read', 'Staffing Forecast Report', { request: '?from&to' }),

  // ── Integrations: schedule ───────────────────────────────────────
  'integrations.updateSchedule': ep('Integrations', 'PUT', '/v1/integrations/:key/schedule', P, 'integrations:admin', 'Change how often an integration runs', { request: '{ enabled, frequency: EVERY_15_MINUTES|HOURLY|DAILY|WEEKLY|MONTHLY, time }' }),
  'integrations.sync': ep('Integrations', 'POST', '/v1/integrations/:key/sync', P, 'integrations:admin', 'Start a synchronization now', { response: 'SyncRun', idempotent: true }),

  // ── Self-service: remaining pages ────────────────────────────────
  ...reg('me.availability', 'Self-service', '/v1/me/availability', 'self:read', 'self:write', 'availability period', 'kind, startAt, endAt, note'),
  ...reg('me.privacy', 'Self-service', '/v1/me/privacy-requests', 'self:read', 'self:write', 'privacy request', 'kind, detail, dueAt'),
  'me.qualifications': ep('Self-service', 'GET', '/v1/me/qualifications', A, 'self:read', 'Own qualification records', { response: 'EmployeeQualification[]' }),

  // ── Optional: motor coach ────────────────────────────────────────
  ...reg('coach.routes', 'Optional: motor coach', '/v1/coach/routes', 'coach:read', 'coach:write', 'coach route', 'code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications'),
  ...reg('coach.drivers', 'Optional: motor coach', '/v1/coach/drivers', 'coach:read', 'coach:write', 'coach driver', 'name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId'),
  ...reg('coach.trips', 'Optional: motor coach', '/v1/coach/trips', 'coach:read', 'coach:write', 'coach trip', 'routeId, driverId, vehicle, startAt, endAt, note'),
  ...reg('coach.calls', 'Optional: motor coach', '/v1/coach/calls', 'coach:read', 'coach:write', 'driver call', 'tripId, driverId, channel, calledAt, note'),

  // ── Optional: rail safety ────────────────────────────────────────
  ...reg('safety.occurrences', 'Optional: rail safety', '/v1/safety/occurrences', 'safety:read', 'safety:report', 'safety occurrence', 'title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction'),
  ...reg('safety.incidents', 'Optional: rail safety', '/v1/safety/incidents', 'safety:read', 'safety:manage', 'incident', 'title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description'),
  ...reg('safety.investigations', 'Optional: rail safety', '/v1/safety/investigations', 'safety:read', 'safety:manage', 'investigation', 'title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause'),
  ...reg('safety.actions', 'Optional: rail safety', '/v1/safety/corrective-actions', 'safety:read', 'safety:manage', 'corrective action', 'title, investigationId, ownerId, priority, dueOn, description, verification'),

  // ── Optional: regulatory compliance ──────────────────────────────
  ...reg('regulatory.certificates', 'Optional: regulatory compliance', '/v1/regulatory/certificates', 'regulatory:read', 'regulatory:write', 'certificate', 'name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note'),
  ...reg('regulatory.reminders', 'Optional: regulatory compliance', '/v1/regulatory/reminders', 'regulatory:read', 'regulatory:write', 'renewal reminder', 'name, appliesTo, daysBefore, channel, recipientRole'),

  // ── Optional: training ───────────────────────────────────────────
  ...reg('training.courses', 'Optional: training', '/v1/training/courses', 'training:read', 'training:write', 'course', 'code, title, category, delivery, durationHours, validityMonths, competencies, description'),
  ...reg('training.competencies', 'Optional: training', '/v1/training/competencies', 'training:read', 'training:write', 'employee competency', 'employeeId, competency, level, assessedOn, assessor, expiresOn, note'),
  ...reg('training.sessions', 'Optional: training', '/v1/training/sessions', 'training:read', 'training:write', 'training session', 'title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees'),
  ...reg('training.completions', 'Optional: training', '/v1/training/completions', 'training:read', 'training:write', 'completion record', 'employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber'),
  ...reg('training.requirements', 'Optional: training', '/v1/training/requirements', 'training:read', 'training:write', 'recurring requirement', 'name, courseId, crafts, intervalMonths, graceDays, blocksAssignment'),

  // ── Optional: other workforce groups ─────────────────────────────
  ...reg('groups.groups', 'Optional: workforce groups', '/v1/workforce-groups', 'groups:read', 'groups:write', 'workforce group', 'name, kind, terminalId, contactEmail, positions, minimumStaff'),
  ...reg('groups.shifts', 'Optional: workforce groups', '/v1/workforce-groups/shifts', 'groups:read', 'groups:write', 'shift', 'groupId, position, employeeId, startAt, endAt, note'),

  // ── Optional: advanced analytics ─────────────────────────────────
  'analytics.demand': ep('Optional: advanced analytics', 'GET', '/v1/analytics/demand', P, 'analytics:read', 'Demand forecast with its range', { request: '?from=date&to=date&terminalId', response: '{ date, actual: number|null, forecast, low, high }[]' }),
  'analytics.shortages': ep('Optional: advanced analytics', 'GET', '/v1/analytics/shortages', P, 'analytics:read', 'Expected staffing shortages', { response: '{ terminalName, craft, weekOf, required, available, shortage }[]' }),
  'analytics.fatigue': ep('Optional: advanced analytics', 'GET', '/v1/analytics/fatigue', P, 'analytics:read', 'Fatigue risk as scored by the backend model', { response: '{ employeeId, employeeName, score, level: LOW|MODERATE|HIGH, factors: string[], evaluatedAt, modelVersion }[]' }),
  ...reg('analytics.scenarios', 'Optional: advanced analytics', '/v1/analytics/scenarios', 'analytics:read', 'analytics:plan', 'planning scenario', 'name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note'),
  'vacation.allocations': ep('Bidding, Vacation & Integration', 'GET', '/v1/vacation-runs/:id/allocations', A, 'vacation:admin', 'List Vacation Allocations'),
  'integration.batches': ep('Bidding, Vacation & Integration', 'GET', '/v1/integration/batches', A, 'integrations:read', 'List Integration Batches'),
  'integration.reconcile': ep('Bidding, Vacation & Integration', 'POST', '/v1/integration/hr-reconcile', A, 'integrations:admin', 'HR Reconcile'),
  'attendance.record': ep('Attendance & Time Corrections', 'POST', '/v1/attendance', A, 'attendance:write', 'Record Attendance (Auto)', { request: 'employeeId, workDate, clockInAt, clockOutAt, status, miles, notes' }),
  'attendance.approve': ep('Attendance & Time Corrections', 'POST', '/v1/time-corrections/:id/approve', A, 'attendance:approve', 'Approve Time Correction', { request: 'note' }),
  'attendance.reject': ep('Attendance & Time Corrections', 'POST', '/v1/time-corrections/:id/reject', A, 'attendance:approve', 'Reject Time Correction', { request: 'note' }),
  'ops.events.list': ep('Operational Events, Templates & Mileage', 'GET', '/v1/operational-events', A, 'ops:read', 'List Operational Events'),
  'ops.events.create': ep('Operational Events, Templates & Mileage', 'POST', '/v1/operational-events', A, 'ops:write', 'Create Operational Event', { request: 'eventType, trainId, delayMinutes, effectiveFrom, description' }),
  'ops.resolve': ep('Operational Events, Templates & Mileage', 'POST', '/v1/operational-events/:id/resolve', A, 'ops:write', 'Resolve Operational Event'),
  'schedule.generate': ep('Operational Events, Templates & Mileage', 'POST', '/v1/schedule-templates/:id/generate', A, 'schedule:write', 'Generate Vacancies from Template', { request: '?from&to' }),
  'mileage.record': ep('Operational Events, Templates & Mileage', 'POST', '/v1/mileage', A, 'attendance:write', 'Record Mileage Entry', { request: 'employeeId, boardId, workDate, miles, guaranteedMiles, reason' }),
  'admin.createTemplate': ep('Notifications, Continuity & Privacy', 'POST', '/v1/notifications/templates', A, 'admin:notifications', 'Create Notification Template', { request: 'code, channel, subject, bodyTemplate' }),
  'notifications.send': ep('Notifications, Continuity & Privacy', 'POST', '/v1/notifications', A, 'admin:notifications', 'Send Notification', { request: 'recipientEmployeeId, channel, subject, body' }),
  'continuity.list': ep('Notifications, Continuity & Privacy', 'GET', '/v1/continuity/snapshots', A, 'offline:access', 'List Continuity Snapshots'),
  'continuity.create': ep('Notifications, Continuity & Privacy', 'POST', '/v1/continuity/snapshots', A, 'offline:access', 'Create Continuity Snapshot', { request: 'snapshotType' }),
  'continuity.download': ep('Notifications, Continuity & Privacy', 'GET', '/v1/continuity/snapshots/:id/download', A, 'offline:access', 'Download Continuity Snapshot'),
  'privacy.savePolicy': ep('Notifications, Continuity & Privacy', 'PUT', '/v1/privacy/retention-policies', A, 'privacy:admin', 'Upsert Privacy Retention Policy', { request: 'dataDomain, retentionDays, legalHoldOverride' }),
  'privacy.complete': ep('Notifications, Continuity & Privacy', 'POST', '/v1/privacy/requests/:id/complete', A, 'privacy:admin', 'Complete Privacy Request'),
  'privacy.export': ep('Notifications, Continuity & Privacy', 'GET', '/v1/data-exports/employee/:id', A, 'privacy:admin', 'Export Employee Data (Privacy)'),
  'reports.attendanceCsv': ep('Notifications, Continuity & Privacy', 'GET', '/v1/reports/attendance.csv', A, 'reports:export', 'Export Attendance CSV', { request: '?from&to' }),
  'audit.verify': ep('Notifications, Continuity & Privacy', 'GET', '/v1/audit/verify-chain', A, 'audit:read', 'Verify Audit Hash Chain'),
} satisfies Record<string, EndpointDef>;

export type EndpointId = keyof typeof endpoints;
