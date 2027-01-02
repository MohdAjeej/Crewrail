# CrewRail — Missing Backend APIs

> **Generated** from `src/lib/api/endpoints.ts` by `npm run docs:api`. Do not edit by hand.

221 proposed operations fall outside the supplied collection. These paths describe frontend requirements and need backend confirmation. Absence from Postman does not establish that a service is unavailable on the server.

## Most needed

The following gaps limit workflows beyond the current contract.

| Need | Blocks |
|---|---|
| List calls | Monitoring calls across sessions. Pending overrides have a separate endpoint. |
| List and get bid cycles; open cycles for an employee | Tracking cycles; employees bidding without typing IDs |
| List vacation runs | Reviewing and publishing a run after signing in again |
| List personal notices and calls | Employee workspace beyond the provided self-service requests |
| Duty/rest overview | Seeing who is near a limit without opening each employee |
| Dashboard filters | Date, terminal, classification and board filters on dashboards |

## All missing functions

### Session

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Global search across employees, trains, vacancies, boards | GET | `/v1/search` | ?q=string&limit=number | { results: { type, id, label, sublabel, href }[] } | `authenticated` |
| Notification centre feed for current user | GET | `/v1/notifications` | — | AppNotification[] | `authenticated` |
| Mark notifications as read | POST | `/v1/notifications/read` | { ids: string[] \| "ALL" } | — | `authenticated` |
| Recent operational activity | GET | `/v1/activity` | ?terminalId&limit | ActivityItem[] | `dashboard:view` |
| Server-Sent Events stream (vacancy.*, call.*, board.*, compliance.*) | GET | `/v1/events` | — | text/event-stream; event: <topic>, data: JSON | `authenticated` |

### Employees

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Assignments for an employee | GET | `/v1/employees/:id/assignments` | — | Assignment[] | `employees:read` |
| Attendance records for an employee | GET | `/v1/employees/:id/attendance` | — | AttendanceRecord[] | `attendance:read` |
| Leave requests for an employee | GET | `/v1/employees/:id/leave-requests` | — | LeaveRequest[] | `leave:read` |
| Boards the employee belongs to | GET | `/v1/employees/:id/boards` | — | { boardId, boardName, position, type }[] | `boards:read` |

### Master data

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Update yard | PUT | `/v1/yards/:id` | Partial<Yard> | Yard | `masterdata:write` |
| Update train incl. delay / cancellation | PUT | `/v1/trains/:id` | Partial<Train> | Train | `masterdata:write` |
| Update job | PUT | `/v1/jobs/:id` | Partial<Job> | Job | `masterdata:write` |
| List positions | GET | `/v1/positions` | — | Position[] | `masterdata:read` |
| Create position | POST | `/v1/positions` | Omit<Position,"id"> | Position | `masterdata:write` |
| Update position | PUT | `/v1/positions/:id` | Partial<Position> | Position | `masterdata:write` |
| Update assignment type | PUT | `/v1/assignment-types/:id` | Partial<AssignmentType> | AssignmentType | `masterdata:write` |

### Crew boards

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Board ordering history | GET | `/v1/boards/:id/history` | — | BoardHistoryEntry[] | `boards:read` |
| Historical board state at a timestamp | GET | `/v1/boards/:id/snapshot` | ?at=ISO | Board | `boards:read` |

### Seniority

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Seniority roster | GET | `/v1/seniority/roster` | ?district&terminalId&craft&asOf | SeniorityEntry[] | `seniority:read` |
| Seniority districts | GET | `/v1/seniority/districts` | — | { code, name, terminals: string[] }[] | `seniority:read` |
| Tie-breaker configuration | GET | `/v1/seniority/tie-breakers` | — | TieBreakerRule[] | `seniority:read` |
| Update tie-breaker configuration | PUT | `/v1/seniority/tie-breakers` | TieBreakerRule[] | — | `seniority:write` |

### Qualifications

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Qualification catalogue | GET | `/v1/qualifications` | — | QualificationDef[] | `qualifications:read` |
| Add catalogue entry | POST | `/v1/qualifications` | QualificationDef | QualificationDef | `qualifications:write` |
| Employee qualification records with expiry | GET | `/v1/qualification-records` | ?employeeId&expiringWithinDays&kind | EmployeeQualification[] (sensitive records redacted unless qualifications:sensitive) | `qualifications:read` |
| Upload evidence document | POST | `/v1/qualification-records/:id/evidence` | multipart/form-data file | EmployeeQualification | `qualifications:write` |
| Verify / reject record | POST | `/v1/qualification-records/:id/verify` | { verification: VERIFIED\|REJECTED, note } | EmployeeQualification | `qualifications:verify` |

### Scheduling

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Modify / move assignment | PUT | `/v1/assignments/:id` | Partial<Assignment> | Assignment | `schedule:write` |
| Request replacement → creates vacancy | POST | `/v1/assignments/:id/replacement-request` | { reason } | Vacancy | `schedule:write` |
| Schedule templates | GET | `/v1/schedule-templates` | — | ScheduleTemplate[] | `schedule:read` |
| Create template | POST | `/v1/schedule-templates` | Omit<ScheduleTemplate,"id"> | ScheduleTemplate | `schedule:write` |
| Generate assignments from template | POST | `/v1/schedule-templates/:id/apply` | { from, to } | { created: number, conflicts: string[] } | `schedule:write` |

