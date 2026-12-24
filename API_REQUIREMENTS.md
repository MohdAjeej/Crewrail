# CrewRail — API Requirements

> **Generated** from `src/lib/api/endpoints.ts` by `node scripts/gen-api-requirements.mjs`. Do not edit by hand.

The frontend calls the backend **only** through this registry. Each endpoint is either:

- **Available** — present in the backend team's *Crew Rail API* Postman collection (base `http://localhost:8082`). In `hybrid` mode these always go to the real backend.
- **Proposed** — needed by a screen in the specification but not yet in the Postman collection. In `hybrid`/`mock` mode (development only) these are served by Mock Service Worker with synthetic data and every screen using them shows a **MOCK** badge. In production (`live`) they are called on the backend and the UI shows a normal error state until the backend implements them.

| | Count |
|---|---|
| Available (Postman) | 41 |
| Proposed (backend work required) | 137 |
| **Total** | **178** |

## Cross-cutting contract

| Concern | Requirement |
|---|---|
| Identity | Every request sends `X-Actor-Id` (current Postman contract). When Entra ID is enabled the request also carries `Authorization: Bearer <access token>` for the configured API scope. The backend must validate the token and **must not trust `X-Actor-Id` alone in production**. |
| Authorization | The backend is authoritative for every protected action. The permission column below is what the UI uses to hide/disable controls only. |
| Idempotency | Endpoints marked ⟳ receive an `Idempotency-Key` (UUID) header; the backend must de-duplicate retries. |
| Correlation | Every request sends `X-Request-Id`; please echo it as `x-request-id` on errors (shown to users for support). |
| Errors | RFC 7807 problem+json preferred: `{ title, detail, status, errors?: [{ field, message }] \| { field: string[] } }`. 400/422 → field errors on forms; 409 → business conflict shown verbatim; 5xx messages are never shown raw. |
| Lists | Either `T[]`, `{ items: T[] }` or Spring `Page<T>` (`content`) are accepted. |
| Time | All timestamps ISO-8601 with offset/UTC. The UI renders in `America/Toronto` explicitly. |
| Compliance | Eligibility, duty/rest limits, rule outcomes, award allocation and hard stops are computed **only** by the backend. The UI displays results and explanations verbatim. |
| Payroll | Export of time events only; no pay calculations are performed or expected by the UI. |

## Endpoints by module

### Session

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/me/session` | `authenticated` | Current user, roles, effective permissions and terminals | — | { id, name, email, roles: RoleKey[], permissions: string[], terminals: string[], employeeId? } | Required so the UI can rely on backend-authoritative permissions instead of the role→permission fallback table. <sub>`session.me`</sub> |
| 🟡 Proposed | GET | `/v1/search` | `authenticated` | Global search across employees, trains, vacancies, boards | ?q=string&limit=number | { results: { type, id, label, sublabel, href }[] } |  <sub>`search.global`</sub> |
| 🟡 Proposed | GET | `/v1/notifications` | `authenticated` | Notification centre feed for current user | — | AppNotification[] |  <sub>`notifications.list`</sub> |
| 🟡 Proposed | POST | `/v1/notifications/read` | `authenticated` | Mark notifications as read | { ids: string[] \| "ALL" } | — |  <sub>`notifications.markRead`</sub> |
| 🟡 Proposed | GET | `/v1/activity` | `dashboard:view` | Recent operational activity | ?terminalId&limit | ActivityItem[] |  <sub>`activity.list`</sub> |
| 🟡 Proposed | GET | `/v1/events` | `authenticated` | Server-Sent Events stream (vacancy.*, call.*, board.*, compliance.*) | — | text/event-stream; event: <topic>, data: JSON | Until available the UI falls back to polling. <sub>`events.stream`</sub> |

### Employees

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/api/employees` | `employees:read` | List employees | (proposed) ?q&craft&terminalId&status&page&pageSize&sort | Employee[] (proposed: Page<Employee>) | Postman has no pagination/filter params; UI paginates client-side until server-side pagination is added. <sub>`employees.list`</sub> |
| ✅ Available | POST | `/api/employees` | `employees:write` | Create employee | { number, name, craft, seniorityDate, seniorityRank, qualifications[] } (+ proposed: email, phone, designation, homeTerminalId, joiningDate, status, contactPreferences, restrictions) | Employee |  <sub>`employees.create`</sub> |
| ✅ Available | GET | `/api/employees/:id` | `employees:read` | Get employee by id | — | Employee |  <sub>`employees.get`</sub> |
| 🟡 Proposed | PUT | `/api/employees/:id` | `employees:write` | Update employee profile fields (effective-dated) | Partial<EmployeeInput> & { effectiveFrom: date, reason: string } | Employee |  <sub>`employees.update`</sub> |
| ✅ Available | PUT | `/api/employees/:id/seniority` | `seniority:write` | Update seniority date / rank | { seniorityDate, seniorityRank } | Employee |  <sub>`employees.updateSeniority`</sub> |
| ✅ Available | PUT | `/api/employees/:id/qualifications` | `qualifications:write` | Replace qualification codes | { qualifications: string[] } | Employee |  <sub>`employees.updateQualifications`</sub> |
| 🟡 Proposed | GET | `/api/employees/:id/history` | `employees:read` | Effective-dated change history | — | EmployeeHistoryEntry[] |  <sub>`employees.history`</sub> |
| 🟡 Proposed | GET | `/v1/employees/:id/assignments` | `employees:read` | Assignments for an employee | — | Assignment[] |  <sub>`employees.assignments`</sub> |
| 🟡 Proposed | GET | `/v1/employees/:id/attendance` | `attendance:read` | Attendance records for an employee | — | AttendanceRecord[] |  <sub>`employees.attendance`</sub> |
| 🟡 Proposed | GET | `/v1/employees/:id/leave-requests` | `leave:read` | Leave requests for an employee | — | LeaveRequest[] |  <sub>`employees.leave`</sub> |
| 🟡 Proposed | GET | `/v1/employees/:id/boards` | `boards:read` | Boards the employee belongs to | — | { boardId, boardName, position, type }[] |  <sub>`employees.boards`</sub> |

