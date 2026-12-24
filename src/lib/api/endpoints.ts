/**
 * Endpoint registry — single source of truth for every backend call the frontend makes.
 *
 *  status 'available' → present in the backend "Crew Rail API" Postman collection.
 *  status 'proposed'  → required by the UI but not yet delivered by the backend team.
 *
 * In VITE_API_MODE=hybrid, proposed endpoints are served by Mock Service Worker and
 * flagged with a MOCK badge in the UI. `npm run docs:api` regenerates API_REQUIREMENTS.md
 * from this file.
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
}

const A = 'available' as const;
const P = 'proposed' as const;

function ep(module: string, method: HttpMethod, path: string, status: EndpointStatus, permission: string, summary: string, extra: Partial<EndpointDef> = {}): EndpointDef {
  return { module, method, path, status, permission, summary, ...extra };
}

export const endpoints = {
  // ── Session / shell ──────────────────────────────────────────────
  'session.me': ep('Session', 'GET', '/v1/me/session', P, 'authenticated', 'Current user, roles, effective permissions and terminals', { response: '{ id, name, email, roles: RoleKey[], permissions: string[], terminals: string[], employeeId? }', notes: 'Required so the UI can rely on backend-authoritative permissions instead of the role→permission fallback table.' }),
  'search.global': ep('Session', 'GET', '/v1/search', P, 'authenticated', 'Global search across employees, trains, vacancies, boards', { request: '?q=string&limit=number', response: '{ results: { type, id, label, sublabel, href }[] }' }),
  'notifications.list': ep('Session', 'GET', '/v1/notifications', P, 'authenticated', 'Notification centre feed for current user', { response: 'AppNotification[]' }),
  'notifications.markRead': ep('Session', 'POST', '/v1/notifications/read', P, 'authenticated', 'Mark notifications as read', { request: '{ ids: string[] | "ALL" }' }),
  'activity.list': ep('Session', 'GET', '/v1/activity', P, 'dashboard:view', 'Recent operational activity', { request: '?terminalId&limit', response: 'ActivityItem[]' }),
  'events.stream': ep('Session', 'GET', '/v1/events', P, 'authenticated', 'Server-Sent Events stream (vacancy.*, call.*, board.*, compliance.*)', { response: 'text/event-stream; event: <topic>, data: JSON', notes: 'Until available the UI falls back to polling.' }),

  // ── Employees ────────────────────────────────────────────────────
  'employees.list': ep('Employees', 'GET', '/api/employees', A, 'employees:read', 'List employees', { request: '(proposed) ?q&craft&terminalId&status&page&pageSize&sort', response: 'Employee[] (proposed: Page<Employee>)', notes: 'Postman has no pagination/filter params; UI paginates client-side until server-side pagination is added.' }),
  'employees.create': ep('Employees', 'POST', '/api/employees', A, 'employees:write', 'Create employee', { request: '{ number, name, craft, seniorityDate, seniorityRank, qualifications[] } (+ proposed: email, phone, designation, homeTerminalId, joiningDate, status, contactPreferences, restrictions)', response: 'Employee' }),
  'employees.get': ep('Employees', 'GET', '/api/employees/:id', A, 'employees:read', 'Get employee by id', { response: 'Employee' }),
  'employees.update': ep('Employees', 'PUT', '/api/employees/:id', P, 'employees:write', 'Update employee profile fields (effective-dated)', { request: 'Partial<EmployeeInput> & { effectiveFrom: date, reason: string }', response: 'Employee' }),
  'employees.updateSeniority': ep('Employees', 'PUT', '/api/employees/:id/seniority', A, 'seniority:write', 'Update seniority date / rank', { request: '{ seniorityDate, seniorityRank }', response: 'Employee' }),
  'employees.updateQualifications': ep('Employees', 'PUT', '/api/employees/:id/qualifications', A, 'qualifications:write', 'Replace qualification codes', { request: '{ qualifications: string[] }', response: 'Employee' }),
  'employees.history': ep('Employees', 'GET', '/api/employees/:id/history', P, 'employees:read', 'Effective-dated change history', { response: 'EmployeeHistoryEntry[]' }),
  'employees.assignments': ep('Employees', 'GET', '/v1/employees/:id/assignments', P, 'employees:read', 'Assignments for an employee', { response: 'Assignment[]' }),
  'employees.attendance': ep('Employees', 'GET', '/v1/employees/:id/attendance', P, 'attendance:read', 'Attendance records for an employee', { response: 'AttendanceRecord[]' }),
  'employees.leave': ep('Employees', 'GET', '/v1/employees/:id/leave-requests', P, 'leave:read', 'Leave requests for an employee', { response: 'LeaveRequest[]' }),
  'employees.boards': ep('Employees', 'GET', '/v1/employees/:id/boards', P, 'boards:read', 'Boards the employee belongs to', { response: '{ boardId, boardName, position, type }[]' }),

  // ── Master data ──────────────────────────────────────────────────
  'terminals.list': ep('Master data', 'GET', '/v1/terminals', A, 'masterdata:read', 'List terminals', { response: 'Terminal[]' }),
  'terminals.create': ep('Master data', 'POST', '/v1/terminals', A, 'masterdata:write', 'Create terminal', { request: '{ code, name }', response: 'Terminal' }),
  'terminals.update': ep('Master data', 'PUT', '/v1/terminals/:id', P, 'masterdata:write', 'Update terminal / status', { request: 'Partial<Terminal>', response: 'Terminal' }),
  'yards.list': ep('Master data', 'GET', '/v1/yards', P, 'masterdata:read', 'List yards', { response: 'Yard[]' }),
  'yards.create': ep('Master data', 'POST', '/v1/yards', P, 'masterdata:write', 'Create yard', { request: 'Omit<Yard,"id">', response: 'Yard' }),
  'yards.update': ep('Master data', 'PUT', '/v1/yards/:id', P, 'masterdata:write', 'Update yard', { request: 'Partial<Yard>', response: 'Yard' }),
  'trains.list': ep('Master data', 'GET', '/v1/trains', P, 'masterdata:read', 'List trains', { response: 'Train[]' }),
  'trains.create': ep('Master data', 'POST', '/v1/trains', P, 'masterdata:write', 'Create train', { request: 'Omit<Train,"id">', response: 'Train' }),
  'trains.update': ep('Master data', 'PUT', '/v1/trains/:id', P, 'masterdata:write', 'Update train incl. delay / cancellation', { request: 'Partial<Train>', response: 'Train' }),
  'jobs.list': ep('Master data', 'GET', '/v1/jobs', P, 'masterdata:read', 'List jobs', { response: 'Job[]' }),
  'jobs.create': ep('Master data', 'POST', '/v1/jobs', P, 'masterdata:write', 'Create job', { request: 'Omit<Job,"id">', response: 'Job' }),
  'jobs.update': ep('Master data', 'PUT', '/v1/jobs/:id', P, 'masterdata:write', 'Update job', { request: 'Partial<Job>', response: 'Job' }),
  'positions.list': ep('Master data', 'GET', '/v1/positions', P, 'masterdata:read', 'List positions', { response: 'Position[]' }),
  'positions.create': ep('Master data', 'POST', '/v1/positions', P, 'masterdata:write', 'Create position', { request: 'Omit<Position,"id">', response: 'Position' }),
  'positions.update': ep('Master data', 'PUT', '/v1/positions/:id', P, 'masterdata:write', 'Update position', { request: 'Partial<Position>', response: 'Position' }),
  'assignmentTypes.list': ep('Master data', 'GET', '/v1/assignment-types', P, 'masterdata:read', 'List assignment types', { response: 'AssignmentType[]' }),
  'assignmentTypes.create': ep('Master data', 'POST', '/v1/assignment-types', P, 'masterdata:write', 'Create assignment type', { request: 'Omit<AssignmentType,"id">', response: 'AssignmentType' }),
  'assignmentTypes.update': ep('Master data', 'PUT', '/v1/assignment-types/:id', P, 'masterdata:write', 'Update assignment type', { request: 'Partial<AssignmentType>', response: 'AssignmentType' }),

  // ── Boards ───────────────────────────────────────────────────────
  'boards.list': ep('Crew boards', 'GET', '/v1/boards', P, 'boards:read', 'List boards (filter by terminal/type)', { request: '?terminalId&type', response: 'Board[] (members optional)' }),
  'boards.create': ep('Crew boards', 'POST', '/v1/boards', A, 'boards:write', 'Create board', { request: '{ name, terminalId, ordering: FIFO|SENIORITY|ROTATION } (+ proposed: type, craft)', response: 'Board' }),
  'boards.get': ep('Crew boards', 'GET', '/v1/boards/:id', A, 'boards:read', 'Get board with ordered members', { response: 'Board (members ordered by backend)' }),
  'boards.update': ep('Crew boards', 'PUT', '/v1/boards/:id', P, 'boards:write', 'Update board configuration', { request: 'Partial<Board>', response: 'Board' }),
  'boards.addMember': ep('Crew boards', 'PUT', '/v1/boards/:id/members/:employeeId', A, 'boards:write', 'Add employee to board', { response: 'Board' }),
  'boards.removeMember': ep('Crew boards', 'DELETE', '/v1/boards/:id/members/:employeeId', P, 'boards:write', 'Remove employee from board', { request: '?reason', response: 'Board' }),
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
  'schedule.list': ep('Scheduling', 'GET', '/v1/assignments', P, 'schedule:read', 'Assignments in a date range', { request: '?from&to&terminalId&employeeId&trainId', response: 'Assignment[]' }),
  'schedule.create': ep('Scheduling', 'POST', '/v1/assignments', P, 'schedule:write', 'Create assignment (regular/temporary/relief/deadhead)', { request: 'Omit<Assignment,"id"|"warnings">', response: 'Assignment', idempotent: true }),
  'schedule.update': ep('Scheduling', 'PUT', '/v1/assignments/:id', P, 'schedule:write', 'Modify / move assignment', { request: 'Partial<Assignment>', response: 'Assignment' }),
  'schedule.cancel': ep('Scheduling', 'POST', '/v1/assignments/:id/cancel', P, 'schedule:write', 'Cancel assignment', { request: '{ reason }' }),
  'schedule.validate': ep('Scheduling', 'POST', '/v1/assignments/validate', P, 'schedule:read', 'Backend validation (conflicts, qualifications, duty/rest) before commit', { request: 'Partial<Assignment>', response: 'ScheduleValidation' }),
  'schedule.replacement': ep('Scheduling', 'POST', '/v1/assignments/:id/replacement-request', P, 'schedule:write', 'Request replacement → creates vacancy', { request: '{ reason }', response: 'Vacancy' }),
  'schedule.templates': ep('Scheduling', 'GET', '/v1/schedule-templates', P, 'schedule:read', 'Schedule templates', { response: 'ScheduleTemplate[]' }),
  'schedule.createTemplate': ep('Scheduling', 'POST', '/v1/schedule-templates', P, 'schedule:write', 'Create template', { request: 'Omit<ScheduleTemplate,"id">', response: 'ScheduleTemplate' }),
  'schedule.applyTemplate': ep('Scheduling', 'POST', '/v1/schedule-templates/:id/apply', P, 'schedule:write', 'Generate assignments from template', { request: '{ from, to }', response: '{ created: number, conflicts: string[] }' }),

  // ── Vacancies ────────────────────────────────────────────────────
  'vacancies.listOpen': ep('Vacancies', 'GET', '/v1/vacancies', A, 'vacancies:read', 'List open vacancies', { request: '(proposed) ?status&terminalId&boardId', response: 'Vacancy[]' }),
  'vacancies.create': ep('Vacancies', 'POST', '/v1/vacancies', A, 'vacancies:write', 'Create vacancy', { request: '{ jobId, boardId, startAt, expectedMinutes, requiredQualifications[] } (+ proposed: priority, reason, position)', response: 'Vacancy' }),
  'vacancies.eligibleCrew': ep('Vacancies', 'GET', '/v1/vacancies/:id/eligible-crew', A, 'vacancies:read', 'Backend-ranked eligible crew with exclusion reasons', { response: 'EligibleCandidate[]' }),
  'vacancies.all': ep('Vacancies', 'GET', '/v1/vacancies/search', P, 'vacancies:read', 'All vacancies incl. filled/cancelled', { request: '?status&from&to&terminalId', response: 'Vacancy[]' }),
  'vacancies.get': ep('Vacancies', 'GET', '/v1/vacancies/:id', P, 'vacancies:read', 'Vacancy detail', { response: 'Vacancy' }),
  'vacancies.history': ep('Vacancies', 'GET', '/v1/vacancies/:id/history', P, 'vacancies:read', 'Vacancy event history', { response: 'AuditEvent[]' }),
  'vacancies.cancel': ep('Vacancies', 'POST', '/v1/vacancies/:id/cancel', P, 'vacancies:write', 'Cancel vacancy', { request: '{ reason }' }),
  'vacancies.escalate': ep('Vacancies', 'POST', '/v1/vacancies/:id/escalate', P, 'vacancies:write', 'Escalate vacancy', { request: '{ note }' }),

  // ── Calling ──────────────────────────────────────────────────────
  'calls.start': ep('Calling', 'POST', '/v1/calls', A, 'calls:initiate', 'Start crew call (backend sequences candidates & sends messages)', { request: '{ vacancyId, mode: AUTO|SUPERVISED|MANUAL } (+ proposed: employeeId for MANUAL, channels[])', response: 'Call', idempotent: true }),
  'calls.get': ep('Calling', 'GET', '/v1/calls/:id', A, 'calls:read', 'Get call with attempts', { response: 'Call' }),
  'calls.recordOutcome': ep('Calling', 'POST', '/v1/calls/:id/attempts/:attemptId/outcome', A, 'calls:record', 'Record attempt outcome', { request: '{ outcome: ACCEPTED|REFUSED|NO_ANSWER|UNAVAILABLE|INVALID_NUMBER|ACKNOWLEDGED, note }', response: 'Call' }),
  'calls.requestOverride': ep('Calling', 'POST', '/v1/calls/:id/override', A, 'calls:override:request', 'Request override for a specific employee', { request: '{ employeeId, reasonCode, note }', response: 'OverrideRequest' }),
  'calls.approveOverride': ep('Calling', 'POST', '/v1/calls/overrides/:id/approve', A, 'calls:override:approve', 'Approve override (backend refuses hard-stop overrides)', { response: 'OverrideRequest' }),
  'calls.list': ep('Calling', 'GET', '/v1/calls', P, 'calls:read', 'Active and recent calls', { request: '?status&from&to', response: 'Call[]' }),
  'calls.cancel': ep('Calling', 'POST', '/v1/calls/:id/cancel', P, 'calls:initiate', 'Cancel an in-progress call', { request: '{ reason }' }),
  'calls.overrides': ep('Calling', 'GET', '/v1/calls/overrides', P, 'calls:read', 'Override requests', { request: '?status', response: 'OverrideRequest[]' }),
  'calls.advance': ep('Calling', 'POST', '/v1/calls/:id/advance', P, 'calls:initiate', 'Supervised mode: approve contacting next candidate', { response: 'Call' }),

  // ── Duty & rest ──────────────────────────────────────────────────
  'dutyRest.recordTime': ep('Duty & rest', 'POST', '/v1/time-records', A, 'time:write', 'Record on/off duty time', { request: '{ employeeId, onDuty, offDuty }', response: 'TimeRecord' }),
  'dutyRest.status': ep('Duty & rest', 'GET', '/v1/employees/:id/duty-rest', A, 'dutyrest:read', 'Backend-calculated duty/rest status', { response: 'DutyRestStatus' }),
  'dutyRest.projection': ep('Duty & rest', 'GET', '/v1/employees/:id/duty-rest/projection', A, 'dutyrest:read', 'Project status for a prospective assignment', { request: '?start=ISO&minutes=number', response: 'DutyProjection' }),
  'dutyRest.overview': ep('Duty & rest', 'GET', '/v1/duty-rest', P, 'dutyrest:read', 'Compliance overview for many employees', { request: '?terminalId&state', response: 'DutyRestStatus[]' }),

  // ── Rules ────────────────────────────────────────────────────────
  'rules.active': ep('Rules', 'GET', '/v1/rules', A, 'rules:read', 'Active rules on a date', { request: '?date=yyyy-MM-dd', response: 'Rule[]' }),
  'rules.draft': ep('Rules', 'POST', '/v1/rules', A, 'rules:write', 'Create draft rule', { request: '{ type, scope, condition: object, outcome, effectiveFrom, effectiveTo } (+ proposed: name, category, priority, conditions[])', response: 'Rule' }),
  'rules.simulate': ep('Rules', 'POST', '/v1/rules/:id/simulate', A, 'rules:simulate', 'Simulate rule over historical period', { request: '{ from, to }', response: 'RuleSimulation' }),
  'rules.approve': ep('Rules', 'POST', '/v1/rules/:id/approve', A, 'rules:approve', 'Approve rule', { response: 'Rule' }),
  'rules.all': ep('Rules', 'GET', '/v1/rules/catalog', P, 'rules:read', 'All rules incl. drafts and history', { request: '?category&status', response: 'Rule[]' }),
  'rules.get': ep('Rules', 'GET', '/v1/rules/:id', P, 'rules:read', 'Rule detail', { response: 'Rule' }),
  'rules.update': ep('Rules', 'PUT', '/v1/rules/:id', P, 'rules:write', 'Edit draft (creates new version)', { request: 'Partial<Rule>', response: 'Rule' }),
  'rules.versions': ep('Rules', 'GET', '/v1/rules/:id/versions', P, 'rules:read', 'Version history', { response: 'Rule[]' }),
  'rules.schedule': ep('Rules', 'POST', '/v1/rules/:id/schedule', P, 'rules:approve', 'Schedule activation', { request: '{ activateAt }', response: 'Rule' }),
  'rules.schema': ep('Rules', 'GET', '/v1/rules/schema', P, 'rules:read', 'Backend-supported rule types, fields, operators, units', { response: '{ types: { type, category, fields: { key, label, unit }[] }[] }' }),

  // ── Leave & vacation ─────────────────────────────────────────────
  'leave.pending': ep('Leave', 'GET', '/v1/leave-requests', A, 'leave:read', 'Pending leave requests', { response: 'LeaveRequest[]' }),
  'leave.decide': ep('Leave', 'POST', '/v1/leave-requests/:id/decision', A, 'leave:approve', 'Approve / deny leave', { request: '{ approved: boolean, note }', response: 'LeaveRequest' }),
  'leave.history': ep('Leave', 'GET', '/v1/leave-requests/history', P, 'leave:read', 'Decided leave requests', { request: '?from&to&status', response: 'LeaveRequest[]' }),
  'leave.calendar': ep('Leave', 'GET', '/v1/leave-calendar', P, 'leave:read', 'Approved absences for calendar', { request: '?from&to&terminalId', response: 'LeaveRequest[]' }),
  'leave.availability': ep('Leave', 'GET', '/v1/availability', P, 'leave:read', 'Availability summary by day', { request: '?from&to&terminalId', response: '{ date, available, onLeave, bookedOff, limit }[]' }),
  'vacation.previewRun': ep('Vacation', 'POST', '/v1/vacation-runs', A, 'vacation:admin', 'Run vacation allocation preview', { request: '{ craft, terminalId, year }', response: 'VacationRun' }),
  'vacation.publishRun': ep('Vacation', 'POST', '/v1/vacation-runs/:id/publish', A, 'vacation:publish', 'Publish vacation run', { response: 'VacationRun' }),
  'vacation.runs': ep('Vacation', 'GET', '/v1/vacation-runs', P, 'vacation:admin', 'List vacation runs', { response: 'VacationRun[]' }),
  'vacation.reverse': ep('Vacation', 'POST', '/v1/vacation-runs/:id/reverse', P, 'vacation:publish', 'Reverse unpublished run', { request: '{ reason }' }),
  'vacation.allocate': ep('Vacation', 'PUT', '/v1/vacation-runs/:id/allocations/:employeeId', P, 'vacation:admin', 'Manual allocation override (pre-publication)', { request: '{ weeks: {start,end}[], reason }', response: 'VacationRun' }),
  'vacation.settings': ep('Vacation', 'GET', '/v1/vacation/settings', P, 'vacation:admin', 'Entitlements, periods, concurrency limits', { response: '{ entitlements: {yearsService, weeks}[], periods: {name,start,end,maxConcurrent}[], autoAllocate: boolean }' }),
  'vacation.updateSettings': ep('Vacation', 'PUT', '/v1/vacation/settings', P, 'vacation:admin', 'Update vacation settings'),
  'vacation.preferences': ep('Vacation', 'GET', '/v1/vacation/preferences', P, 'vacation:admin', 'All employee preferences', { request: '?year&craft&terminalId' }),

  // ── Attendance / mileage / overtime ──────────────────────────────
  'attendance.list': ep('Attendance', 'GET', '/v1/attendance', P, 'attendance:read', 'Daily attendance records', { request: '?date&terminalId&status', response: 'AttendanceRecord[]' }),
  'attendance.manual': ep('Attendance', 'POST', '/v1/attendance/manual', P, 'attendance:write', 'Manual time entry (requires approval)', { request: '{ employeeId, date, orderedAt, onDutyAt, offDutyAt, reason }' }),
  'attendance.corrections': ep('Attendance', 'GET', '/v1/time-corrections', P, 'attendance:read', 'Time correction requests', { response: 'TimeCorrection[]' }),
  'attendance.requestCorrection': ep('Attendance', 'POST', '/v1/time-corrections', P, 'attendance:write', 'Submit time correction'),
  'attendance.decide': ep('Attendance', 'POST', '/v1/time-approvals/:id/decision', P, 'attendance:approve', 'Approve / deny time, mileage, overtime or correction', { request: '{ approved, note, kind }' }),
  'mileage.list': ep('Attendance', 'GET', '/v1/mileage', P, 'attendance:read', 'Mileage records', { response: 'MileageRecord[]' }),
  'overtime.list': ep('Attendance', 'GET', '/v1/overtime', P, 'attendance:read', 'Overtime records', { response: 'OvertimeRecord[]' }),
  'equalization.summary': ep('Attendance', 'GET', '/v1/equalization', P, 'attendance:read', 'Overtime / mileage equalization summary', { response: 'EqualizationRow[]' }),
  'payroll.export': ep('Attendance', 'GET', '/v1/integration/payroll-export', A, 'payroll:export', 'Payroll events for a period (preview / export)', { request: '?from=yyyy-MM-dd&to=yyyy-MM-dd', response: 'PayrollEvent[]' }),
  'payroll.batches': ep('Attendance', 'GET', '/v1/integration/payroll-export/batches', P, 'payroll:export', 'Payroll export batch status', { response: 'PayrollExportBatch[]' }),

  // ── Bidding ──────────────────────────────────────────────────────
  'bidding.open': ep('Bidding', 'POST', '/v1/bid-cycles', A, 'bidding:admin', 'Open bid cycle', { request: '{ jobIds[], opens, closes } (+ proposed: name)', response: 'BidCycle' }),
  'bidding.preview': ep('Bidding', 'POST', '/v1/bid-cycles/:id/award-preview', A, 'bidding:admin', 'Batch award preview with explanations', { response: 'BidAward[]' }),
  'bidding.publish': ep('Bidding', 'POST', '/v1/bid-cycles/:id/publish', A, 'bidding:publish', 'Publish awards', { response: 'BidCycle' }),
  'bidding.cycles': ep('Bidding', 'GET', '/v1/bid-cycles', P, 'bidding:read', 'List bid cycles', { response: 'BidCycle[]' }),
  'bidding.get': ep('Bidding', 'GET', '/v1/bid-cycles/:id', P, 'bidding:read', 'Bid cycle detail', { response: 'BidCycle' }),
  'bidding.bids': ep('Bidding', 'GET', '/v1/bid-cycles/:id/bids', P, 'bidding:admin', 'Submitted bids', { response: '{ employeeId, employeeName, seniorityRank, rankedJobIds[], submittedAt, revisions }[]' }),
  'bidding.awards': ep('Bidding', 'GET', '/v1/bid-cycles/:id/awards', P, 'bidding:read', 'Published awards', { response: 'BidAward[]' }),

  // ── Self-service ─────────────────────────────────────────────────
  'me.schedule': ep('Self-service', 'GET', '/v1/me/schedule', A, 'self:read', 'My schedule', { response: 'ScheduleItem[]' }),
  'me.requestLeave': ep('Self-service', 'POST', '/v1/me/leave-requests', A, 'self:write', 'Request leave / book-off / rest', { request: '{ type, from, to } (+ proposed: note)', response: 'LeaveRequest' }),
  'me.submitBid': ep('Self-service', 'PUT', '/v1/me/bids/:cycleId', A, 'self:write', 'Submit / revise ranked bid', { request: '{ rankedJobIds: string[] }' }),
  'me.ackNotice': ep('Self-service', 'POST', '/v1/me/notices/:id/acknowledge', A, 'self:write', 'Acknowledge notice'),
  'me.leaveRequests': ep('Self-service', 'GET', '/v1/me/leave-requests', P, 'self:read', 'My leave requests', { response: 'LeaveRequest[]' }),
  'me.cancelLeave': ep('Self-service', 'POST', '/v1/me/leave-requests/:id/cancel', P, 'self:write', 'Cancel pending request'),
  'me.balances': ep('Self-service', 'GET', '/v1/me/leave-balances', P, 'self:read', 'My leave balances', { response: 'LeaveBalance[]' }),
  'me.notices': ep('Self-service', 'GET', '/v1/me/notices', P, 'self:read', 'Notices', { response: 'Notice[]' }),
  'me.profile': ep('Self-service', 'GET', '/v1/me/profile', P, 'self:read', 'My profile', { response: 'Employee' }),
  'me.updateContact': ep('Self-service', 'PUT', '/v1/me/contact-preferences', P, 'self:write', 'Update contact preferences', { request: 'ContactPreferences & { phone?, email? }' }),
  'me.dutyRest': ep('Self-service', 'GET', '/v1/me/duty-rest', P, 'self:read', 'My duty/rest status', { response: 'DutyRestStatus' }),
  'me.board': ep('Self-service', 'GET', '/v1/me/board-position', P, 'self:read', 'My board positions', { response: '{ boardId, boardName, position, total, ahead: number, estimatedCallAt }[]' }),
  'me.calls': ep('Self-service', 'GET', '/v1/me/calls', P, 'self:read', 'My pending / recent call-outs', { response: '{ attemptId, callId, vacancyLabel, startAt, expiresAt, status, outcome }[]' }),
  'me.respondCall': ep('Self-service', 'POST', '/v1/me/calls/:attemptId/response', P, 'self:write', 'Accept / refuse call-out', { request: '{ outcome: ACCEPTED|REFUSED|UNAVAILABLE, note }' }),
  'me.bids': ep('Self-service', 'GET', '/v1/me/bids', P, 'self:read', 'Open cycles and my submitted bids', { response: '{ cycle: BidCycle, jobs: Job[], rankedJobIds: string[], award?: BidAward }[]' }),
  'me.vacationPrefs': ep('Self-service', 'GET', '/v1/me/vacation-preferences', P, 'self:read', 'My vacation preferences', { response: '{ year, choices: { start, end }[] }' }),
  'me.updateVacationPrefs': ep('Self-service', 'PUT', '/v1/me/vacation-preferences', P, 'self:write', 'Update vacation preferences'),

  // ── Approvals ────────────────────────────────────────────────────
  'approvals.list': ep('Approvals', 'GET', '/v1/approvals', P, 'approvals:read', 'Unified approval queue', { request: '?kind&status', response: 'ApprovalItem[]' }),
  'approvals.decide': ep('Approvals', 'POST', '/v1/approvals/:id/decision', P, 'approvals:decide', 'Approve / reject / escalate (multi-level)', { request: '{ decision: APPROVE|REJECT|ESCALATE, reasonCode, explanation }', response: 'ApprovalItem' }),

  // ── Reports ──────────────────────────────────────────────────────
  'reports.dashboard': ep('Reports', 'GET', '/v1/reports/dashboard', A, 'dashboard:view', 'Operational dashboard metrics', { request: '(proposed) ?from&to&terminalId&craft&boardId', response: 'DashboardReport' }),
  'reports.callLogCsv': ep('Reports', 'GET', '/v1/reports/call-log.csv', A, 'reports:export', 'Call log CSV export', { request: '?from=ISO&to=ISO', response: 'text/csv' }),
  'reports.analytics': ep('Reports', 'GET', '/v1/reports/analytics', P, 'reports:read', 'Management analytics series', { request: '?from&to&terminalId' }),
  'reports.run': ep('Reports', 'POST', '/v1/reports/query', P, 'reports:read', 'Run report definition (builder & standard reports)', { request: '{ dataset, columns, filters, groupBy, aggregation, measure }', response: '{ columns: string[], rows: object[] }' }),
  'reports.saved': ep('Reports', 'GET', '/v1/reports/saved', P, 'reports:read', 'Saved reports', { response: 'SavedReport[]' }),
  'reports.save': ep('Reports', 'POST', '/v1/reports/saved', P, 'reports:write', 'Save / schedule report', { request: 'SavedReport' }),
  'reports.export': ep('Reports', 'POST', '/v1/reports/export', P, 'reports:export', 'Server-side export (XLSX / PDF / CSV)', { request: '{ definition, format }', response: 'binary file' }),

  // ── Audit ────────────────────────────────────────────────────────
  'audit.search': ep('Audit', 'GET', '/v1/audit', A, 'audit:read', 'Search audit events (read-only)', { request: '?from=ISO&to=ISO (+ proposed: actor, eventType, employeeId)', response: 'AuditEvent[]' }),

  // ── Administration ───────────────────────────────────────────────
  'admin.users': ep('Administration', 'GET', '/v1/admin/users', P, 'admin:users', 'Users', { response: 'AppUser[]' }),
  'admin.updateUser': ep('Administration', 'PUT', '/v1/admin/users/:id', P, 'admin:users', 'Update roles / terminals / status', { request: 'Partial<AppUser>' }),
  'admin.inviteUser': ep('Administration', 'POST', '/v1/admin/users', P, 'admin:users', 'Provision user (Entra ID object id)', { request: '{ email, roles, terminals }' }),
  'admin.roles': ep('Administration', 'GET', '/v1/admin/roles', P, 'admin:roles', 'Roles and permissions', { response: 'RoleDef[]' }),
  'admin.updateRole': ep('Administration', 'PUT', '/v1/admin/roles/:key', P, 'admin:roles', 'Update role permissions', { request: '{ permissions: string[] }' }),
  'admin.permissions': ep('Administration', 'GET', '/v1/admin/permissions', P, 'admin:roles', 'Permission catalogue', { response: '{ key, label, group }[]' }),
  'admin.settings': ep('Administration', 'GET', '/v1/admin/settings', P, 'admin:settings', 'Organisation settings', { response: 'OrgSettings' }),
  'admin.updateSettings': ep('Administration', 'PUT', '/v1/admin/settings', P, 'admin:settings', 'Update organisation settings'),
  'admin.templates': ep('Administration', 'GET', '/v1/admin/notification-templates', P, 'admin:notifications', 'Notification templates', { response: 'NotificationTemplate[]' }),
  'admin.updateTemplate': ep('Administration', 'PUT', '/v1/admin/notification-templates/:id', P, 'admin:notifications', 'Update template'),
  'admin.previewTemplate': ep('Administration', 'POST', '/v1/admin/notification-templates/:id/preview', P, 'admin:notifications', 'Server-rendered template preview', { request: '{ sample: Record<string,string> }', response: '{ subject, body }' }),
  'admin.notificationLog': ep('Administration', 'GET', '/v1/admin/notifications', P, 'admin:notifications', 'Notification delivery history', { request: '?status&channel', response: 'NotificationLog[]' }),
  'admin.retryNotification': ep('Administration', 'POST', '/v1/admin/notifications/:id/retry', P, 'admin:notifications', 'Retry failed notification', { idempotent: true }),
  'privacy.retention': ep('Privacy', 'GET', '/v1/privacy/retention-policies', P, 'privacy:admin', 'Retention policies', { response: 'RetentionPolicy[]' }),
  'privacy.holds': ep('Privacy', 'GET', '/v1/privacy/legal-holds', P, 'privacy:admin', 'Legal holds', { response: 'LegalHold[]' }),
  'privacy.createHold': ep('Privacy', 'POST', '/v1/privacy/legal-holds', P, 'privacy:admin', 'Place legal hold'),
  'privacy.requests': ep('Privacy', 'GET', '/v1/privacy/requests', P, 'privacy:admin', 'Access / correction / export requests', { response: 'PrivacyRequest[]' }),
  'privacy.updateRequest': ep('Privacy', 'POST', '/v1/privacy/requests/:id/status', P, 'privacy:admin', 'Update request status', { request: '{ status, note }' }),

  // ── Offline continuity ────────────────────────────────────────────
  'offline.outageReport': ep('Offline', 'POST', '/v1/outage-reports', P, 'offline:access', 'Submit outage log captured while offline (reviewed by supervisor)', { request: '{ startedAt, endedAt?, terminal, summary, manualCalls: {employee, vacancy, outcome, at}[] }', idempotent: true }),

  // ── Integrations ─────────────────────────────────────────────────
  'integration.bulkEmployees': ep('Integrations', 'POST', '/v1/integration/employees/bulk', A, 'employees:import', 'Bulk import employees (HR feed / CSV)', { request: '{ externalId, name, status }[] (+ proposed: number, craft, email…)', response: '{ processed, rejected, errors[] } (shape TBC)', idempotent: true }),
  'integrations.list': ep('Integrations', 'GET', '/v1/integrations', P, 'integrations:read', 'Integration status cards', { response: 'Integration[] (credentials never returned)' }),
  'integrations.updateConfig': ep('Integrations', 'PUT', '/v1/integrations/:key/config', P, 'integrations:admin', 'Update non-secret configuration', { request: 'Record<string, string|number|boolean>' }),
  'integrations.mappings': ep('Integrations', 'GET', '/v1/integrations/:key/mappings', P, 'integrations:read', 'Field mappings', { response: 'FieldMapping[]' }),
  'integrations.updateMappings': ep('Integrations', 'PUT', '/v1/integrations/:key/mappings', P, 'integrations:admin', 'Save field mappings'),
  'integrations.test': ep('Integrations', 'POST', '/v1/integrations/:key/test', P, 'integrations:admin', 'Request connection test (executed server-side)', { response: '{ ok: boolean, latencyMs, message }' }),
  'integrations.runs': ep('Integrations', 'GET', '/v1/integrations/:key/runs', P, 'integrations:read', 'Synchronization history', { response: 'SyncRun[]' }),
  'integrations.failed': ep('Integrations', 'GET', '/v1/integrations/failed-messages', P, 'integrations:read', 'Failed message queue', { response: 'FailedMessage[]' }),
  'integrations.retry': ep('Integrations', 'POST', '/v1/integrations/failed-messages/:id/retry', P, 'integrations:admin', 'Retry failed message', { idempotent: true }),
  'integrations.reconciliation': ep('Integrations', 'GET', '/v1/integrations/:key/reconciliation', P, 'integrations:read', 'Reconciliation report', { response: '{ source: number, crewrail: number, matched: number, missingInCrewRail: string[], missingInSource: string[], mismatched: {id, field, source, crewrail}[] }' }),
} satisfies Record<string, EndpointDef>;

export type EndpointId = keyof typeof endpoints;