### Vacancies

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Vacancy event history | GET | `/v1/vacancies/:id/history` | — | AuditEvent[] | `vacancies:read` |

### Calling

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Active and recent calls | GET | `/v1/calls` | ?status&from&to | Call[] | `calls:read` |
| Cancel an in-progress call | POST | `/v1/calls/:id/cancel` | { reason } | — | `calls:initiate` |
| Supervised mode: approve contacting next candidate | POST | `/v1/calls/:id/advance` | — | Call | `calls:initiate` |

### Duty & rest

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Compliance overview for many employees | GET | `/v1/duty-rest` | ?terminalId&state | DutyRestStatus[] | `dutyrest:read` |
| List duty and rest exceptions | GET | `/v1/duty-rest/exceptions` | — | { id, status, employeeId, kind, startAt, endAt, vacancyId, justification, history?: { at, actor, action, note }[] }[] | `dutyrest:read` |
| Add duty and rest exception | POST | `/v1/duty-rest/exceptions` | { employeeId, kind, startAt, endAt, vacancyId, justification } | { id, status, employeeId, kind, startAt, endAt, vacancyId, justification, history?: { at, actor, action, note }[] } | `calls:override:request` |
| Change duty and rest exception | PUT | `/v1/duty-rest/exceptions/:id` | { employeeId, kind, startAt, endAt, vacancyId, justification } | { id, status, employeeId, kind, startAt, endAt, vacancyId, justification, history?: { at, actor, action, note }[] } | `calls:override:request` |
| Change status of duty and rest exception | POST | `/v1/duty-rest/exceptions/:id/status` | { status, reason? } | { id, status, employeeId, kind, startAt, endAt, vacancyId, justification, history?: { at, actor, action, note }[] } | `calls:override:request` |

### Rules

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Rule detail | GET | `/v1/rules/:id` | — | Rule | `rules:read` |
| Edit draft (creates new version) | PUT | `/v1/rules/:id` | Partial<Rule> | Rule | `rules:write` |
| Version history | GET | `/v1/rules/:id/versions` | — | Rule[] | `rules:read` |
| Enable or disable an approved rule | POST | `/v1/rules/:id/enabled` | { enabled: boolean, reason: string } | Rule (status ACTIVE or DISABLED) | `rules:approve` |
| Check a draft for conflicts with other rules | POST | `/v1/rules/validate` | { id?, type, scope, condition, outcome, priority, effectiveFrom, effectiveTo } | { valid: boolean, conflicts: { ruleId, ruleName, message }[], warnings: string[] } | `rules:write` |

### Leave

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Approved absences for calendar | GET | `/v1/leave-calendar` | ?from&to&terminalId | LeaveRequest[] | `leave:read` |
| Availability summary by day | GET | `/v1/availability` | ?from&to&terminalId | { date, available, onLeave, bookedOff, limit }[] | `leave:read` |
| Record absence, sick time or leave for an employee | POST | `/v1/leave-requests` | { employeeId, type, from, to, note } | LeaveRequest | `leave:write` |

### Vacation

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List vacation runs | GET | `/v1/vacation-runs` | — | VacationRun[] | `vacation:admin` |
| Reverse unpublished run | POST | `/v1/vacation-runs/:id/reverse` | { reason } | — | `vacation:publish` |
| Manual allocation override (pre-publication) | PUT | `/v1/vacation-runs/:id/allocations/:employeeId` | { weeks: {start,end}[], reason } | VacationRun | `vacation:admin` |
| Entitlements, periods, concurrency limits | GET | `/v1/vacation/settings` | — | { entitlements: {yearsService, weeks}[], periods: {name,start,end,maxConcurrent}[], autoAllocate: boolean } | `vacation:admin` |
| Update vacation settings | PUT | `/v1/vacation/settings` | — | — | `vacation:admin` |
| All employee preferences | GET | `/v1/vacation/preferences` | ?year&craft&terminalId | — | `vacation:admin` |

### Attendance

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Daily attendance records | GET | `/v1/attendance` | ?date&terminalId&status | AttendanceRecord[] | `attendance:read` |
| Manual time entry (requires approval) | POST | `/v1/attendance/manual` | { employeeId, date, orderedAt, onDutyAt, offDutyAt, reason } | — | `attendance:write` |
| Time correction requests | GET | `/v1/time-corrections` | — | TimeCorrection[] | `attendance:read` |
| Submit time correction | POST | `/v1/time-corrections` | — | — | `attendance:write` |
| Approve / deny time, mileage, overtime or correction | POST | `/v1/time-approvals/:id/decision` | { approved, note, kind } | — | `attendance:approve` |
| Mileage records | GET | `/v1/mileage` | — | MileageRecord[] | `attendance:read` |
| Overtime records | GET | `/v1/overtime` | — | OvertimeRecord[] | `attendance:read` |
| Overtime / mileage equalization summary | GET | `/v1/equalization` | — | EqualizationRow[] | `attendance:read` |
| Payroll export batch status | GET | `/v1/integration/payroll-export/batches` | — | PayrollExportBatch[] | `payroll:export` |