### Master data

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/terminals` | `masterdata:read` | List terminals | — | Terminal[] |  <sub>`terminals.list`</sub> |
| ✅ Available | POST | `/v1/terminals` | `masterdata:write` | Create terminal | { code, name } | Terminal |  <sub>`terminals.create`</sub> |
| 🟡 Proposed | PUT | `/v1/terminals/:id` | `masterdata:write` | Update terminal / status | Partial<Terminal> | Terminal |  <sub>`terminals.update`</sub> |
| 🟡 Proposed | GET | `/v1/yards` | `masterdata:read` | List yards | — | Yard[] |  <sub>`yards.list`</sub> |
| 🟡 Proposed | POST | `/v1/yards` | `masterdata:write` | Create yard | Omit<Yard,"id"> | Yard |  <sub>`yards.create`</sub> |
| 🟡 Proposed | PUT | `/v1/yards/:id` | `masterdata:write` | Update yard | Partial<Yard> | Yard |  <sub>`yards.update`</sub> |
| 🟡 Proposed | GET | `/v1/trains` | `masterdata:read` | List trains | — | Train[] |  <sub>`trains.list`</sub> |
| 🟡 Proposed | POST | `/v1/trains` | `masterdata:write` | Create train | Omit<Train,"id"> | Train |  <sub>`trains.create`</sub> |
| 🟡 Proposed | PUT | `/v1/trains/:id` | `masterdata:write` | Update train incl. delay / cancellation | Partial<Train> | Train |  <sub>`trains.update`</sub> |
| 🟡 Proposed | GET | `/v1/jobs` | `masterdata:read` | List jobs | — | Job[] |  <sub>`jobs.list`</sub> |
| 🟡 Proposed | POST | `/v1/jobs` | `masterdata:write` | Create job | Omit<Job,"id"> | Job |  <sub>`jobs.create`</sub> |
| 🟡 Proposed | PUT | `/v1/jobs/:id` | `masterdata:write` | Update job | Partial<Job> | Job |  <sub>`jobs.update`</sub> |
| 🟡 Proposed | GET | `/v1/positions` | `masterdata:read` | List positions | — | Position[] |  <sub>`positions.list`</sub> |
| 🟡 Proposed | POST | `/v1/positions` | `masterdata:write` | Create position | Omit<Position,"id"> | Position |  <sub>`positions.create`</sub> |
| 🟡 Proposed | PUT | `/v1/positions/:id` | `masterdata:write` | Update position | Partial<Position> | Position |  <sub>`positions.update`</sub> |
| 🟡 Proposed | GET | `/v1/assignment-types` | `masterdata:read` | List assignment types | — | AssignmentType[] |  <sub>`assignmentTypes.list`</sub> |
| 🟡 Proposed | POST | `/v1/assignment-types` | `masterdata:write` | Create assignment type | Omit<AssignmentType,"id"> | AssignmentType |  <sub>`assignmentTypes.create`</sub> |
| 🟡 Proposed | PUT | `/v1/assignment-types/:id` | `masterdata:write` | Update assignment type | Partial<AssignmentType> | AssignmentType |  <sub>`assignmentTypes.update`</sub> |

### Crew boards

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/boards` | `boards:read` | List boards (filter by terminal/type) | ?terminalId&type | Board[] (members optional) |  <sub>`boards.list`</sub> |
| ✅ Available | POST | `/v1/boards` | `boards:write` | Create board | { name, terminalId, ordering: FIFO\|SENIORITY\|ROTATION } (+ proposed: type, craft) | Board |  <sub>`boards.create`</sub> |
| ✅ Available | GET | `/v1/boards/:id` | `boards:read` | Get board with ordered members | — | Board (members ordered by backend) |  <sub>`boards.get`</sub> |
| 🟡 Proposed | PUT | `/v1/boards/:id` | `boards:write` | Update board configuration | Partial<Board> | Board |  <sub>`boards.update`</sub> |
| ✅ Available | PUT | `/v1/boards/:id/members/:employeeId` | `boards:write` | Add employee to board | — | Board |  <sub>`boards.addMember`</sub> |
| 🟡 Proposed | DELETE | `/v1/boards/:id/members/:employeeId` | `boards:write` | Remove employee from board | ?reason | Board |  <sub>`boards.removeMember`</sub> |
| 🟡 Proposed | GET | `/v1/boards/:id/history` | `boards:read` | Board ordering history | — | BoardHistoryEntry[] |  <sub>`boards.history`</sub> |
| 🟡 Proposed | GET | `/v1/boards/:id/snapshot` | `boards:read` | Historical board state at a timestamp | ?at=ISO | Board |  <sub>`boards.snapshot`</sub> |

