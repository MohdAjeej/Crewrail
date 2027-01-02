# CrewRail — API Endpoint Mapping

> **Generated** from `src/lib/api/endpoints.ts` by `npm run docs:api`. Do not edit by hand.

The current collection covers 76 operations. Three earlier contracts remain separate. Testing below covers method and path matching. See FRONTEND_TEST_REPORT.md for test results.

- **Payload** is exact: `contract.test.ts` compares paths, methods and body fields with the collection.
- **Response** is what the frontend expects. The collection has no response examples, so every shape needs confirmation.
- ⟳ means an `Idempotency-Key` is sent.

## Auth

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/auth/dev-login | src/lib/auth/session.ts | Sign in and session restoration | Development sign-in | Development Only | Method and path matched | Confirm live response |
| GET | /v1/auth/me | src/lib/auth/session.ts | Sign in and session restoration | Signed-in user, roles and dashboards | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/auth/permissions | src/lib/auth/session.ts | Sign in and session restoration | Permissions of the signed-in user | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/auth/roles | src/features/admin/api.ts | Users and roles | All roles and dashboards | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Employees

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /api/employees | src/features/employees/api.ts | Employee list and profile | Create employee | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /api/employees | src/features/employees/api.ts | Employee list and profile | List employees | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /api/employees/:id | src/features/employees/api.ts | Employee list and profile | Get employee by id | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /api/employees/:id | src/features/employees/api.ts | Employee list and profile | Update employee profile | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /api/employees/:id/history | src/features/employees/api.ts | Employee list and profile | Employee change history | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /api/employees/:id/seniority | src/features/employees/api.ts | Employee list and profile | Update seniority date / rank | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /api/employees/:id/qualifications | src/features/employees/api.ts | Employee list and profile | Replace qualification codes | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Org & Master Data

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/terminals | src/features/master-data/api.ts | Master data | Create terminal | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/terminals | src/features/master-data/api.ts | Master data | List terminals | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /v1/terminals/:id | src/features/master-data/api.ts | Master data | Update terminal | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/boards | src/features/boards/api.ts | Crew boards and membership | List boards | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/boards | src/features/boards/api.ts | Crew boards and membership | Create board | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /v1/boards/:id | src/features/boards/api.ts | Crew boards and membership | Update board configuration | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/boards/:id | src/features/boards/api.ts | Crew boards and membership | Get board with ordered members | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /v1/boards/:id/members/:employeeId | src/features/boards/api.ts | Crew boards and membership | Add employee to board | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| DELETE | /v1/boards/:id/members/:employeeId | src/features/boards/api.ts | Crew boards and membership | Remove employee from board | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/yards | src/features/master-data/api.ts | Master data | Create yard | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/yards | src/features/master-data/api.ts | Master data | List yards | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/trains | src/features/master-data/api.ts | Master data | Create train | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/trains | src/features/master-data/api.ts | Master data | List trains | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/jobs | src/features/master-data/api.ts | Master data | Create job | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/jobs | src/features/master-data/api.ts | Master data | List jobs | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/assignment-types | src/features/master-data/api.ts | Master data | Create assignment type | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/assignment-types | src/features/master-data/api.ts | Master data | List assignment types | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Assignments

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| GET | /v1/assignments | src/features/scheduling/api.ts | Scheduling drawer | List assignments | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/assignments/validate | src/features/scheduling/api.ts | Scheduling drawer | Validate an assignment before it is created | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/assignments | src/features/scheduling/api.ts | Scheduling drawer | Create assignment | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/assignments/:id/cancel | src/features/scheduling/api.ts | Scheduling drawer | Cancel assignment | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Duty & Rest

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/time-records | src/features/attendance/api.ts | Record duty time | Record on/off duty time | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/employees/:id/duty-rest | src/features/duty-rest/api.ts | Employee duty and rest | Backend-calculated duty/rest status | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/employees/:id/duty-rest/history | src/features/duty-rest/components/DutyHistory.tsx | Duty history | Duty and rest history | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/employees/:id/duty-rest/projection | src/features/duty-rest/api.ts | Employee duty and rest | Project status for a prospective assignment | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Rules

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/rules | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Create draft rule | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/rules/:id/simulate | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Simulate rule over historical period | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/rules/:id/approve | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Approve rule | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/rules/:id/schedule | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Schedule activation | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/rules | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Active rules on a date | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/rules/catalog | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Rule catalogue | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/rules/schema | src/features/rules/api.ts | Rule catalogue, editor and lifecycle | Rule schema | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Vacancies

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/vacancies | src/features/vacancies/api.ts | Vacancies and Control Room | Create vacancy | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/vacancies | src/features/vacancies/api.ts | Vacancies and Control Room | List open vacancies | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/vacancies/search | src/features/vacancies/api.ts | Vacancies and Control Room | Search vacancies | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/vacancies/:id | src/features/vacancies/api.ts | Vacancies and Control Room | Vacancy detail | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/vacancies/:id/eligible-crew | src/features/vacancies/api.ts | Vacancies and Control Room | Backend-ranked eligible crew with exclusion reasons | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/vacancies/:id/escalate | src/features/vacancies/api.ts | Vacancies and Control Room | Escalate vacancy | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/vacancies/:id/cancel | src/features/vacancies/api.ts | Vacancies and Control Room | Cancel vacancy | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Calling

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/calls | src/features/calling/api.ts | Crew calling and overrides | Start crew call (backend sequences candidates & sends messages) | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/calls/:id | src/features/calling/api.ts | Crew calling and overrides | Get call with attempts | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/calls/:id/attempts/:attemptId/outcome | src/features/calling/api.ts | Crew calling and overrides | Record attempt outcome | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/calls/:id/override | src/features/calling/api.ts | Crew calling and overrides | Request override for a specific employee | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/calls/overrides | src/features/calling/api.ts | Crew calling and overrides | Pending override requests | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/calls/overrides/:id/approve | src/features/calling/api.ts | Crew calling and overrides | Approve override (backend refuses hard-stop overrides) | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Leave

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| GET | /v1/leave-requests | src/features/leave/api.ts | Leave review | Pending leave requests | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/leave-requests/history | src/features/leave/api.ts | Leave review | Leave history | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/leave-requests/:id/decision | src/features/leave/api.ts | Leave review | Approve / deny leave | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Self Service

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| GET | /v1/me/schedule | src/features/self-service/api.ts | Employee self-service | My schedule | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/me/duty-rest | src/features/self-service/api.ts | Employee self-service | My duty/rest status | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/me/qualifications | src/features/self-service/api.ts | Employee self-service | Own qualification records | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/me/profile | src/features/self-service/api.ts | Employee self-service | My profile | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| PUT | /v1/me/contact-preferences | src/features/self-service/api.ts | Employee self-service | Update contact preferences | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/me/leave-requests | src/features/self-service/api.ts | Employee self-service | My leave requests | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/me/leave-requests | src/features/self-service/api.ts | Employee self-service | Request leave / book-off / rest | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/me/leave-requests/:id/cancel | src/features/self-service/api.ts | Employee self-service | Cancel my leave request | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Audit & Reports

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| GET | /v1/audit | src/features/admin/api.ts | Audit log | Search audit events (read-only) | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/reports/dashboard | src/features/reports/api.ts | Dashboards and reports | Operational dashboard metrics | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/reports/call-log.csv | src/features/reports/api.ts | Dashboards and reports | Call log CSV export | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Bidding, Vacation & Integration

| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |
|---|---|---|---|---|---|---|---|
| POST | /v1/bid-cycles | src/features/bidding/api.ts | Bid cycles and awards | Open bid cycle | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/bid-cycles/:id/award-preview | src/features/bidding/api.ts | Bid cycles and awards | Batch award preview with explanations | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/bid-cycles/:id/publish | src/features/bidding/api.ts | Bid cycles and awards | Publish awards | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/vacation-runs | src/features/leave/api.ts | Vacation administration | Run vacation allocation preview | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| POST | /v1/integration/employees/bulk | src/features/employees/api.ts | Import employees | Bulk import employees (HR feed / CSV) | Integrated but Live Verification Pending | Method and path matched | Confirm live response |
| GET | /v1/integration/payroll-export | src/features/attendance/api.ts | Attendance payroll export | Payroll events for a period (preview / export) | Integrated but Live Verification Pending | Method and path matched | Confirm live response |

## Request and response reference

## Auth

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| POST | `/v1/auth/dev-login` | Development sign-in<br><sub>Development/test environments only. Never sent with a bearer token.</sub> | { username, name, roles: [RoleKey] } | { accessToken } (confirmed by the collection test script; other fields unknown) | `public` | `auth.devLogin` |
| GET | `/v1/auth/me` | Signed-in user, roles and dashboards<br><sub>The only source of roles. Accepted values: SYSTEM_ADMIN (or ADMIN), DISPATCHER, SCHEDULER, SUPERVISOR, MANAGER, EMPLOYEE.</sub> | — | No example in the collection. The UI reads id/username/name and roles. | `authenticated` | `auth.me` |
| GET | `/v1/auth/permissions` | Permissions of the signed-in user<br><sub>Called only when GET /v1/auth/me returns no permissions.</sub> | — | { roles, permissions: string[], dashboards } | `authenticated` | `auth.permissions` |
| GET | `/v1/auth/roles` | All roles and dashboards | — | No example in the collection | `public` | `auth.roles` |