### Bidding

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List bid cycles | GET | `/v1/bid-cycles` | — | BidCycle[] | `bidding:read` |
| Bid cycle detail | GET | `/v1/bid-cycles/:id` | — | BidCycle | `bidding:read` |
| Submitted bids | GET | `/v1/bid-cycles/:id/bids` | — | { employeeId, employeeName, seniorityRank, rankedJobIds[], submittedAt, revisions }[] | `bidding:admin` |
| Published awards | GET | `/v1/bid-cycles/:id/awards` | — | BidAward[] | `bidding:read` |

### Self-service

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| My leave balances | GET | `/v1/me/leave-balances` | — | LeaveBalance[] | `self:read` |
| Notices | GET | `/v1/me/notices` | — | Notice[] | `self:read` |
| My board positions | GET | `/v1/me/board-position` | — | { boardId, boardName, position, total, ahead: number, estimatedCallAt }[] | `self:read` |
| My pending / recent call-outs | GET | `/v1/me/calls` | — | { attemptId, callId, vacancyLabel, startAt, expiresAt, status, outcome }[] | `self:read` |
| Accept / refuse call-out | POST | `/v1/me/calls/:attemptId/response` | { outcome: ACCEPTED\|REFUSED\|UNAVAILABLE, note } | — | `self:write` |
| Open cycles and my submitted bids | GET | `/v1/me/bids` | — | { cycle: BidCycle, jobs: Job[], rankedJobIds: string[], award?: BidAward }[] | `self:read` |
| My vacation preferences | GET | `/v1/me/vacation-preferences` | — | { year, choices: { start, end }[] } | `self:read` |
| Update vacation preferences | PUT | `/v1/me/vacation-preferences` | — | — | `self:write` |
| List availability periods | GET | `/v1/me/availability` | — | { id, status, kind, startAt, endAt, note, history?: { at, actor, action, note }[] }[] | `self:read` |
| Add availability period | POST | `/v1/me/availability` | { kind, startAt, endAt, note } | { id, status, kind, startAt, endAt, note, history?: { at, actor, action, note }[] } | `self:write` |
| Change availability period | PUT | `/v1/me/availability/:id` | { kind, startAt, endAt, note } | { id, status, kind, startAt, endAt, note, history?: { at, actor, action, note }[] } | `self:write` |
| Change status of availability period | POST | `/v1/me/availability/:id/status` | { status, reason? } | { id, status, kind, startAt, endAt, note, history?: { at, actor, action, note }[] } | `self:write` |
| List privacy requests | GET | `/v1/me/privacy-requests` | — | { id, status, kind, detail, dueAt, history?: { at, actor, action, note }[] }[] | `self:read` |
| Add privacy request | POST | `/v1/me/privacy-requests` | { kind, detail, dueAt } | { id, status, kind, detail, dueAt, history?: { at, actor, action, note }[] } | `self:write` |
| Change privacy request | PUT | `/v1/me/privacy-requests/:id` | { kind, detail, dueAt } | { id, status, kind, detail, dueAt, history?: { at, actor, action, note }[] } | `self:write` |
| Change status of privacy request | POST | `/v1/me/privacy-requests/:id/status` | { status, reason? } | { id, status, kind, detail, dueAt, history?: { at, actor, action, note }[] } | `self:write` |

### Approvals

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Unified approval queue | GET | `/v1/approvals` | ?kind&status | ApprovalItem[] | `approvals:read` |
| Approve / reject / escalate (multi-level) | POST | `/v1/approvals/:id/decision` | { decision: APPROVE\|REJECT\|ESCALATE, reasonCode, explanation } | ApprovalItem | `approvals:decide` |

### Reports

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Management analytics series | GET | `/v1/reports/analytics` | ?from&to&terminalId | — | `reports:read` |
| Run report definition (builder & standard reports) | POST | `/v1/reports/query` | { dataset, columns, filters, groupBy, aggregation, measure } | { columns: string[], rows: object[] } | `reports:read` |
| Saved reports | GET | `/v1/reports/saved` | — | SavedReport[] | `reports:read` |
| Save / schedule report | POST | `/v1/reports/saved` | SavedReport | — | `reports:write` |
| Server-side export (XLSX / PDF / CSV) | POST | `/v1/reports/export` | { definition, format } | binary file | `reports:export` |
| Crew required and available per day | GET | `/v1/reports/staffing-forecast` | ?from=date&to=date&terminalId&craft | { date, required, available, shortage }[] | `reports:read` |