### Seniority

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/seniority/roster` | `seniority:read` | Seniority roster | ?district&terminalId&craft&asOf | SeniorityEntry[] |  <sub>`seniority.roster`</sub> |
| 🟡 Proposed | GET | `/v1/seniority/districts` | `seniority:read` | Seniority districts | — | { code, name, terminals: string[] }[] |  <sub>`seniority.districts`</sub> |
| 🟡 Proposed | GET | `/v1/seniority/tie-breakers` | `seniority:read` | Tie-breaker configuration | — | TieBreakerRule[] |  <sub>`seniority.tieBreakers`</sub> |
| 🟡 Proposed | PUT | `/v1/seniority/tie-breakers` | `seniority:write` | Update tie-breaker configuration | TieBreakerRule[] | — |  <sub>`seniority.updateTieBreakers`</sub> |

### Qualifications

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/qualifications` | `qualifications:read` | Qualification catalogue | — | QualificationDef[] |  <sub>`qualifications.catalogue`</sub> |
| 🟡 Proposed | POST | `/v1/qualifications` | `qualifications:write` | Add catalogue entry | QualificationDef | QualificationDef |  <sub>`qualifications.createDef`</sub> |
| 🟡 Proposed | GET | `/v1/qualification-records` | `qualifications:read` | Employee qualification records with expiry | ?employeeId&expiringWithinDays&kind | EmployeeQualification[] (sensitive records redacted unless qualifications:sensitive) |  <sub>`qualifications.records`</sub> |
| 🟡 Proposed | POST | `/v1/qualification-records/:id/evidence` | `qualifications:write` | Upload evidence document | multipart/form-data file | EmployeeQualification |  <sub>`qualifications.uploadEvidence`</sub> |
| 🟡 Proposed | POST | `/v1/qualification-records/:id/verify` | `qualifications:verify` | Verify / reject record | { verification: VERIFIED\|REJECTED, note } | EmployeeQualification |  <sub>`qualifications.verify`</sub> |

### Scheduling

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/assignments` | `schedule:read` | Assignments in a date range | ?from&to&terminalId&employeeId&trainId | Assignment[] |  <sub>`schedule.list`</sub> |
| 🟡 Proposed ⟳ | POST | `/v1/assignments` | `schedule:write` | Create assignment (regular/temporary/relief/deadhead) | Omit<Assignment,"id"\|"warnings"> | Assignment |  <sub>`schedule.create`</sub> |
| 🟡 Proposed | PUT | `/v1/assignments/:id` | `schedule:write` | Modify / move assignment | Partial<Assignment> | Assignment |  <sub>`schedule.update`</sub> |
| 🟡 Proposed | POST | `/v1/assignments/:id/cancel` | `schedule:write` | Cancel assignment | { reason } | — |  <sub>`schedule.cancel`</sub> |
| 🟡 Proposed | POST | `/v1/assignments/validate` | `schedule:read` | Backend validation (conflicts, qualifications, duty/rest) before commit | Partial<Assignment> | ScheduleValidation |  <sub>`schedule.validate`</sub> |
| 🟡 Proposed | POST | `/v1/assignments/:id/replacement-request` | `schedule:write` | Request replacement → creates vacancy | { reason } | Vacancy |  <sub>`schedule.replacement`</sub> |
| 🟡 Proposed | GET | `/v1/schedule-templates` | `schedule:read` | Schedule templates | — | ScheduleTemplate[] |  <sub>`schedule.templates`</sub> |
| 🟡 Proposed | POST | `/v1/schedule-templates` | `schedule:write` | Create template | Omit<ScheduleTemplate,"id"> | ScheduleTemplate |  <sub>`schedule.createTemplate`</sub> |
| 🟡 Proposed | POST | `/v1/schedule-templates/:id/apply` | `schedule:write` | Generate assignments from template | { from, to } | { created: number, conflicts: string[] } |  <sub>`schedule.applyTemplate`</sub> |

### Vacancies

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/vacancies` | `vacancies:read` | List open vacancies | (proposed) ?status&terminalId&boardId | Vacancy[] |  <sub>`vacancies.listOpen`</sub> |
| ✅ Available | POST | `/v1/vacancies` | `vacancies:write` | Create vacancy | { jobId, boardId, startAt, expectedMinutes, requiredQualifications[] } (+ proposed: priority, reason, position) | Vacancy |  <sub>`vacancies.create`</sub> |
| ✅ Available | GET | `/v1/vacancies/:id/eligible-crew` | `vacancies:read` | Backend-ranked eligible crew with exclusion reasons | — | EligibleCandidate[] |  <sub>`vacancies.eligibleCrew`</sub> |
| 🟡 Proposed | GET | `/v1/vacancies/search` | `vacancies:read` | All vacancies incl. filled/cancelled | ?status&from&to&terminalId | Vacancy[] |  <sub>`vacancies.all`</sub> |
| 🟡 Proposed | GET | `/v1/vacancies/:id` | `vacancies:read` | Vacancy detail | — | Vacancy |  <sub>`vacancies.get`</sub> |
| 🟡 Proposed | GET | `/v1/vacancies/:id/history` | `vacancies:read` | Vacancy event history | — | AuditEvent[] |  <sub>`vacancies.history`</sub> |
| 🟡 Proposed | POST | `/v1/vacancies/:id/cancel` | `vacancies:write` | Cancel vacancy | { reason } | — |  <sub>`vacancies.cancel`</sub> |
| 🟡 Proposed | POST | `/v1/vacancies/:id/escalate` | `vacancies:write` | Escalate vacancy | { note } | — |  <sub>`vacancies.escalate`</sub> |