## Employees

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/api/employees` | List employees<br><sub>Postman has no pagination/filter params; UI paginates client-side until server-side pagination is added.</sub> | — | Employee[] | `employees:read` | `employees.list` |
| POST | `/api/employees` | Create employee | { number, name, craft, seniorityDate, seniorityRank, qualifications[] } | Employee | `employees:write` | `employees.create` |
| GET | `/api/employees/:id` | Get employee by id | — | Employee | `employees:read` | `employees.get` |
| PUT | `/api/employees/:id` | Update employee profile | { name, craft, status, homeTerminalId, restrictions: string, contactPreferences: "SMS,EMAIL" } | Employee | `employees:write` | `employees.update` |
| PUT | `/api/employees/:id/seniority` | Update seniority date / rank | { seniorityDate, seniorityRank } | Employee | `seniority:write` | `employees.updateSeniority` |
| PUT | `/api/employees/:id/qualifications` | Replace qualification codes | { qualifications: string[] } | Employee | `qualifications:write` | `employees.updateQualifications` |
| GET | `/api/employees/:id/history` | Employee change history | — | No example in the collection | `employees:read` | `employees.history` |

## Master data

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/terminals` | List terminals | — | Terminal[] | `masterdata:read` | `terminals.list` |
| POST | `/v1/terminals` | Create terminal | { code, name } | Terminal | `masterdata:write` | `terminals.create` |
| PUT | `/v1/terminals/:id` | Update terminal | { code, name } | Terminal | `masterdata:write` | `terminals.update` |
| GET | `/v1/yards` | List yards | — | Yard[] | `masterdata:read` | `yards.list` |
| POST | `/v1/yards` | Create yard | { code, name, terminalId } | Yard | `masterdata:write` | `yards.create` |
| GET | `/v1/trains` | List trains | — | Train[] | `masterdata:read` | `trains.list` |
| POST | `/v1/trains` | Create train | { number, symbol, name, originTerminalId, destinationTerminalId, status } | Train | `masterdata:write` | `trains.create` |
| GET | `/v1/jobs` | List jobs | — | Job[] | `masterdata:read` | `jobs.list` |
| POST | `/v1/jobs` | Create job | { code, name, craft, terminalId, requiredQualifications[] } | Job | `masterdata:write` | `jobs.create` |
| GET | `/v1/assignment-types` | List assignment types | — | AssignmentType[] | `masterdata:read` | `assignmentTypes.list` |
| POST | `/v1/assignment-types` | Create assignment type | { code, name, countsAsDuty } | AssignmentType | `masterdata:write` | `assignmentTypes.create` |