### Administration

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Users | GET | `/v1/admin/users` | — | AppUser[] | `admin:users` |
| Update roles / terminals / status | PUT | `/v1/admin/users/:id` | Partial<AppUser> | — | `admin:users` |
| Provision user (Entra ID object id) | POST | `/v1/admin/users` | { email, roles, terminals } | — | `admin:users` |
| Roles and permissions | GET | `/v1/admin/roles` | — | RoleDef[] | `admin:roles` |
| Update role permissions | PUT | `/v1/admin/roles/:key` | { permissions: string[] } | — | `admin:roles` |
| Permission catalogue | GET | `/v1/admin/permissions` | — | { key, label, group }[] | `admin:roles` |
| Organisation settings | GET | `/v1/admin/settings` | — | OrgSettings | `admin:settings` |
| Update organisation settings | PUT | `/v1/admin/settings` | — | — | `admin:settings` |
| Notification templates | GET | `/v1/admin/notification-templates` | — | NotificationTemplate[] | `admin:notifications` |
| Update template | PUT | `/v1/admin/notification-templates/:id` | — | — | `admin:notifications` |
| Server-rendered template preview | POST | `/v1/admin/notification-templates/:id/preview` | { sample: Record<string,string> } | { subject, body } | `admin:notifications` |
| Notification delivery history | GET | `/v1/admin/notifications` | ?status&channel | NotificationLog[] | `admin:notifications` |
| Retry failed notification | POST | `/v1/admin/notifications/:id/retry` | — | — | `admin:notifications` |

### Privacy

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Retention policies | GET | `/v1/privacy/retention-policies` | — | RetentionPolicy[] | `privacy:admin` |
| Legal holds | GET | `/v1/privacy/legal-holds` | — | LegalHold[] | `privacy:admin` |
| Place legal hold | POST | `/v1/privacy/legal-holds` | — | — | `privacy:admin` |
| Access, correction, export and deletion requests | GET | `/v1/privacy/requests` | — | PrivacyRequest[] | `privacy:admin` |
| Update request status | POST | `/v1/privacy/requests/:id/status` | { status, note } | — | `privacy:admin` |
| Log a privacy request received from an employee | POST | `/v1/privacy/requests` | { kind: ACCESS\|CORRECTION\|EXPORT\|DELETION, employeeId, detail } | PrivacyRequest | `privacy:admin` |
| Change a retention period | PUT | `/v1/privacy/retention-policies/:id` | { retentionYears, action, basis, reason } | — | `privacy:admin` |
| Release a legal hold | POST | `/v1/privacy/legal-holds/:id/release` | { reason } | — | `privacy:admin` |

### Offline

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Submit outage log captured while offline (reviewed by supervisor) | POST | `/v1/outage-reports` | { startedAt, endedAt?, terminal, summary, manualCalls: {employee, vacancy, outcome, at}[] } | — | `offline:access` |

### Integrations

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Integration status cards | GET | `/v1/integrations` | — | Integration[] (credentials never returned) | `integrations:read` |
| Update non-secret configuration | PUT | `/v1/integrations/:key/config` | Record<string, string\|number\|boolean> | — | `integrations:admin` |
| Field mappings | GET | `/v1/integrations/:key/mappings` | — | FieldMapping[] | `integrations:read` |
| Save field mappings | PUT | `/v1/integrations/:key/mappings` | — | — | `integrations:admin` |
| Request connection test (executed server-side) | POST | `/v1/integrations/:key/test` | — | { ok: boolean, latencyMs, message } | `integrations:admin` |
| Synchronization history | GET | `/v1/integrations/:key/runs` | — | SyncRun[] | `integrations:read` |
| Failed message queue | GET | `/v1/integrations/failed-messages` | — | FailedMessage[] | `integrations:read` |
| Retry failed message | POST | `/v1/integrations/failed-messages/:id/retry` | — | — | `integrations:admin` |
| Reconciliation report | GET | `/v1/integrations/:key/reconciliation` | — | { source: number, crewrail: number, matched: number, missingInCrewRail: string[], missingInSource: string[], mismatched: {id, field, source, crewrail}[] } | `integrations:read` |
| Change how often an integration runs | PUT | `/v1/integrations/:key/schedule` | { enabled, frequency: EVERY_15_MINUTES\|HOURLY\|DAILY\|WEEKLY\|MONTHLY, time } | — | `integrations:admin` |
| Start a synchronization now | POST | `/v1/integrations/:key/sync` | — | SyncRun | `integrations:admin` |

### Operational updates

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List operational events | GET | `/v1/operational-events` | — | { id, status, type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description, history?: { at, actor, action, note }[] }[] | `ops:read` |
| Add operational event | POST | `/v1/operational-events` | { type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description } | { id, status, type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description, history?: { at, actor, action, note }[] } | `ops:write` |
| Change operational event | PUT | `/v1/operational-events/:id` | { type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description } | { id, status, type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description, history?: { at, actor, action, note }[] } | `ops:write` |
| Change status of operational event | POST | `/v1/operational-events/:id/status` | { status, reason? } | { id, status, type, severity, terminalId, trainId, jobId, assignmentId, occurredAt, delayMinutes, description, history?: { at, actor, action, note }[] } | `ops:write` |
| Assignments and crew affected by an event | GET | `/v1/operational-events/:id/impact` | — | { assignments: { id, jobName, position, employeeName, start, end, status }[], crew: { employeeId, name, availability, availableAt }[], vacancyIds: string[] } | `ops:read` |