### Calling

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available ⟳ | POST | `/v1/calls` | `calls:initiate` | Start crew call (backend sequences candidates & sends messages) | { vacancyId, mode: AUTO\|SUPERVISED\|MANUAL } (+ proposed: employeeId for MANUAL, channels[]) | Call |  <sub>`calls.start`</sub> |
| ✅ Available | GET | `/v1/calls/:id` | `calls:read` | Get call with attempts | — | Call |  <sub>`calls.get`</sub> |
| ✅ Available | POST | `/v1/calls/:id/attempts/:attemptId/outcome` | `calls:record` | Record attempt outcome | { outcome: ACCEPTED\|REFUSED\|NO_ANSWER\|UNAVAILABLE\|INVALID_NUMBER\|ACKNOWLEDGED, note } | Call |  <sub>`calls.recordOutcome`</sub> |
| ✅ Available | POST | `/v1/calls/:id/override` | `calls:override:request` | Request override for a specific employee | { employeeId, reasonCode, note } | OverrideRequest |  <sub>`calls.requestOverride`</sub> |
| ✅ Available | POST | `/v1/calls/overrides/:id/approve` | `calls:override:approve` | Approve override (backend refuses hard-stop overrides) | — | OverrideRequest |  <sub>`calls.approveOverride`</sub> |
| 🟡 Proposed | GET | `/v1/calls` | `calls:read` | Active and recent calls | ?status&from&to | Call[] |  <sub>`calls.list`</sub> |
| 🟡 Proposed | POST | `/v1/calls/:id/cancel` | `calls:initiate` | Cancel an in-progress call | { reason } | — |  <sub>`calls.cancel`</sub> |
| 🟡 Proposed | GET | `/v1/calls/overrides` | `calls:read` | Override requests | ?status | OverrideRequest[] |  <sub>`calls.overrides`</sub> |
| 🟡 Proposed | POST | `/v1/calls/:id/advance` | `calls:initiate` | Supervised mode: approve contacting next candidate | — | Call |  <sub>`calls.advance`</sub> |

### Duty & rest

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | POST | `/v1/time-records` | `time:write` | Record on/off duty time | { employeeId, onDuty, offDuty } | TimeRecord |  <sub>`dutyRest.recordTime`</sub> |
| ✅ Available | GET | `/v1/employees/:id/duty-rest` | `dutyrest:read` | Backend-calculated duty/rest status | — | DutyRestStatus |  <sub>`dutyRest.status`</sub> |
| ✅ Available | GET | `/v1/employees/:id/duty-rest/projection` | `dutyrest:read` | Project status for a prospective assignment | ?start=ISO&minutes=number | DutyProjection |  <sub>`dutyRest.projection`</sub> |
| 🟡 Proposed | GET | `/v1/duty-rest` | `dutyrest:read` | Compliance overview for many employees | ?terminalId&state | DutyRestStatus[] |  <sub>`dutyRest.overview`</sub> |