## Crew boards

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/boards` | List boards<br><sub>No filters in the collection; the UI filters by terminal and type.</sub> | — | Board[] | `boards:read` | `boards.list` |
| POST | `/v1/boards` | Create board | { name, terminalId, ordering: FIFO\|SENIORITY\|ROTATION } | Board | `boards:write` | `boards.create` |
| GET | `/v1/boards/:id` | Get board with ordered members | — | Board (members ordered by backend) | `boards:read` | `boards.get` |
| PUT | `/v1/boards/:id` | Update board configuration | { name, terminalId, ordering } | Board | `boards:write` | `boards.update` |
| PUT | `/v1/boards/:id/members/:employeeId` | Add employee to board | — | Board | `boards:write` | `boards.addMember` |
| DELETE | `/v1/boards/:id/members/:employeeId` | Remove employee from board | — | Board | `boards:write` | `boards.removeMember` |

## Scheduling

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/assignments` | List assignments<br><sub>No filters in the collection; the UI filters by date, terminal and employee.</sub> | — | Assignment[] | `schedule:read` | `schedule.list` |
| POST | `/v1/assignments` | Create assignment | { employeeId, jobId, trainId, boardId, kind, startAt, endAt } | Assignment | `schedule:write` | `schedule.create` |
| POST | `/v1/assignments/:id/cancel` | Cancel assignment<br><sub>No request body.</sub> | — | Unknown | `schedule:write` | `schedule.cancel` |
| POST | `/v1/assignments/validate` | Validate an assignment before it is created | { employeeId, jobId, trainId, boardId, kind, startAt, endAt } | No example in the collection. Without an explicit verdict the UI does not allow the assignment. | `schedule:read` | `schedule.validate` |

## Vacancies

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/vacancies` | List open vacancies | — | Vacancy[] | `vacancies:read` | `vacancies.listOpen` |
| POST | `/v1/vacancies` | Create vacancy | { jobId, boardId, startAt, expectedMinutes, requiredQualifications[] } | Vacancy | `vacancies:write` | `vacancies.create` |
| GET | `/v1/vacancies/:id/eligible-crew` | Backend-ranked eligible crew with exclusion reasons | — | EligibleCandidate[] | `vacancies:read` | `vacancies.eligibleCrew` |
| GET | `/v1/vacancies/search` | Search vacancies<br><sub>No filters in the collection; the UI filters by status, terminal and priority.</sub> | — | Vacancy[] | `vacancies:read` | `vacancies.all` |
| GET | `/v1/vacancies/:id` | Vacancy detail | — | Vacancy | `vacancies:read` | `vacancies.get` |
| POST | `/v1/vacancies/:id/cancel` | Cancel vacancy<br><sub>No request body.</sub> | — | Unknown | `vacancies:write` | `vacancies.cancel` |
| POST | `/v1/vacancies/:id/escalate` | Escalate vacancy<br><sub>No request body.</sub> | — | Unknown | `vacancies:write` | `vacancies.escalate` |

## Calling

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| POST ⟳ | `/v1/calls` | Start crew call (backend sequences candidates & sends messages) | { vacancyId, mode } (only AUTO is shown in the collection) | Call | `calls:initiate` | `calls.start` |
| GET | `/v1/calls/:id` | Get call with attempts | — | Call | `calls:read` | `calls.get` |
| POST | `/v1/calls/:id/attempts/:attemptId/outcome` | Record attempt outcome | { outcome: ACCEPTED\|REFUSED\|NO_ANSWER\|UNAVAILABLE\|INVALID_NUMBER\|ACKNOWLEDGED, note } | Call | `calls:record` | `calls.recordOutcome` |
| POST | `/v1/calls/:id/override` | Request override for a specific employee | { employeeId, reasonCode, note } | OverrideRequest | `calls:override:request` | `calls.requestOverride` |
| POST | `/v1/calls/overrides/:id/approve` | Approve override (backend refuses hard-stop overrides) | — | OverrideRequest | `calls:override:approve` | `calls.approveOverride` |
| GET | `/v1/calls/overrides` | Pending override requests | — | OverrideRequest[] | `calls:read` | `calls.overrides` |

## Duty & rest

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| POST | `/v1/time-records` | Record on/off duty time | { employeeId, onDuty, offDuty } | TimeRecord | `time:write` | `dutyRest.recordTime` |
| GET | `/v1/employees/:id/duty-rest` | Backend-calculated duty/rest status | — | DutyRestStatus | `dutyrest:read` | `dutyRest.status` |
| GET | `/v1/employees/:id/duty-rest/projection` | Project status for a prospective assignment | ?start=ISO&minutes=number | DutyProjection | `dutyrest:read` | `dutyRest.projection` |
| GET | `/v1/employees/:id/duty-rest/history` | Duty and rest history<br><sub>No filters in the collection; the UI filters by date.</sub> | — | No example in the collection | `dutyrest:read` | `dutyRest.history` |

## Rules

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/rules` | Active rules on a date | ?date=yyyy-MM-dd | Rule[] | `rules:read` | `rules.active` |
| POST | `/v1/rules` | Create draft rule | { type, scope, condition: object, outcome, effectiveFrom, effectiveTo } | Rule | `rules:write` | `rules.draft` |
| POST | `/v1/rules/:id/simulate` | Simulate rule over historical period | { from, to } | RuleSimulation | `rules:simulate` | `rules.simulate` |
| POST | `/v1/rules/:id/approve` | Approve rule | — | Rule | `rules:approve` | `rules.approve` |
| GET | `/v1/rules/catalog` | Rule catalogue<br><sub>No filters in the collection.</sub> | — | Rule[] | `rules:read` | `rules.all` |
| POST | `/v1/rules/:id/schedule` | Schedule activation | { effectiveFrom: yyyy-MM-dd } | Rule | `rules:approve` | `rules.schedule` |
| GET | `/v1/rules/schema` | Rule schema | — | No example in the collection. Used for suggestions only when it lists rule types. | `rules:read` | `rules.schema` |