### Notifications

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List notices | GET | `/v1/notices` | — | { id, status, title, body, severity, audience, terminalId, craft, publishAt, requiresAck, history?: { at, actor, action, note }[] }[] | `admin:notifications` |
| Add notice | POST | `/v1/notices` | { title, body, severity, audience, terminalId, craft, publishAt, requiresAck } | { id, status, title, body, severity, audience, terminalId, craft, publishAt, requiresAck, history?: { at, actor, action, note }[] } | `admin:notifications` |
| Change notice | PUT | `/v1/notices/:id` | { title, body, severity, audience, terminalId, craft, publishAt, requiresAck } | { id, status, title, body, severity, audience, terminalId, craft, publishAt, requiresAck, history?: { at, actor, action, note }[] } | `admin:notifications` |
| Change status of notice | POST | `/v1/notices/:id/status` | { status, reason? } | { id, status, title, body, severity, audience, terminalId, craft, publishAt, requiresAck, history?: { at, actor, action, note }[] } | `admin:notifications` |
| Who has acknowledged a notice | GET | `/v1/notices/:id/acknowledgements` | — | { recipients: number, acknowledged: { employeeId, name, at }[] } | `admin:notifications` |
| List escalation rules | GET | `/v1/admin/escalation-rules` | — | { id, status, name, trigger, afterMinutes, channel, recipientRole, repeat, history?: { at, actor, action, note }[] }[] | `admin:notifications` |
| Add escalation rule | POST | `/v1/admin/escalation-rules` | { name, trigger, afterMinutes, channel, recipientRole, repeat } | { id, status, name, trigger, afterMinutes, channel, recipientRole, repeat, history?: { at, actor, action, note }[] } | `admin:notifications` |
| Change escalation rule | PUT | `/v1/admin/escalation-rules/:id` | { name, trigger, afterMinutes, channel, recipientRole, repeat } | { id, status, name, trigger, afterMinutes, channel, recipientRole, repeat, history?: { at, actor, action, note }[] } | `admin:notifications` |
| Change status of escalation rule | POST | `/v1/admin/escalation-rules/:id/status` | { status, reason? } | { id, status, name, trigger, afterMinutes, channel, recipientRole, repeat, history?: { at, actor, action, note }[] } | `admin:notifications` |
| Email, SMS, voice and in-app channel settings | GET | `/v1/admin/notification-channels` | — | { channel, enabled, sender, retries, retryMinutes, respectQuietHours, providerStatus }[] (credentials never returned) | `admin:notifications` |
| Change channel settings | PUT | `/v1/admin/notification-channels/:channel` | { enabled, sender, retries, retryMinutes, respectQuietHours } | — | `admin:notifications` |

### Data ownership

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List data exports | GET | `/v1/data-exports` | — | { id, status, name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt?, history?: { at, actor, action, note }[] }[] | `reports:export` |
| Add data export | POST | `/v1/data-exports` | { name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt? } | { id, status, name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt?, history?: { at, actor, action, note }[] } | `reports:export` |
| Change data export | PUT | `/v1/data-exports/:id` | { name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt? } | { id, status, name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt?, history?: { at, actor, action, note }[] } | `reports:export` |
| Change status of data export | POST | `/v1/data-exports/:id/status` | { status, reason? } | { id, status, name, scope: string[], format, from, to, includeHistory, sizeBytes?, downloadUrl?, expiresAt?, history?: { at, actor, action, note }[] } | `reports:export` |

### Service

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Environment, release, data location, support and recovery information | GET | `/v1/service-info` | — | { environment, version, releasedAt, components: { name, status, since }[], availability: { targetPercent, last30DaysPercent, maintenanceWindow }, dataLocations: { purpose, provider, region, country }[], support: { hours, email, phone, severities: { level, definition, response, restoration }[] }, recovery: { backupFrequency, lastBackupAt, lastRestoreTestAt, rpo, rto } } | `authenticated` |