### Rules

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/rules` | `rules:read` | Active rules on a date | ?date=yyyy-MM-dd | Rule[] |  <sub>`rules.active`</sub> |
| ✅ Available | POST | `/v1/rules` | `rules:write` | Create draft rule | { type, scope, condition: object, outcome, effectiveFrom, effectiveTo } (+ proposed: name, category, priority, conditions[]) | Rule |  <sub>`rules.draft`</sub> |
| ✅ Available | POST | `/v1/rules/:id/simulate` | `rules:simulate` | Simulate rule over historical period | { from, to } | RuleSimulation |  <sub>`rules.simulate`</sub> |
| ✅ Available | POST | `/v1/rules/:id/approve` | `rules:approve` | Approve rule | — | Rule |  <sub>`rules.approve`</sub> |
| 🟡 Proposed | GET | `/v1/rules/catalog` | `rules:read` | All rules incl. drafts and history | ?category&status | Rule[] |  <sub>`rules.all`</sub> |
| 🟡 Proposed | GET | `/v1/rules/:id` | `rules:read` | Rule detail | — | Rule |  <sub>`rules.get`</sub> |
| 🟡 Proposed | PUT | `/v1/rules/:id` | `rules:write` | Edit draft (creates new version) | Partial<Rule> | Rule |  <sub>`rules.update`</sub> |
| 🟡 Proposed | GET | `/v1/rules/:id/versions` | `rules:read` | Version history | — | Rule[] |  <sub>`rules.versions`</sub> |
| 🟡 Proposed | POST | `/v1/rules/:id/schedule` | `rules:approve` | Schedule activation | { activateAt } | Rule |  <sub>`rules.schedule`</sub> |
| 🟡 Proposed | GET | `/v1/rules/schema` | `rules:read` | Backend-supported rule types, fields, operators, units | — | { types: { type, category, fields: { key, label, unit }[] }[] } |  <sub>`rules.schema`</sub> |

### Leave

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/leave-requests` | `leave:read` | Pending leave requests | — | LeaveRequest[] |  <sub>`leave.pending`</sub> |
| ✅ Available | POST | `/v1/leave-requests/:id/decision` | `leave:approve` | Approve / deny leave | { approved: boolean, note } | LeaveRequest |  <sub>`leave.decide`</sub> |
| 🟡 Proposed | GET | `/v1/leave-requests/history` | `leave:read` | Decided leave requests | ?from&to&status | LeaveRequest[] |  <sub>`leave.history`</sub> |
| 🟡 Proposed | GET | `/v1/leave-calendar` | `leave:read` | Approved absences for calendar | ?from&to&terminalId | LeaveRequest[] |  <sub>`leave.calendar`</sub> |
| 🟡 Proposed | GET | `/v1/availability` | `leave:read` | Availability summary by day | ?from&to&terminalId | { date, available, onLeave, bookedOff, limit }[] |  <sub>`leave.availability`</sub> |

### Vacation

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | POST | `/v1/vacation-runs` | `vacation:admin` | Run vacation allocation preview | { craft, terminalId, year } | VacationRun |  <sub>`vacation.previewRun`</sub> |
| ✅ Available | POST | `/v1/vacation-runs/:id/publish` | `vacation:publish` | Publish vacation run | — | VacationRun |  <sub>`vacation.publishRun`</sub> |
| 🟡 Proposed | GET | `/v1/vacation-runs` | `vacation:admin` | List vacation runs | — | VacationRun[] |  <sub>`vacation.runs`</sub> |
| 🟡 Proposed | POST | `/v1/vacation-runs/:id/reverse` | `vacation:publish` | Reverse unpublished run | { reason } | — |  <sub>`vacation.reverse`</sub> |
| 🟡 Proposed | PUT | `/v1/vacation-runs/:id/allocations/:employeeId` | `vacation:admin` | Manual allocation override (pre-publication) | { weeks: {start,end}[], reason } | VacationRun |  <sub>`vacation.allocate`</sub> |
| 🟡 Proposed | GET | `/v1/vacation/settings` | `vacation:admin` | Entitlements, periods, concurrency limits | — | { entitlements: {yearsService, weeks}[], periods: {name,start,end,maxConcurrent}[], autoAllocate: boolean } |  <sub>`vacation.settings`</sub> |
| 🟡 Proposed | PUT | `/v1/vacation/settings` | `vacation:admin` | Update vacation settings | — | — |  <sub>`vacation.updateSettings`</sub> |
| 🟡 Proposed | GET | `/v1/vacation/preferences` | `vacation:admin` | All employee preferences | ?year&craft&terminalId | — |  <sub>`vacation.preferences`</sub> |