## Leave

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/leave-requests` | Pending leave requests | — | LeaveRequest[] | `leave:read` | `leave.pending` |
| POST | `/v1/leave-requests/:id/decision` | Approve / deny leave | { approved: boolean, note } | LeaveRequest | `leave:approve` | `leave.decide` |
| GET | `/v1/leave-requests/history` | Leave history | — | LeaveRequest[] | `leave:read` | `leave.history` |

## Vacation

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| POST | `/v1/vacation-runs` | Run vacation allocation preview | { craft, terminalId, year } | VacationRun | `vacation:admin` | `vacation.previewRun` |

## Attendance

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/integration/payroll-export` | Payroll events for a period (preview / export) | ?from=yyyy-MM-dd&to=yyyy-MM-dd | PayrollEvent[] | `payroll:export` | `payroll.export` |

## Bidding

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| POST | `/v1/bid-cycles` | Open bid cycle | { jobIds[], opens, closes } | BidCycle | `bidding:admin` | `bidding.open` |
| POST | `/v1/bid-cycles/:id/award-preview` | Batch award preview with explanations | — | BidAward[] | `bidding:admin` | `bidding.preview` |
| POST | `/v1/bid-cycles/:id/publish` | Publish awards | — | BidCycle | `bidding:publish` | `bidding.publish` |

## Self-service

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/me/schedule` | My schedule | — | ScheduleItem[] | `self:read` | `me.schedule` |
| POST | `/v1/me/leave-requests` | Request leave / book-off / rest | { type, from, to } | LeaveRequest | `self:write` | `me.requestLeave` |
| GET | `/v1/me/leave-requests` | My leave requests | — | LeaveRequest[] | `self:read` | `me.leaveRequests` |
| POST | `/v1/me/leave-requests/:id/cancel` | Cancel my leave request<br><sub>No request body.</sub> | — | Unknown | `self:write` | `me.cancelLeave` |
| GET | `/v1/me/profile` | My profile | — | Employee | `self:read` | `me.profile` |
| PUT | `/v1/me/contact-preferences` | Update contact preferences | { contactPreferences: "SMS,VOICE" } | Unknown | `self:write` | `me.updateContact` |
| GET | `/v1/me/duty-rest` | My duty/rest status | — | DutyRestStatus | `self:read` | `me.dutyRest` |
| GET | `/v1/me/qualifications` | Own qualification records | — | EmployeeQualification[] | `self:read` | `me.qualifications` |

## Reports

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/reports/dashboard` | Operational dashboard metrics<br><sub>The collection defines no date or terminal filters.</sub> | — | DashboardReport | `dashboard:view` | `reports.dashboard` |
| GET | `/v1/reports/call-log.csv` | Call log CSV export | ?from=ISO&to=ISO | text/csv | `reports:export` | `reports.callLogCsv` |

## Audit

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| GET | `/v1/audit` | Search audit events (read-only) | ?from=ISO&to=ISO | AuditEvent[] | `audit:read` | `audit.search` |

## Integrations

| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |
|---|---|---|---|---|---|---|
| POST ⟳ | `/v1/integration/employees/bulk` | Bulk import employees (HR feed / CSV) | { externalId, name, status }[] | { processed, rejected, errors[] } (shape TBC) | `employees:import` | `integration.bulkEmployees` |