### Optional: motor coach

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List coach routes | GET | `/v1/coach/routes` | — | { id, status, code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications, history?: { at, actor, action, note }[] }[] | `coach:read` |
| Add coach route | POST | `/v1/coach/routes` | { code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications } | { id, status, code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications, history?: { at, actor, action, note }[] } | `coach:write` |
| Change coach route | PUT | `/v1/coach/routes/:id` | { code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications } | { id, status, code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications, history?: { at, actor, action, note }[] } | `coach:write` |
| Change status of coach route | POST | `/v1/coach/routes/:id/status` | { status, reason? } | { id, status, code, name, origin, destination, distanceKm, durationMinutes, requiredQualifications, history?: { at, actor, action, note }[] } | `coach:write` |
| List coach drivers | GET | `/v1/coach/drivers` | — | { id, status, name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId, history?: { at, actor, action, note }[] }[] | `coach:read` |
| Add coach driver | POST | `/v1/coach/drivers` | { name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId } | { id, status, name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId, history?: { at, actor, action, note }[] } | `coach:write` |
| Change coach driver | PUT | `/v1/coach/drivers/:id` | { name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId } | { id, status, name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId, history?: { at, actor, action, note }[] } | `coach:write` |
| Change status of coach driver | POST | `/v1/coach/drivers/:id/status` | { status, reason? } | { id, status, name, employeeId, licenceClass, licenceExpiresOn, medicalExpiresOn, qualifications, baseTerminalId, history?: { at, actor, action, note }[] } | `coach:write` |
| List coach trips | GET | `/v1/coach/trips` | — | { id, status, routeId, driverId, vehicle, startAt, endAt, note, history?: { at, actor, action, note }[] }[] | `coach:read` |
| Add coach trip | POST | `/v1/coach/trips` | { routeId, driverId, vehicle, startAt, endAt, note } | { id, status, routeId, driverId, vehicle, startAt, endAt, note, history?: { at, actor, action, note }[] } | `coach:write` |
| Change coach trip | PUT | `/v1/coach/trips/:id` | { routeId, driverId, vehicle, startAt, endAt, note } | { id, status, routeId, driverId, vehicle, startAt, endAt, note, history?: { at, actor, action, note }[] } | `coach:write` |
| Change status of coach trip | POST | `/v1/coach/trips/:id/status` | { status, reason? } | { id, status, routeId, driverId, vehicle, startAt, endAt, note, history?: { at, actor, action, note }[] } | `coach:write` |
| List driver calls | GET | `/v1/coach/calls` | — | { id, status, tripId, driverId, channel, calledAt, note, history?: { at, actor, action, note }[] }[] | `coach:read` |
| Add driver call | POST | `/v1/coach/calls` | { tripId, driverId, channel, calledAt, note } | { id, status, tripId, driverId, channel, calledAt, note, history?: { at, actor, action, note }[] } | `coach:write` |
| Change driver call | PUT | `/v1/coach/calls/:id` | { tripId, driverId, channel, calledAt, note } | { id, status, tripId, driverId, channel, calledAt, note, history?: { at, actor, action, note }[] } | `coach:write` |
| Change status of driver call | POST | `/v1/coach/calls/:id/status` | { status, reason? } | { id, status, tripId, driverId, channel, calledAt, note, history?: { at, actor, action, note }[] } | `coach:write` |

### Optional: rail safety

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List safety occurrences | GET | `/v1/safety/occurrences` | — | { id, status, title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction, history?: { at, actor, action, note }[] }[] | `safety:read` |
| Add safety occurrence | POST | `/v1/safety/occurrences` | { title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction } | { id, status, title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction, history?: { at, actor, action, note }[] } | `safety:report` |
| Change safety occurrence | PUT | `/v1/safety/occurrences/:id` | { title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction } | { id, status, title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction, history?: { at, actor, action, note }[] } | `safety:report` |
| Change status of safety occurrence | POST | `/v1/safety/occurrences/:id/status` | { status, reason? } | { id, status, title, type, severity, occurredAt, terminalId, location, trainId, description, immediateAction, history?: { at, actor, action, note }[] } | `safety:report` |
| List incidents | GET | `/v1/safety/incidents` | — | { id, status, title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description, history?: { at, actor, action, note }[] }[] | `safety:read` |
| Add incident | POST | `/v1/safety/incidents` | { title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description } | { id, status, title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description, history?: { at, actor, action, note }[] } | `safety:manage` |
| Change incident | PUT | `/v1/safety/incidents/:id` | { title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description } | { id, status, title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description, history?: { at, actor, action, note }[] } | `safety:manage` |
| Change status of incident | POST | `/v1/safety/incidents/:id/status` | { status, reason? } | { id, status, title, occurrenceId, classification, severity, occurredAt, ownerId, reportable, description, history?: { at, actor, action, note }[] } | `safety:manage` |
| List investigations | GET | `/v1/safety/investigations` | — | { id, status, title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause, history?: { at, actor, action, note }[] }[] | `safety:read` |
| Add investigation | POST | `/v1/safety/investigations` | { title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause } | { id, status, title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause, history?: { at, actor, action, note }[] } | `safety:manage` |
| Change investigation | PUT | `/v1/safety/investigations/:id` | { title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause } | { id, status, title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause, history?: { at, actor, action, note }[] } | `safety:manage` |
| Change status of investigation | POST | `/v1/safety/investigations/:id/status` | { status, reason? } | { id, status, title, incidentId, leadId, startedOn, dueOn, method, findings, rootCause, history?: { at, actor, action, note }[] } | `safety:manage` |
| List corrective actions | GET | `/v1/safety/corrective-actions` | — | { id, status, title, investigationId, ownerId, priority, dueOn, description, verification, history?: { at, actor, action, note }[] }[] | `safety:read` |
| Add corrective action | POST | `/v1/safety/corrective-actions` | { title, investigationId, ownerId, priority, dueOn, description, verification } | { id, status, title, investigationId, ownerId, priority, dueOn, description, verification, history?: { at, actor, action, note }[] } | `safety:manage` |
| Change corrective action | PUT | `/v1/safety/corrective-actions/:id` | { title, investigationId, ownerId, priority, dueOn, description, verification } | { id, status, title, investigationId, ownerId, priority, dueOn, description, verification, history?: { at, actor, action, note }[] } | `safety:manage` |
| Change status of corrective action | POST | `/v1/safety/corrective-actions/:id/status` | { status, reason? } | { id, status, title, investigationId, ownerId, priority, dueOn, description, verification, history?: { at, actor, action, note }[] } | `safety:manage` |