### Attendance

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/attendance` | `attendance:read` | Daily attendance records | ?date&terminalId&status | AttendanceRecord[] |  <sub>`attendance.list`</sub> |
| 🟡 Proposed | POST | `/v1/attendance/manual` | `attendance:write` | Manual time entry (requires approval) | { employeeId, date, orderedAt, onDutyAt, offDutyAt, reason } | — |  <sub>`attendance.manual`</sub> |
| 🟡 Proposed | GET | `/v1/time-corrections` | `attendance:read` | Time correction requests | — | TimeCorrection[] |  <sub>`attendance.corrections`</sub> |
| 🟡 Proposed | POST | `/v1/time-corrections` | `attendance:write` | Submit time correction | — | — |  <sub>`attendance.requestCorrection`</sub> |
| 🟡 Proposed | POST | `/v1/time-approvals/:id/decision` | `attendance:approve` | Approve / deny time, mileage, overtime or correction | { approved, note, kind } | — |  <sub>`attendance.decide`</sub> |
| 🟡 Proposed | GET | `/v1/mileage` | `attendance:read` | Mileage records | — | MileageRecord[] |  <sub>`mileage.list`</sub> |
| 🟡 Proposed | GET | `/v1/overtime` | `attendance:read` | Overtime records | — | OvertimeRecord[] |  <sub>`overtime.list`</sub> |
| 🟡 Proposed | GET | `/v1/equalization` | `attendance:read` | Overtime / mileage equalization summary | — | EqualizationRow[] |  <sub>`equalization.summary`</sub> |
| ✅ Available | GET | `/v1/integration/payroll-export` | `payroll:export` | Payroll events for a period (preview / export) | ?from=yyyy-MM-dd&to=yyyy-MM-dd | PayrollEvent[] |  <sub>`payroll.export`</sub> |
| 🟡 Proposed | GET | `/v1/integration/payroll-export/batches` | `payroll:export` | Payroll export batch status | — | PayrollExportBatch[] |  <sub>`payroll.batches`</sub> |

### Bidding

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | POST | `/v1/bid-cycles` | `bidding:admin` | Open bid cycle | { jobIds[], opens, closes } (+ proposed: name) | BidCycle |  <sub>`bidding.open`</sub> |
| ✅ Available | POST | `/v1/bid-cycles/:id/award-preview` | `bidding:admin` | Batch award preview with explanations | — | BidAward[] |  <sub>`bidding.preview`</sub> |
| ✅ Available | POST | `/v1/bid-cycles/:id/publish` | `bidding:publish` | Publish awards | — | BidCycle |  <sub>`bidding.publish`</sub> |
| 🟡 Proposed | GET | `/v1/bid-cycles` | `bidding:read` | List bid cycles | — | BidCycle[] |  <sub>`bidding.cycles`</sub> |
| 🟡 Proposed | GET | `/v1/bid-cycles/:id` | `bidding:read` | Bid cycle detail | — | BidCycle |  <sub>`bidding.get`</sub> |
| 🟡 Proposed | GET | `/v1/bid-cycles/:id/bids` | `bidding:admin` | Submitted bids | — | { employeeId, employeeName, seniorityRank, rankedJobIds[], submittedAt, revisions }[] |  <sub>`bidding.bids`</sub> |
| 🟡 Proposed | GET | `/v1/bid-cycles/:id/awards` | `bidding:read` | Published awards | — | BidAward[] |  <sub>`bidding.awards`</sub> |

### Self-service

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/me/schedule` | `self:read` | My schedule | — | ScheduleItem[] |  <sub>`me.schedule`</sub> |
| ✅ Available | POST | `/v1/me/leave-requests` | `self:write` | Request leave / book-off / rest | { type, from, to } (+ proposed: note) | LeaveRequest |  <sub>`me.requestLeave`</sub> |
| ✅ Available | PUT | `/v1/me/bids/:cycleId` | `self:write` | Submit / revise ranked bid | { rankedJobIds: string[] } | — |  <sub>`me.submitBid`</sub> |
| ✅ Available | POST | `/v1/me/notices/:id/acknowledge` | `self:write` | Acknowledge notice | — | — |  <sub>`me.ackNotice`</sub> |
| 🟡 Proposed | GET | `/v1/me/leave-requests` | `self:read` | My leave requests | — | LeaveRequest[] |  <sub>`me.leaveRequests`</sub> |
| 🟡 Proposed | POST | `/v1/me/leave-requests/:id/cancel` | `self:write` | Cancel pending request | — | — |  <sub>`me.cancelLeave`</sub> |
| 🟡 Proposed | GET | `/v1/me/leave-balances` | `self:read` | My leave balances | — | LeaveBalance[] |  <sub>`me.balances`</sub> |
| 🟡 Proposed | GET | `/v1/me/notices` | `self:read` | Notices | — | Notice[] |  <sub>`me.notices`</sub> |
| 🟡 Proposed | GET | `/v1/me/profile` | `self:read` | My profile | — | Employee |  <sub>`me.profile`</sub> |
| 🟡 Proposed | PUT | `/v1/me/contact-preferences` | `self:write` | Update contact preferences | ContactPreferences & { phone?, email? } | — |  <sub>`me.updateContact`</sub> |
| 🟡 Proposed | GET | `/v1/me/duty-rest` | `self:read` | My duty/rest status | — | DutyRestStatus |  <sub>`me.dutyRest`</sub> |
| 🟡 Proposed | GET | `/v1/me/board-position` | `self:read` | My board positions | — | { boardId, boardName, position, total, ahead: number, estimatedCallAt }[] |  <sub>`me.board`</sub> |
| 🟡 Proposed | GET | `/v1/me/calls` | `self:read` | My pending / recent call-outs | — | { attemptId, callId, vacancyLabel, startAt, expiresAt, status, outcome }[] |  <sub>`me.calls`</sub> |
| 🟡 Proposed | POST | `/v1/me/calls/:attemptId/response` | `self:write` | Accept / refuse call-out | { outcome: ACCEPTED\|REFUSED\|UNAVAILABLE, note } | — |  <sub>`me.respondCall`</sub> |
| 🟡 Proposed | GET | `/v1/me/bids` | `self:read` | Open cycles and my submitted bids | — | { cycle: BidCycle, jobs: Job[], rankedJobIds: string[], award?: BidAward }[] |  <sub>`me.bids`</sub> |
| 🟡 Proposed | GET | `/v1/me/vacation-preferences` | `self:read` | My vacation preferences | — | { year, choices: { start, end }[] } |  <sub>`me.vacationPrefs`</sub> |
| 🟡 Proposed | PUT | `/v1/me/vacation-preferences` | `self:write` | Update vacation preferences | — | — |  <sub>`me.updateVacationPrefs`</sub> |

### Approvals

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/approvals` | `approvals:read` | Unified approval queue | ?kind&status | ApprovalItem[] |  <sub>`approvals.list`</sub> |
| 🟡 Proposed | POST | `/v1/approvals/:id/decision` | `approvals:decide` | Approve / reject / escalate (multi-level) | { decision: APPROVE\|REJECT\|ESCALATE, reasonCode, explanation } | ApprovalItem |  <sub>`approvals.decide`</sub> |

### Reports

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/reports/dashboard` | `dashboard:view` | Operational dashboard metrics | (proposed) ?from&to&terminalId&craft&boardId | DashboardReport |  <sub>`reports.dashboard`</sub> |
| ✅ Available | GET | `/v1/reports/call-log.csv` | `reports:export` | Call log CSV export | ?from=ISO&to=ISO | text/csv |  <sub>`reports.callLogCsv`</sub> |
| 🟡 Proposed | GET | `/v1/reports/analytics` | `reports:read` | Management analytics series | ?from&to&terminalId | — |  <sub>`reports.analytics`</sub> |
| 🟡 Proposed | POST | `/v1/reports/query` | `reports:read` | Run report definition (builder & standard reports) | { dataset, columns, filters, groupBy, aggregation, measure } | { columns: string[], rows: object[] } |  <sub>`reports.run`</sub> |
| 🟡 Proposed | GET | `/v1/reports/saved` | `reports:read` | Saved reports | — | SavedReport[] |  <sub>`reports.saved`</sub> |
| 🟡 Proposed | POST | `/v1/reports/saved` | `reports:write` | Save / schedule report | SavedReport | — |  <sub>`reports.save`</sub> |
| 🟡 Proposed | POST | `/v1/reports/export` | `reports:export` | Server-side export (XLSX / PDF / CSV) | { definition, format } | binary file |  <sub>`reports.export`</sub> |

### Audit

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available | GET | `/v1/audit` | `audit:read` | Search audit events (read-only) | ?from=ISO&to=ISO (+ proposed: actor, eventType, employeeId) | AuditEvent[] |  <sub>`audit.search`</sub> |