### Optional: regulatory compliance

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List certificates | GET | `/v1/regulatory/certificates` | — | { id, status, name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note, history?: { at, actor, action, note }[] }[] | `regulatory:read` |
| Add certificate | POST | `/v1/regulatory/certificates` | { name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note } | { id, status, name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note, history?: { at, actor, action, note }[] } | `regulatory:write` |
| Change certificate | PUT | `/v1/regulatory/certificates/:id` | { name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note } | { id, status, name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note, history?: { at, actor, action, note }[] } | `regulatory:write` |
| Change status of certificate | POST | `/v1/regulatory/certificates/:id/status` | { status, reason? } | { id, status, name, holderType, employeeId, reference, authority, issuedOn, expiresOn, note, history?: { at, actor, action, note }[] } | `regulatory:write` |
| List renewal reminders | GET | `/v1/regulatory/reminders` | — | { id, status, name, appliesTo, daysBefore, channel, recipientRole, history?: { at, actor, action, note }[] }[] | `regulatory:read` |
| Add renewal reminder | POST | `/v1/regulatory/reminders` | { name, appliesTo, daysBefore, channel, recipientRole } | { id, status, name, appliesTo, daysBefore, channel, recipientRole, history?: { at, actor, action, note }[] } | `regulatory:write` |
| Change renewal reminder | PUT | `/v1/regulatory/reminders/:id` | { name, appliesTo, daysBefore, channel, recipientRole } | { id, status, name, appliesTo, daysBefore, channel, recipientRole, history?: { at, actor, action, note }[] } | `regulatory:write` |
| Change status of renewal reminder | POST | `/v1/regulatory/reminders/:id/status` | { status, reason? } | { id, status, name, appliesTo, daysBefore, channel, recipientRole, history?: { at, actor, action, note }[] } | `regulatory:write` |

### Optional: training

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List courses | GET | `/v1/training/courses` | — | { id, status, code, title, category, delivery, durationHours, validityMonths, competencies, description, history?: { at, actor, action, note }[] }[] | `training:read` |
| Add course | POST | `/v1/training/courses` | { code, title, category, delivery, durationHours, validityMonths, competencies, description } | { id, status, code, title, category, delivery, durationHours, validityMonths, competencies, description, history?: { at, actor, action, note }[] } | `training:write` |
| Change course | PUT | `/v1/training/courses/:id` | { code, title, category, delivery, durationHours, validityMonths, competencies, description } | { id, status, code, title, category, delivery, durationHours, validityMonths, competencies, description, history?: { at, actor, action, note }[] } | `training:write` |
| Change status of course | POST | `/v1/training/courses/:id/status` | { status, reason? } | { id, status, code, title, category, delivery, durationHours, validityMonths, competencies, description, history?: { at, actor, action, note }[] } | `training:write` |
| List employee competencys | GET | `/v1/training/competencies` | — | { id, status, employeeId, competency, level, assessedOn, assessor, expiresOn, note, history?: { at, actor, action, note }[] }[] | `training:read` |
| Add employee competency | POST | `/v1/training/competencies` | { employeeId, competency, level, assessedOn, assessor, expiresOn, note } | { id, status, employeeId, competency, level, assessedOn, assessor, expiresOn, note, history?: { at, actor, action, note }[] } | `training:write` |
| Change employee competency | PUT | `/v1/training/competencies/:id` | { employeeId, competency, level, assessedOn, assessor, expiresOn, note } | { id, status, employeeId, competency, level, assessedOn, assessor, expiresOn, note, history?: { at, actor, action, note }[] } | `training:write` |
| Change status of employee competency | POST | `/v1/training/competencies/:id/status` | { status, reason? } | { id, status, employeeId, competency, level, assessedOn, assessor, expiresOn, note, history?: { at, actor, action, note }[] } | `training:write` |
| List training sessions | GET | `/v1/training/sessions` | — | { id, status, title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees, history?: { at, actor, action, note }[] }[] | `training:read` |
| Add training session | POST | `/v1/training/sessions` | { title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees } | { id, status, title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees, history?: { at, actor, action, note }[] } | `training:write` |
| Change training session | PUT | `/v1/training/sessions/:id` | { title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees } | { id, status, title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees, history?: { at, actor, action, note }[] } | `training:write` |
| Change status of training session | POST | `/v1/training/sessions/:id/status` | { status, reason? } | { id, status, title, courseId, terminalId, instructor, startAt, endAt, capacity, attendees, history?: { at, actor, action, note }[] } | `training:write` |
| List completion records | GET | `/v1/training/completions` | — | { id, status, employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber, history?: { at, actor, action, note }[] }[] | `training:read` |
| Add completion record | POST | `/v1/training/completions` | { employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber } | { id, status, employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber, history?: { at, actor, action, note }[] } | `training:write` |
| Change completion record | PUT | `/v1/training/completions/:id` | { employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber } | { id, status, employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber, history?: { at, actor, action, note }[] } | `training:write` |
| Change status of completion record | POST | `/v1/training/completions/:id/status` | { status, reason? } | { id, status, employeeId, courseId, completedOn, result, score, expiresOn, certificateNumber, history?: { at, actor, action, note }[] } | `training:write` |
| List recurring requirements | GET | `/v1/training/requirements` | — | { id, status, name, courseId, crafts, intervalMonths, graceDays, blocksAssignment, history?: { at, actor, action, note }[] }[] | `training:read` |
| Add recurring requirement | POST | `/v1/training/requirements` | { name, courseId, crafts, intervalMonths, graceDays, blocksAssignment } | { id, status, name, courseId, crafts, intervalMonths, graceDays, blocksAssignment, history?: { at, actor, action, note }[] } | `training:write` |
| Change recurring requirement | PUT | `/v1/training/requirements/:id` | { name, courseId, crafts, intervalMonths, graceDays, blocksAssignment } | { id, status, name, courseId, crafts, intervalMonths, graceDays, blocksAssignment, history?: { at, actor, action, note }[] } | `training:write` |
| Change status of recurring requirement | POST | `/v1/training/requirements/:id/status` | { status, reason? } | { id, status, name, courseId, crafts, intervalMonths, graceDays, blocksAssignment, history?: { at, actor, action, note }[] } | `training:write` |