### Administration

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/admin/users` | `admin:users` | Users | — | AppUser[] |  <sub>`admin.users`</sub> |
| 🟡 Proposed | PUT | `/v1/admin/users/:id` | `admin:users` | Update roles / terminals / status | Partial<AppUser> | — |  <sub>`admin.updateUser`</sub> |
| 🟡 Proposed | POST | `/v1/admin/users` | `admin:users` | Provision user (Entra ID object id) | { email, roles, terminals } | — |  <sub>`admin.inviteUser`</sub> |
| 🟡 Proposed | GET | `/v1/admin/roles` | `admin:roles` | Roles and permissions | — | RoleDef[] |  <sub>`admin.roles`</sub> |
| 🟡 Proposed | PUT | `/v1/admin/roles/:key` | `admin:roles` | Update role permissions | { permissions: string[] } | — |  <sub>`admin.updateRole`</sub> |
| 🟡 Proposed | GET | `/v1/admin/permissions` | `admin:roles` | Permission catalogue | — | { key, label, group }[] |  <sub>`admin.permissions`</sub> |
| 🟡 Proposed | GET | `/v1/admin/settings` | `admin:settings` | Organisation settings | — | OrgSettings |  <sub>`admin.settings`</sub> |
| 🟡 Proposed | PUT | `/v1/admin/settings` | `admin:settings` | Update organisation settings | — | — |  <sub>`admin.updateSettings`</sub> |
| 🟡 Proposed | GET | `/v1/admin/notification-templates` | `admin:notifications` | Notification templates | — | NotificationTemplate[] |  <sub>`admin.templates`</sub> |
| 🟡 Proposed | PUT | `/v1/admin/notification-templates/:id` | `admin:notifications` | Update template | — | — |  <sub>`admin.updateTemplate`</sub> |
| 🟡 Proposed | POST | `/v1/admin/notification-templates/:id/preview` | `admin:notifications` | Server-rendered template preview | { sample: Record<string,string> } | { subject, body } |  <sub>`admin.previewTemplate`</sub> |
| 🟡 Proposed | GET | `/v1/admin/notifications` | `admin:notifications` | Notification delivery history | ?status&channel | NotificationLog[] |  <sub>`admin.notificationLog`</sub> |
| 🟡 Proposed ⟳ | POST | `/v1/admin/notifications/:id/retry` | `admin:notifications` | Retry failed notification | — | — |  <sub>`admin.retryNotification`</sub> |

### Privacy

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed | GET | `/v1/privacy/retention-policies` | `privacy:admin` | Retention policies | — | RetentionPolicy[] |  <sub>`privacy.retention`</sub> |
| 🟡 Proposed | GET | `/v1/privacy/legal-holds` | `privacy:admin` | Legal holds | — | LegalHold[] |  <sub>`privacy.holds`</sub> |
| 🟡 Proposed | POST | `/v1/privacy/legal-holds` | `privacy:admin` | Place legal hold | — | — |  <sub>`privacy.createHold`</sub> |
| 🟡 Proposed | GET | `/v1/privacy/requests` | `privacy:admin` | Access / correction / export requests | — | PrivacyRequest[] |  <sub>`privacy.requests`</sub> |
| 🟡 Proposed | POST | `/v1/privacy/requests/:id/status` | `privacy:admin` | Update request status | { status, note } | — |  <sub>`privacy.updateRequest`</sub> |

### Offline

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| 🟡 Proposed ⟳ | POST | `/v1/outage-reports` | `offline:access` | Submit outage log captured while offline (reviewed by supervisor) | { startedAt, endedAt?, terminal, summary, manualCalls: {employee, vacancy, outcome, at}[] } | — |  <sub>`offline.outageReport`</sub> |

### Integrations

| Status | Method | Path | Permission | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|---|---|
| ✅ Available ⟳ | POST | `/v1/integration/employees/bulk` | `employees:import` | Bulk import employees (HR feed / CSV) | { externalId, name, status }[] (+ proposed: number, craft, email…) | { processed, rejected, errors[] } (shape TBC) |  <sub>`integration.bulkEmployees`</sub> |
| 🟡 Proposed | GET | `/v1/integrations` | `integrations:read` | Integration status cards | — | Integration[] (credentials never returned) |  <sub>`integrations.list`</sub> |
| 🟡 Proposed | PUT | `/v1/integrations/:key/config` | `integrations:admin` | Update non-secret configuration | Record<string, string\|number\|boolean> | — |  <sub>`integrations.updateConfig`</sub> |
| 🟡 Proposed | GET | `/v1/integrations/:key/mappings` | `integrations:read` | Field mappings | — | FieldMapping[] |  <sub>`integrations.mappings`</sub> |
| 🟡 Proposed | PUT | `/v1/integrations/:key/mappings` | `integrations:admin` | Save field mappings | — | — |  <sub>`integrations.updateMappings`</sub> |
| 🟡 Proposed | POST | `/v1/integrations/:key/test` | `integrations:admin` | Request connection test (executed server-side) | — | { ok: boolean, latencyMs, message } |  <sub>`integrations.test`</sub> |
| 🟡 Proposed | GET | `/v1/integrations/:key/runs` | `integrations:read` | Synchronization history | — | SyncRun[] |  <sub>`integrations.runs`</sub> |
| 🟡 Proposed | GET | `/v1/integrations/failed-messages` | `integrations:read` | Failed message queue | — | FailedMessage[] |  <sub>`integrations.failed`</sub> |
| 🟡 Proposed ⟳ | POST | `/v1/integrations/failed-messages/:id/retry` | `integrations:admin` | Retry failed message | — | — |  <sub>`integrations.retry`</sub> |
| 🟡 Proposed | GET | `/v1/integrations/:key/reconciliation` | `integrations:read` | Reconciliation report | — | { source: number, crewrail: number, matched: number, missingInCrewRail: string[], missingInSource: string[], mismatched: {id, field, source, crewrail}[] } |  <sub>`integrations.reconciliation`</sub> |

## Open questions for the backend team

1. **Session & permissions** — please add `GET /v1/me/session` returning effective permissions so the UI stops relying on the role→permission fallback table.
2. **Entra ID** — confirm the API app registration, scope name (`VITE_ENTRA_API_SCOPE`) and app-role values (the UI maps roles containing Admin / Dispatch|Caller / Schedul / Supervis / Manag / Employee|Crew).
3. **Pagination** — `GET /api/employees` and `GET /v1/audit` need server-side paging/filtering for production volumes.
4. **Real-time** — an SSE stream (`GET /v1/events`) for vacancy/call/board/compliance events; the UI polls until then.
5. **Response shapes** — the Postman collection documents request bodies only. Response models in `src/types/domain.ts` are inferred and annotated `// Postman`; normalisers in each `features/*/api.ts` tolerate alternate field names, but the shapes should be confirmed.
6. **Override hard stops** — confirm `POST /v1/calls/:id/override` rejects hard-stop overrides with 409 (the UI never offers approval for them).
7. **Segregation of duties** — confirm `POST /v1/rules/:id/approve` returns 403 when the approver authored the rule.