### Optional: workforce groups

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| List workforce groups | GET | `/v1/workforce-groups` | — | { id, status, name, kind, terminalId, contactEmail, positions, minimumStaff, history?: { at, actor, action, note }[] }[] | `groups:read` |
| Add workforce group | POST | `/v1/workforce-groups` | { name, kind, terminalId, contactEmail, positions, minimumStaff } | { id, status, name, kind, terminalId, contactEmail, positions, minimumStaff, history?: { at, actor, action, note }[] } | `groups:write` |
| Change workforce group | PUT | `/v1/workforce-groups/:id` | { name, kind, terminalId, contactEmail, positions, minimumStaff } | { id, status, name, kind, terminalId, contactEmail, positions, minimumStaff, history?: { at, actor, action, note }[] } | `groups:write` |
| Change status of workforce group | POST | `/v1/workforce-groups/:id/status` | { status, reason? } | { id, status, name, kind, terminalId, contactEmail, positions, minimumStaff, history?: { at, actor, action, note }[] } | `groups:write` |
| List shifts | GET | `/v1/workforce-groups/shifts` | — | { id, status, groupId, position, employeeId, startAt, endAt, note, history?: { at, actor, action, note }[] }[] | `groups:read` |
| Add shift | POST | `/v1/workforce-groups/shifts` | { groupId, position, employeeId, startAt, endAt, note } | { id, status, groupId, position, employeeId, startAt, endAt, note, history?: { at, actor, action, note }[] } | `groups:write` |
| Change shift | PUT | `/v1/workforce-groups/shifts/:id` | { groupId, position, employeeId, startAt, endAt, note } | { id, status, groupId, position, employeeId, startAt, endAt, note, history?: { at, actor, action, note }[] } | `groups:write` |
| Change status of shift | POST | `/v1/workforce-groups/shifts/:id/status` | { status, reason? } | { id, status, groupId, position, employeeId, startAt, endAt, note, history?: { at, actor, action, note }[] } | `groups:write` |

### Optional: advanced analytics

| Function | Method | Suggested path | Request | Response | UI permission |
|---|---|---|---|---|---|
| Demand forecast with its range | GET | `/v1/analytics/demand` | ?from=date&to=date&terminalId | { date, actual: number\|null, forecast, low, high }[] | `analytics:read` |
| Expected staffing shortages | GET | `/v1/analytics/shortages` | — | { terminalName, craft, weekOf, required, available, shortage }[] | `analytics:read` |
| Fatigue risk as scored by the backend model | GET | `/v1/analytics/fatigue` | — | { employeeId, employeeName, score, level: LOW\|MODERATE\|HIGH, factors: string[], evaluatedAt, modelVersion }[] | `analytics:read` |
| List planning scenarios | GET | `/v1/analytics/scenarios` | — | { id, status, name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note, history?: { at, actor, action, note }[] }[] | `analytics:read` |
| Add planning scenario | POST | `/v1/analytics/scenarios` | { name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note } | { id, status, name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note, history?: { at, actor, action, note }[] } | `analytics:plan` |
| Change planning scenario | PUT | `/v1/analytics/scenarios/:id` | { name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note } | { id, status, name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note, history?: { at, actor, action, note }[] } | `analytics:plan` |
| Change status of planning scenario | POST | `/v1/analytics/scenarios/:id/status` | { status, reason? } | { id, status, name, terminalId, craft, from, to, demandChangePercent, headcountChange, resultRequired?, resultAvailable?, resultShortage?, note, history?: { at, actor, action, note }[] } | `analytics:plan` |
