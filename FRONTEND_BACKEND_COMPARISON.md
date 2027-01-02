# CrewRail | Frontend and backend comparison

Paths use F = frontend/src/, B = crew-rail backend/crew-rail/crew-rail/, J = B/src/main/java/com/example/crew_rail/. Client references are relative to F and Java references to J. IDs refer to F/lib/api/endpoints.ts. Audit date 2026-12-31. Static findings unless a test is named.

**Not ready for production.** 166 application capabilities, 161 pending end to end and 157 pending on the server. 136 proposed operations lack routes. Another 30 matched operations are placeholders. No live completion percentage can be verified.

## User-visible consequences

- F/features/dashboards/pages/RoleDashboards.tsx consumes calls and duty overview. The list and overview are absent. F/features/reports/api.ts falls back to dashboard with reduced filters. Zeros cannot establish that there are no outstanding tasks.
- F/features/employees/api.ts updates seniority and qualifications separately. A later failure can leave earlier edits committed. The proposed profile PUT alone carries effectiveFrom and reason. V3 stores only current values.
- F/features/boards/components/BoardForm.tsx offers ROTATION. Java expects MILEAGE. UUID-only members lose identity in normalizeBoard. A board can exist without a usable roster.
- F/features/calling/api.ts displays a returned override ID, while CallingServiceImpl returns the original call ID. The attempt needed for an outcome never appears in CallView.
- F/features/duty-rest/api.ts looks for allowed and projectedState. DutyRestView supplies eligible and status. An unknown UI decision and an optimistic server flag can coexist.
- F/mocks/db.ts, handlers.ts, events.ts and reports.ts supply synthetic workflows. F/lib/constants.ts lists crafts and leave choices. F/lib/auth/devAccounts.ts supplies development identities. F/lib/api/client.ts allows proposed calls only in mock mode. Local export and permission catalogues do not prove remote implementations. F/lib/realtime/index.ts uses optional EventSource with credentials or polling. No matching Spring stream found.

## Module summary

| Module | Capabilities | Backend full | Partial | Zero | Backend % | Required verification or work |
|---|---|---|---|---|---|---|
| Auth | 3 | 0 | 3 | 0 | 50.00% | JWT via MSAL and Entra. Align enum names and authorities. Require tenant and audience in production. Keep dev tokens isolated. |
| Session | 5 | 0 | 0 | 5 | 0.00% | Scope search and feeds to the caller. Persist receipts and resume events by cursor. |
| Employees | 10 | 4 | 0 | 6 | 40.00% | Validate unique numbers and references. Preserve effective history and record the authenticated editor. |
| Master data | 18 | 2 | 0 | 16 | 11.11% | Validate unique codes, terminal relationships and effective dates before updates. |
| Crew boards | 7 | 2 | 1 | 4 | 35.71% | Persist ordered membership and history. Reject duplicates and stale concurrent updates. |
| Seniority | 3 | 0 | 0 | 3 | 0.00% | Compute district rank as of date with deterministic ties and change history. |
| Qualifications | 5 | 0 | 0 | 5 | 0.00% | Validate evidence, verifier and expiry. Exclude expired credentials from assignments. |
| Scheduling | 9 | 0 | 0 | 9 | 0.00% | Check overlap, timezone, qualifications, duty limits and board order. Version changes and template applications. |
| Vacancies | 7 | 0 | 0 | 7 | 0.00% | Check job and board. Lock open slots, rank candidates by rules and qualifications and log exclusions. |
| Calling | 8 | 0 | 0 | 8 | 0.00% | Store ordered attempts and deadlines. Recheck eligibility, deduplicate retries and require independent override approval. |
| Duty & rest | 4 | 0 | 0 | 4 | 0.00% | Validate intervals and overlap. Calculate rolling 24h, 7d and 28d windows with effective rules. Block unknown eligibility. |
| Rules | 9 | 0 | 0 | 9 | 0.00% | Validate condition schema and effective dates, simulate against history and separate authors from approvers. |
| Leave | 5 | 0 | 0 | 5 | 0.00% | Check balances and overlap. Restrict decisions to pending state and recompute availability. |
| Vacation | 7 | 0 | 0 | 7 | 0.00% | Allocate by terminal, capacity, preferences and rank. Version previews and prevent duplicate publication. |
| Attendance | 10 | 0 | 0 | 10 | 0.00% | Reconcile shifts, mileage, overtime and approved corrections. Deduplicate payroll batches by period. |
| Bidding | 6 | 0 | 0 | 6 | 0.00% | Validate windows and ranked preferences. Apply seniority and eligibility before atomic awards. |
| Self-service | 16 | 0 | 0 | 16 | 0.00% | Bind token subject to employee. Enforce ownership, deadlines and idempotent receipts. |
| Approvals | 2 | 0 | 0 | 2 | 0.00% | Aggregate scoped queues. Check current state, reason and separation of duties before committing. |
| Reports | 6 | 0 | 0 | 6 | 0.00% | Aggregate persisted facts with authorized scope and date filters. Reconcile exports against query results. |
| Audit | 1 | 1 | 0 | 0 | 100.00% | Filter by time and actor, preserve structured details and stable pagination. |
| Administration | 11 | 0 | 0 | 11 | 0.00% | Restrict delegated grants, version configuration and record delivery outcomes and actor. |
| Privacy | 5 | 0 | 0 | 5 | 0.00% | Enforce holds before deletion, track request deadlines and preserve decision evidence. |
| Offline | 1 | 0 | 0 | 1 | 0.00% | Record outage duration, reconcile queued operations once and redact sensitive details. |
| Integrations | 8 | 0 | 0 | 8 | 0.00% | Validate schema, external keys and secrets. Store idempotency results, retries and row-level reconciliation. |

## Detailed comparison

Paths with colon variables are client templates. Priorities indicate remediation order if a gap exists. See API_INTEGRATION_STATUS.md for signatures, grants and DTO shapes.

| Module | Functionality | Frontend status | Backend status | API endpoint | Database status | Integration status | Priority | Client evidence | Server evidence | Finding |
|---|---|---|---|---|---|---|---|---|---|---|
| Auth | auth.devLogin - Development sign-in | Partial | Partial | POST /v1/auth/dev-login | N/A | Partial | P0 | lib/api/client.ts, lib/auth/session.ts | controller/AuthController.java | session.ts sends ADMIN while DevLoginRequest binds Role.SYSTEM_ADMIN. Role.fromName is not a Jackson creator. |
| Auth | auth.me - Signed-in user, roles and dashboards | Partial | Implemented | GET /v1/auth/me | N/A | Partial | P0 | lib/auth/session.ts | controller/AuthController.java | AuthUserView exposes actorId and dotted authorities. Profile filters permissions against colon keys. |
| Auth | auth.roles - All roles and dashboards | No direct use | Implemented | GET /v1/auth/roles | N/A | None | P0 | lib/api/client.ts | controller/AuthController.java | Public enum catalogue includes INTEGRATION. Client only exempts the route from bearer handling. |
| Session | search.global - Global search across employees, trains, vacancies, boards | Partial | Missing | GET /v1/search | No workflow persistence | None | P3 | features/common/api.ts | - | No Spring handler |
| Session | notifications.list - Notification centre feed for current user | Partial | Missing | GET /v1/notifications | No workflow persistence | None | P2 | app/shell/NotificationCenter.tsx, features/common/api.ts, features/control-room/pages/ControlRoomPage.tsx, features/dashboards/components/Widgets.tsx | - | No Spring handler |
| Session | notifications.markRead - Mark notifications as read | Partial | Missing | POST /v1/notifications/read | No workflow persistence | None | P2 | features/common/api.ts | - | No Spring handler |
| Session | activity.list - Recent operational activity | Partial | Missing | GET /v1/activity | No workflow persistence | None | P3 | features/common/api.ts, features/dashboards/components/Widgets.tsx | - | No Spring handler |
| Session | events.stream - Server-Sent Events stream (vacancy.*, call.*, board.*, compliance.*) | Partial | Missing | GET /v1/events | No workflow persistence | None | P3 | lib/realtime/index.ts (alternate) | - | No Spring handler |
| Employees | employees.list - List employees | Partial | Implemented | GET /api/employees | JPA | Partial | P1 | features/employees/api.ts, features/employees/pages/EmployeesPage.tsx | controller/EmployeeController.java | EmployeeDto.active is not mapped to status. UI falls back to UNKNOWN. |
| Employees | employees.create - Create employee | Client implemented | Implemented | POST /api/employees | JPA | Aligned | P1 | features/employees/api.ts | controller/EmployeeController.java | Repository or authentication path present |
| Employees | employees.get - Get employee by id | Partial | Implemented | GET /api/employees/:id | JPA | Partial | P1 | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | controller/EmployeeController.java | No contact or home terminal fields. active is not status. |
| Employees | employees.update - Update employee profile fields (effective-dated) | Partial | Missing | PUT /api/employees/:id | No workflow persistence | None | P1 | features/employees/api.ts, features/employees/components/EmployeeForm.tsx | - | No Spring handler |
| Employees | employees.updateSeniority - Update seniority date / rank | Client implemented | Implemented | PUT /api/employees/:id/seniority | JPA | Aligned | P1 | features/employees/api.ts, features/seniority/api.ts | controller/EmployeeController.java | Repository or authentication path present |
| Employees | employees.updateQualifications - Replace qualification codes | Client implemented | Implemented | PUT /api/employees/:id/qualifications | JPA | Aligned | P1 | features/employees/api.ts | controller/EmployeeController.java | Repository or authentication path present |
| Employees | employees.history - Effective-dated change history | Partial | Missing | GET /api/employees/:id/history | No workflow persistence | None | P1 | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | - | No Spring handler |
| Employees | employees.assignments - Assignments for an employee | Partial | Missing | GET /v1/employees/:id/assignments | No workflow persistence | None | P1 | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | - | No Spring handler |
| Employees | employees.attendance - Attendance records for an employee | Partial | Missing | GET /v1/employees/:id/attendance | No workflow persistence | None | P1 | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | - | No Spring handler |
| Employees | employees.leave - Leave requests for an employee | Partial | Missing | GET /v1/employees/:id/leave-requests | No workflow persistence | None | P1 | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | - | No Spring handler |
| Employees | employees.boards - Boards the employee belongs to | Partial | Missing | GET /v1/employees/:id/boards | No workflow persistence | None | P1 | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | - | No Spring handler |
| Master data | terminals.list - List terminals | Client implemented | Implemented | GET /v1/terminals | JPA | Aligned | P1 | features/master-data/api.ts, features/master-data/config.tsx | controller/OrgController.java | Repository or authentication path present |
| Master data | terminals.create - Create terminal | Client implemented | Implemented | POST /v1/terminals | JPA | Aligned | P1 | features/master-data/api.ts | controller/OrgController.java | Repository or authentication path present |
| Master data | terminals.update - Update terminal / status | Partial | Missing | PUT /v1/terminals/:id | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | yards.list - List yards | Partial | Missing | GET /v1/yards | No workflow persistence | None | P1 | features/master-data/api.ts, features/master-data/config.tsx | - | No Spring handler |
| Master data | yards.create - Create yard | Partial | Missing | POST /v1/yards | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | yards.update - Update yard | Partial | Missing | PUT /v1/yards/:id | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | trains.list - List trains | Partial | Missing | GET /v1/trains | No workflow persistence | None | P1 | features/master-data/api.ts, features/master-data/config.tsx | - | No Spring handler |
| Master data | trains.create - Create train | Partial | Missing | POST /v1/trains | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | trains.update - Update train incl. delay / cancellation | Partial | Missing | PUT /v1/trains/:id | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | jobs.list - List jobs | Partial | Missing | GET /v1/jobs | No workflow persistence | None | P1 | features/master-data/api.ts, features/master-data/config.tsx | - | No Spring handler |
| Master data | jobs.create - Create job | Partial | Missing | POST /v1/jobs | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | jobs.update - Update job | Partial | Missing | PUT /v1/jobs/:id | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | positions.list - List positions | Partial | Missing | GET /v1/positions | No workflow persistence | None | P1 | features/master-data/api.ts, features/master-data/config.tsx, features/vacancies/components/VacancyForm.tsx | - | No Spring handler |
| Master data | positions.create - Create position | Partial | Missing | POST /v1/positions | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | positions.update - Update position | Partial | Missing | PUT /v1/positions/:id | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | assignmentTypes.list - List assignment types | Partial | Missing | GET /v1/assignment-types | No workflow persistence | None | P1 | features/master-data/api.ts, features/master-data/config.tsx | - | No Spring handler |
| Master data | assignmentTypes.create - Create assignment type | Partial | Missing | POST /v1/assignment-types | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Master data | assignmentTypes.update - Update assignment type | Partial | Missing | PUT /v1/assignment-types/:id | No workflow persistence | None | P1 | features/master-data/api.ts | - | No Spring handler |
| Crew boards | boards.list - List boards (filter by terminal/type) | Partial | Missing | GET /v1/boards | No workflow persistence | None | P1 | features/boards/api.ts, features/boards/pages/BoardsPage.tsx, features/control-room/pages/ControlRoomPage.tsx, features/offline/pages/OfflinePage.tsx | - | No Spring handler |
| Crew boards | boards.create - Create board | Partial | Implemented | POST /v1/boards | JPA | Partial | P1 | features/boards/api.ts, features/boards/components/BoardForm.tsx | controller/OrgController.java | BoardForm.tsx offers ROTATION but entity/Ordering.java and V2 accept MILEAGE instead. boardPayload drops type, craft and status. |
| Crew boards | boards.get - Get board with ordered members | Partial | Implemented | GET /v1/boards/:id | JPA | Partial | P1 | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx, features/control-room/pages/ControlRoomPage.tsx, features/offline/pages/OfflinePage.tsx | controller/OrgController.java | BoardView.members is UUID[]. normalizeBoard expects objects, losing ID and name. |
| Crew boards | boards.update - Update board configuration | Partial | Missing | PUT /v1/boards/:id | No workflow persistence | None | P1 | features/boards/api.ts, features/boards/components/BoardForm.tsx | - | No Spring handler |
| Crew boards | boards.addMember - Add employee to board | Partial | Implemented | PUT /v1/boards/:id/members/:employeeId | JPA | Partial | P1 | features/boards/api.ts | controller/OrgController.java | Same UUID member issue on refresh. Missing board list limits navigation. |
| Crew boards | boards.removeMember - Remove employee from board | Partial | Missing | DELETE /v1/boards/:id/members/:employeeId | No workflow persistence | None | P1 | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx | - | No Spring handler |
| Crew boards | boards.history - Board ordering history | Partial | Missing | GET /v1/boards/:id/history | No workflow persistence | None | P1 | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx | - | No Spring handler |
| Crew boards | boards.snapshot - Historical board state at a timestamp | Partial | Missing | GET /v1/boards/:id/snapshot | No workflow persistence | None | P1 | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx | - | No Spring handler |
| Seniority | seniority.roster - Seniority roster | Partial | Missing | GET /v1/seniority/roster | No workflow persistence | None | P1 | features/seniority/api.ts, features/seniority/pages/SeniorityPage.tsx | - | No Spring handler |
| Seniority | seniority.districts - Seniority districts | Partial | Missing | GET /v1/seniority/districts | No workflow persistence | None | P1 | features/seniority/api.ts | - | No Spring handler |
| Seniority | seniority.tieBreakers - Tie-breaker configuration | Partial | Missing | GET /v1/seniority/tie-breakers | No workflow persistence | None | P1 | features/seniority/api.ts, features/seniority/pages/SeniorityPage.tsx | - | No Spring handler |
| Seniority | seniority.updateTieBreakers - Update tie-breaker configuration | Partial | Missing | PUT /v1/seniority/tie-breakers | No workflow persistence | None | P1 | features/seniority/api.ts | - | No Spring handler |
| Qualifications | qualifications.catalogue - Qualification catalogue | Partial | Missing | GET /v1/qualifications | No workflow persistence | None | P1 | features/qualifications/api.ts | - | No Spring handler |
| Qualifications | qualifications.createDef - Add catalogue entry | Partial | Missing | POST /v1/qualifications | No workflow persistence | None | P1 | features/qualifications/api.ts | - | No Spring handler |
| Qualifications | qualifications.records - Employee qualification records with expiry | Partial | Missing | GET /v1/qualification-records | No workflow persistence | None | P1 | features/qualifications/api.ts, features/employees/pages/EmployeeProfilePage.tsx, features/qualifications/pages/QualificationsPage.tsx | - | No Spring handler |
| Qualifications | qualifications.uploadEvidence - Upload evidence document | Partial | Missing | POST /v1/qualification-records/:id/evidence | No workflow persistence | None | P1 | features/qualifications/api.ts, features/qualifications/pages/QualificationsPage.tsx | - | No Spring handler |
| Qualifications | qualifications.verify - Verify / reject record | Partial | Missing | POST /v1/qualification-records/:id/verify | No workflow persistence | None | P1 | features/qualifications/api.ts, features/qualifications/pages/QualificationsPage.tsx | - | No Spring handler |
| Scheduling | schedule.list - Assignments in a date range | Partial | Missing | GET /v1/assignments | No workflow persistence | None | P1 | features/scheduling/api.ts, features/dashboards/components/Widgets.tsx, features/dashboards/pages/RoleDashboards.tsx, features/scheduling/pages/SchedulingPage.tsx | - | No Spring handler |
| Scheduling | schedule.create - Create assignment (regular/temporary/relief/deadhead) | Partial | Missing | POST /v1/assignments | No workflow persistence | None | P1 | features/scheduling/api.ts, features/scheduling/components/AssignmentDrawer.tsx, features/scheduling/pages/SchedulingPage.tsx | - | No Spring handler |
| Scheduling | schedule.update - Modify / move assignment | Partial | Missing | PUT /v1/assignments/:id | No workflow persistence | None | P1 | features/scheduling/api.ts, features/scheduling/components/AssignmentDrawer.tsx | - | No Spring handler |
| Scheduling | schedule.cancel - Cancel assignment | Partial | Missing | POST /v1/assignments/:id/cancel | No workflow persistence | None | P1 | features/scheduling/api.ts | - | No Spring handler |
| Scheduling | schedule.validate - Backend validation (conflicts, qualifications, duty/rest) before commit | Partial | Missing | POST /v1/assignments/validate | No workflow persistence | None | P1 | features/scheduling/api.ts, features/scheduling/components/AssignmentDrawer.tsx | - | No Spring handler |
| Scheduling | schedule.replacement - Request replacement → creates vacancy | Partial | Missing | POST /v1/assignments/:id/replacement-request | No workflow persistence | None | P1 | features/scheduling/api.ts | - | No Spring handler |
| Scheduling | schedule.templates - Schedule templates | Partial | Missing | GET /v1/schedule-templates | No workflow persistence | None | P1 | features/scheduling/api.ts | - | No Spring handler |
| Scheduling | schedule.createTemplate - Create template | Partial | Missing | POST /v1/schedule-templates | No workflow persistence | None | P1 | features/scheduling/api.ts | - | No Spring handler |
| Scheduling | schedule.applyTemplate - Generate assignments from template | Partial | Missing | POST /v1/schedule-templates/:id/apply | No workflow persistence | None | P1 | features/scheduling/api.ts | - | No Spring handler |
| Vacancies | vacancies.listOpen - List open vacancies | Client implemented | Stub | GET /v1/vacancies | No workflow persistence | Partial | P1 | features/vacancies/api.ts, features/control-room/pages/ControlRoomPage.tsx, features/dashboards/pages/RoleDashboards.tsx, features/offline/pages/OfflinePage.tsx, features/vacancies/pages/VacanciesPage.tsx, features/vacancies/pages/VacancyDetailPage.tsx | controller/VacancyController.java | Placeholder with no durable workflow |
| Vacancies | vacancies.create - Create vacancy | Client implemented | Stub | POST /v1/vacancies | No workflow persistence | Partial | P1 | features/vacancies/api.ts, features/vacancies/components/VacancyForm.tsx | controller/VacancyController.java | Placeholder with no durable workflow |
| Vacancies | vacancies.eligibleCrew - Backend-ranked eligible crew with exclusion reasons | Partial | Stub | GET /v1/vacancies/:id/eligible-crew | No workflow persistence | Partial | P0 | features/vacancies/api.ts, features/control-room/pages/ControlRoomPage.tsx, features/vacancies/pages/VacancyDetailPage.tsx | controller/VacancyController.java | Empty regardless of board and qualification data. |
| Vacancies | vacancies.all - All vacancies incl. filled/cancelled | Partial | Missing | GET /v1/vacancies/search | No workflow persistence | None | P1 | features/vacancies/api.ts, features/vacancies/pages/VacanciesPage.tsx | - | No Spring handler |
| Vacancies | vacancies.get - Vacancy detail | Partial | Missing | GET /v1/vacancies/:id | No workflow persistence | None | P1 | features/vacancies/api.ts | - | No Spring handler |
| Vacancies | vacancies.history - Vacancy event history | Partial | Missing | GET /v1/vacancies/:id/history | No workflow persistence | None | P1 | features/vacancies/api.ts, features/vacancies/pages/VacancyDetailPage.tsx | - | No Spring handler |
| Vacancies | vacancies.cancel - Cancel vacancy | Partial | Missing | POST /v1/vacancies/:id/cancel | No workflow persistence | None | P1 | features/vacancies/api.ts | - | No Spring handler |
| Vacancies | vacancies.escalate - Escalate vacancy | Partial | Missing | POST /v1/vacancies/:id/escalate | No workflow persistence | None | P1 | features/vacancies/api.ts | - | No Spring handler |
| Calling | calls.start - Start crew call (backend sequences candidates & sends messages) | Partial | Stub | POST /v1/calls | No workflow persistence | Partial | P0 | features/calling/api.ts, features/calling/components/StartCallDialog.tsx | controller/CallController.java | CallView lacks attempts. StartCallRequest has no manual target. |
| Calling | calls.get - Get call with attempts | Partial | Stub | GET /v1/calls/:id | No workflow persistence | Partial | P0 | features/calling/api.ts, features/calling/components/CallPanel.tsx, features/calling/pages/CallDetailPage.tsx | controller/CallController.java | Synthetic IN_PROGRESS with no attempts. Cannot supply attemptId for outcome. |
| Calling | calls.recordOutcome - Record attempt outcome | Client implemented | Stub | POST /v1/calls/:id/attempts/:attemptId/outcome | No workflow persistence | Partial | P0 | features/calling/api.ts | controller/CallController.java | Placeholder with no durable workflow |
| Calling | calls.requestOverride - Request override for a specific employee | Partial | Stub | POST /v1/calls/:id/override | No workflow persistence | Partial | P0 | features/calling/api.ts | controller/CallController.java | Returns CallView instead of a distinct approval workflow. |
| Calling | calls.approveOverride - Approve override (backend refuses hard-stop overrides) | Partial | Stub | POST /v1/calls/overrides/:id/approve | No workflow persistence | Partial | P0 | features/calling/api.ts | controller/CallController.java | CallView returned for OverrideRequest. No persisted override or separation check. |
| Calling | calls.list - Active and recent calls | Partial | Missing | GET /v1/calls | No workflow persistence | None | P0 | features/calling/api.ts, features/calling/pages/CallingPage.tsx, features/dashboards/pages/RoleDashboards.tsx | - | No Spring handler |
| Calling | calls.cancel - Cancel an in-progress call | Partial | Missing | POST /v1/calls/:id/cancel | No workflow persistence | None | P0 | features/calling/api.ts | - | No Spring handler |
| Calling | calls.overrides - Override requests | Partial | Missing | GET /v1/calls/overrides | No workflow persistence | None | P0 | features/calling/api.ts, features/control-room/pages/ControlRoomPage.tsx | - | No Spring handler |
| Calling | calls.advance - Supervised mode: approve contacting next candidate | Partial | Missing | POST /v1/calls/:id/advance | No workflow persistence | None | P0 | features/calling/api.ts, features/calling/components/StartCallDialog.tsx | - | No Spring handler |
| Duty & rest | dutyRest.recordTime - Record on/off duty time | Partial | Stub | POST /v1/time-records | No workflow persistence | Partial | P0 | features/duty-rest/api.ts | controller/DutyRestController.java | Void despite TimeRecord registry response. Service TODO and UI success toast. |
| Duty & rest | dutyRest.status - Backend-calculated duty/rest status | Partial | Stub | GET /v1/employees/:id/duty-rest | No workflow persistence | Partial | P0 | features/duty-rest/api.ts, features/duty-rest/pages/EmployeeDutyRestPage.tsx, features/employees/pages/EmployeeProfilePage.tsx | controller/DutyRestController.java | Always eligible. status and minutesWorked differ from state and currentDutyMinutes. No windows. |
| Duty & rest | dutyRest.projection - Project status for a prospective assignment | Partial | Stub | GET /v1/employees/:id/duty-rest/projection | No workflow persistence | Partial | P0 | features/duty-rest/api.ts, features/duty-rest/pages/EmployeeDutyRestPage.tsx | controller/DutyRestController.java | Adds duration without checking limits. No rolling windows or rule evidence. |
| Duty & rest | dutyRest.overview - Compliance overview for many employees | Partial | Missing | GET /v1/duty-rest | No workflow persistence | None | P0 | features/duty-rest/api.ts, features/duty-rest/pages/DutyRestPage.tsx | - | No Spring handler |
| Rules | rules.active - Active rules on a date | Client implemented | Stub | GET /v1/rules | No workflow persistence | Partial | P1 | features/rules/api.ts, features/rules/pages/RuleDetailPage.tsx, features/rules/pages/RulesPage.tsx | controller/RuleController.java | Placeholder with no durable workflow |
| Rules | rules.draft - Create draft rule | Client implemented | Stub | POST /v1/rules | No workflow persistence | Partial | P1 | features/rules/api.ts, features/rules/pages/RuleEditorPage.tsx | controller/RuleController.java | Placeholder with no durable workflow |
| Rules | rules.simulate - Simulate rule over historical period | Client implemented | Stub | POST /v1/rules/:id/simulate | No workflow persistence | Partial | P1 | features/rules/api.ts, features/rules/pages/RuleDetailPage.tsx | controller/RuleController.java | Placeholder with no durable workflow |
| Rules | rules.approve - Approve rule | Partial | Stub | POST /v1/rules/:id/approve | No workflow persistence | Partial | P1 | features/rules/api.ts | controller/RuleController.java | Creates fixed GLOBAL ALLOW response. |
| Rules | rules.all - All rules incl. drafts and history | Partial | Missing | GET /v1/rules/catalog | No workflow persistence | None | P1 | features/rules/api.ts, features/rules/pages/RulesPage.tsx | - | No Spring handler |
| Rules | rules.get - Rule detail | Partial | Missing | GET /v1/rules/:id | No workflow persistence | None | P1 | features/rules/api.ts, features/rules/pages/RuleDetailPage.tsx | - | No Spring handler |
| Rules | rules.update - Edit draft (creates new version) | Partial | Missing | PUT /v1/rules/:id | No workflow persistence | None | P1 | features/rules/api.ts, features/rules/pages/RuleDetailPage.tsx, features/rules/pages/RuleEditorPage.tsx | - | No Spring handler |
| Rules | rules.versions - Version history | Partial | Missing | GET /v1/rules/:id/versions | No workflow persistence | None | P1 | features/rules/api.ts | - | No Spring handler |
| Rules | rules.schedule - Schedule activation | Partial | Missing | POST /v1/rules/:id/schedule | No workflow persistence | None | P1 | features/rules/api.ts | - | No Spring handler |
| Rules | rules.schema - Backend-supported rule types, fields, operators, units | Partial | Missing | GET /v1/rules/schema | No workflow persistence | None | P1 | features/rules/api.ts, features/rules/pages/RuleEditorPage.tsx | - | No Spring handler |
| Leave | leave.pending - Pending leave requests | Client implemented | Stub | GET /v1/leave-requests | No workflow persistence | Partial | P1 | features/leave/api.ts, features/leave/pages/LeavePage.tsx | controller/LeaveController.java | Placeholder with no durable workflow |
| Leave | leave.decide - Approve / deny leave | Partial | Stub | POST /v1/leave-requests/:id/decision | No workflow persistence | Partial | P1 | features/leave/api.ts | controller/LeaveController.java | Uses actor and current timestamps instead of loading the request. |
| Leave | leave.history - Decided leave requests | Partial | Missing | GET /v1/leave-requests/history | No workflow persistence | None | P1 | features/leave/api.ts | - | No Spring handler |
| Leave | leave.calendar - Approved absences for calendar | Partial | Missing | GET /v1/leave-calendar | No workflow persistence | None | P1 | features/leave/api.ts | - | No Spring handler |
| Leave | leave.availability - Availability summary by day | Partial | Missing | GET /v1/availability | No workflow persistence | None | P1 | features/leave/api.ts, features/leave/pages/LeavePage.tsx | - | No Spring handler |
| Vacation | vacation.previewRun - Run vacation allocation preview | Client implemented | Stub | POST /v1/vacation-runs | No workflow persistence | Partial | P2 | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | controller/VacationController.java | Placeholder with no durable workflow |
| Vacation | vacation.publishRun - Publish vacation run | Partial | Stub | POST /v1/vacation-runs/:id/publish | No workflow persistence | Partial | P2 | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | controller/VacationController.java | Returns UNKNOWN craft and zero year. |
| Vacation | vacation.runs - List vacation runs | Partial | Missing | GET /v1/vacation-runs | No workflow persistence | None | P2 | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | - | No Spring handler |
| Vacation | vacation.reverse - Reverse unpublished run | Partial | Missing | POST /v1/vacation-runs/:id/reverse | No workflow persistence | None | P2 | features/leave/api.ts | - | No Spring handler |
| Vacation | vacation.allocate - Manual allocation override (pre-publication) | Partial | Missing | PUT /v1/vacation-runs/:id/allocations/:employeeId | No workflow persistence | None | P2 | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | - | No Spring handler |
| Vacation | vacation.settings - Entitlements, periods, concurrency limits | Partial | Missing | GET /v1/vacation/settings | No workflow persistence | None | P2 | features/leave/api.ts | - | No Spring handler |
| Vacation | vacation.updateSettings - Update vacation settings | Partial | Missing | PUT /v1/vacation/settings | No workflow persistence | None | P2 | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | - | No Spring handler |
| Vacation | vacation.preferences - All employee preferences | Partial | Missing | GET /v1/vacation/preferences | No workflow persistence | None | P2 | features/leave/api.ts | - | No Spring handler |
| Attendance | attendance.list - Daily attendance records | Partial | Missing | GET /v1/attendance | No workflow persistence | None | P1 | features/attendance/api.ts, features/attendance/pages/AttendancePage.tsx | - | No Spring handler |
| Attendance | attendance.manual - Manual time entry (requires approval) | Partial | Missing | POST /v1/attendance/manual | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Attendance | attendance.corrections - Time correction requests | Partial | Missing | GET /v1/time-corrections | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Attendance | attendance.requestCorrection - Submit time correction | Partial | Missing | POST /v1/time-corrections | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Attendance | attendance.decide - Approve / deny time, mileage, overtime or correction | Partial | Missing | POST /v1/time-approvals/:id/decision | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Attendance | mileage.list - Mileage records | Partial | Missing | GET /v1/mileage | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Attendance | overtime.list - Overtime records | Partial | Missing | GET /v1/overtime | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Attendance | equalization.summary - Overtime / mileage equalization summary | Partial | Missing | GET /v1/equalization | No workflow persistence | None | P1 | features/attendance/api.ts, features/attendance/pages/AttendancePage.tsx | - | No Spring handler |
| Attendance | payroll.export - Payroll events for a period (preview / export) | Partial | Stub | GET /v1/integration/payroll-export | No workflow persistence | Partial | P1 | features/attendance/api.ts, features/attendance/pages/AttendancePage.tsx | controller/IntegrationController.java | Always empty. integrations.manage excludes MANAGER. |
| Attendance | payroll.batches - Payroll export batch status | Partial | Missing | GET /v1/integration/payroll-export/batches | No workflow persistence | None | P1 | features/attendance/api.ts | - | No Spring handler |
| Bidding | bidding.open - Open bid cycle | Client implemented | Stub | POST /v1/bid-cycles | No workflow persistence | Partial | P1 | features/bidding/api.ts | controller/BidCycleController.java | Placeholder with no durable workflow |
| Bidding | bidding.preview - Batch award preview with explanations | Partial | Stub | POST /v1/bid-cycles/:id/award-preview | No workflow persistence | Partial | P1 | features/bidding/api.ts, features/bidding/pages/BidCyclePage.tsx | controller/BidCycleController.java | AwardView.jobToEmployeeAwards is a map. awardsFrom reads arrays. |
| Bidding | bidding.publish - Publish awards | Partial | Stub | POST /v1/bid-cycles/:id/publish | No workflow persistence | Partial | P1 | features/bidding/api.ts | controller/BidCycleController.java | AwardView returned to BidCycle mutation. |
| Bidding | bidding.cycles - List bid cycles | Partial | Missing | GET /v1/bid-cycles | No workflow persistence | None | P1 | features/bidding/api.ts, features/bidding/pages/BiddingPage.tsx | - | No Spring handler |
| Bidding | bidding.get - Bid cycle detail | Partial | Missing | GET /v1/bid-cycles/:id | No workflow persistence | None | P1 | features/bidding/api.ts, features/bidding/pages/BidCyclePage.tsx | - | No Spring handler |
| Bidding | bidding.bids - Submitted bids | Partial | Missing | GET /v1/bid-cycles/:id/bids | No workflow persistence | None | P1 | features/bidding/api.ts | - | No Spring handler |
| Bidding | bidding.awards - Published awards | Partial | Missing | GET /v1/bid-cycles/:id/awards | No workflow persistence | None | P1 | features/bidding/api.ts | - | No Spring handler |
| Self-service | me.schedule - My schedule | Partial | Stub | GET /v1/me/schedule | No workflow persistence | Partial | P1 | features/self-service/api.ts, features/self-service/pages/MySchedule.tsx | controller/SelfServiceController.java | ScheduleView.upcomingAssignments is a string list inside an object. useApiList expects ScheduleItem rows. |
| Self-service | me.requestLeave - Request leave / book-off / rest | Client implemented | Stub | POST /v1/me/leave-requests | No workflow persistence | Partial | P1 | features/self-service/api.ts | controller/SelfServiceController.java | Placeholder with no durable workflow |
| Self-service | me.submitBid - Submit / revise ranked bid | Partial | Stub | PUT /v1/me/bids/:cycleId | No workflow persistence | Partial | P1 | features/self-service/api.ts | controller/SelfServiceController.java | Void persistence TODO. |
| Self-service | me.ackNotice - Acknowledge notice | Partial | Stub | POST /v1/me/notices/:id/acknowledge | No workflow persistence | Partial | P1 | features/self-service/api.ts | controller/SelfServiceController.java | Void persistence TODO. |
| Self-service | me.leaveRequests - My leave requests | Partial | Missing | GET /v1/me/leave-requests | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyLeave.tsx | - | No Spring handler |
| Self-service | me.cancelLeave - Cancel pending request | Partial | Missing | POST /v1/me/leave-requests/:id/cancel | No workflow persistence | None | P1 | features/self-service/api.ts | - | No Spring handler |
| Self-service | me.balances - My leave balances | Partial | Missing | GET /v1/me/leave-balances | No workflow persistence | None | P1 | features/self-service/api.ts | - | No Spring handler |
| Self-service | me.notices - Notices | Partial | Missing | GET /v1/me/notices | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyNotices.tsx | - | No Spring handler |
| Self-service | me.profile - My profile | Partial | Missing | GET /v1/me/profile | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyProfile.tsx | - | No Spring handler |
| Self-service | me.updateContact - Update contact preferences | Partial | Missing | PUT /v1/me/contact-preferences | No workflow persistence | None | P1 | features/self-service/api.ts | - | No Spring handler |
| Self-service | me.dutyRest - My duty/rest status | Partial | Missing | GET /v1/me/duty-rest | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyDutyRest.tsx | - | No Spring handler |
| Self-service | me.board - My board positions | Partial | Missing | GET /v1/me/board-position | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyBoard.tsx | - | No Spring handler |
| Self-service | me.calls - My pending / recent call-outs | Partial | Missing | GET /v1/me/calls | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyCalls.tsx | - | No Spring handler |
| Self-service | me.respondCall - Accept / refuse call-out | Partial | Missing | POST /v1/me/calls/:attemptId/response | No workflow persistence | None | P0 | features/self-service/api.ts | - | No Spring handler |
| Self-service | me.bids - Open cycles and my submitted bids | Partial | Missing | GET /v1/me/bids | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyBids.tsx | - | No Spring handler |
| Self-service | me.vacationPrefs - My vacation preferences | Partial | Missing | GET /v1/me/vacation-preferences | No workflow persistence | None | P1 | features/self-service/api.ts, features/self-service/pages/MyVacation.tsx | - | No Spring handler |
| Self-service | me.updateVacationPrefs - Update vacation preferences | Partial | Missing | PUT /v1/me/vacation-preferences | No workflow persistence | None | P1 | features/self-service/api.ts | - | No Spring handler |
| Approvals | approvals.list - Unified approval queue | Partial | Missing | GET /v1/approvals | No workflow persistence | None | P1 | features/approvals/api.ts, features/approvals/pages/ApprovalsPage.tsx, features/approvals/pages/SupervisorDashboard.tsx, features/dashboards/components/Widgets.tsx | - | No Spring handler |
| Approvals | approvals.decide - Approve / reject / escalate (multi-level) | Partial | Missing | POST /v1/approvals/:id/decision | No workflow persistence | None | P1 | features/approvals/api.ts | - | No Spring handler |
| Reports | reports.dashboard - Operational dashboard metrics | Partial | Stub | GET /v1/reports/dashboard | No workflow persistence | Partial | P2 | features/reports/api.ts, features/approvals/pages/SupervisorDashboard.tsx, features/dashboards/pages/AdminDashboard.tsx, features/reports/pages/ManagerDashboard.tsx | controller/ReportController.java | Only terminal and three zero counts. No trend series or workforce totals. |
| Reports | reports.callLogCsv - Call log CSV export | Partial | Stub | GET /v1/reports/call-log.csv | No workflow persistence | Partial | P2 | features/reports/api.ts, features/reports/pages/ReportsPage.tsx | controller/ReportController.java | Header only. |
| Reports | reports.analytics - Management analytics series | Partial | Missing | GET /v1/reports/analytics | No workflow persistence | None | P2 | features/reports/api.ts, features/reports/pages/ManagerDashboard.tsx | - | No Spring handler |
| Reports | reports.run - Run report definition (builder & standard reports) | Partial | Missing | POST /v1/reports/query | No workflow persistence | None | P2 | features/reports/api.ts, features/reports/pages/ReportBuilderPage.tsx, features/reports/pages/ReportsPage.tsx, features/reports/pages/ReportViewPage.tsx | - | No Spring handler |
| Reports | reports.saved - Saved reports | Partial | Missing | GET /v1/reports/saved | No workflow persistence | None | P3 | features/reports/api.ts | - | No Spring handler |
| Reports | reports.save - Save / schedule report | Partial | Missing | POST /v1/reports/saved | No workflow persistence | None | P3 | features/reports/api.ts, features/reports/pages/ReportBuilderPage.tsx | - | No Spring handler |
| Reports | reports.export - Server-side export (XLSX / PDF / CSV) | No direct use | Missing | POST /v1/reports/export | No workflow persistence | None | P2 | lib/export.ts (local) | - | No Spring handler |
| Audit | audit.search - Search audit events (read-only) | Partial | Implemented | GET /v1/audit | JPA | Partial | P0 | features/admin/api.ts, features/admin/pages/AuditLogPage.tsx, features/rules/pages/RuleDetailPage.tsx | controller/AuditController.java | Page.content accepted. AuditView.occurredAt and actorId differ from at and actor. No page traversal in useAudit. |
| Administration | admin.users - Users | Partial | Missing | GET /v1/admin/users | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/UsersRolesPage.tsx | - | No Spring handler |
| Administration | admin.updateUser - Update roles / terminals / status | Partial | Missing | PUT /v1/admin/users/:id | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Administration | admin.inviteUser - Provision user (Entra ID object id) | Partial | Missing | POST /v1/admin/users | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Administration | admin.roles - Roles and permissions | Partial | Missing | GET /v1/admin/roles | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/UsersRolesPage.tsx | - | No Spring handler |
| Administration | admin.updateRole - Update role permissions | Partial | Missing | PUT /v1/admin/roles/:key | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/UsersRolesPage.tsx | - | No Spring handler |
| Administration | admin.permissions - Permission catalogue | No direct use | Missing | GET /v1/admin/permissions | No workflow persistence | None | P2 | lib/auth/permissions.ts (local) | - | No Spring handler |
| Administration | admin.settings - Organisation settings | Partial | Missing | GET /v1/admin/settings | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/OrganizationPage.tsx | - | No Spring handler |
| Administration | admin.updateSettings - Update organisation settings | Partial | Missing | PUT /v1/admin/settings | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Administration | admin.templates - Notification templates | Partial | Missing | GET /v1/admin/notification-templates | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/NotificationsAdminPage.tsx | - | No Spring handler |
| Administration | admin.updateTemplate - Update template | Partial | Missing | PUT /v1/admin/notification-templates/:id | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Administration | admin.previewTemplate - Server-rendered template preview | Partial | Missing | POST /v1/admin/notification-templates/:id/preview | No workflow persistence | None | P3 | features/admin/api.ts, features/admin/pages/NotificationsAdminPage.tsx | - | No Spring handler |
| Administration | admin.notificationLog - Notification delivery history | Partial | Missing | GET /v1/admin/notifications | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/NotificationsAdminPage.tsx | - | No Spring handler |
| Administration | admin.retryNotification - Retry failed notification | Partial | Missing | POST /v1/admin/notifications/:id/retry | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Privacy | privacy.retention - Retention policies | Partial | Missing | GET /v1/privacy/retention-policies | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/PrivacyPage.tsx | - | No Spring handler |
| Privacy | privacy.holds - Legal holds | Partial | Missing | GET /v1/privacy/legal-holds | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Privacy | privacy.createHold - Place legal hold | Partial | Missing | POST /v1/privacy/legal-holds | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Privacy | privacy.requests - Access / correction / export requests | Partial | Missing | GET /v1/privacy/requests | No workflow persistence | None | P2 | features/admin/api.ts, features/admin/pages/PrivacyPage.tsx | - | No Spring handler |
| Privacy | privacy.updateRequest - Update request status | Partial | Missing | POST /v1/privacy/requests/:id/status | No workflow persistence | None | P2 | features/admin/api.ts | - | No Spring handler |
| Offline | offline.outageReport - Submit outage log captured while offline (reviewed by supervisor) | Partial | Missing | POST /v1/outage-reports | No workflow persistence | None | P2 | features/offline/pages/OfflinePage.tsx | - | No Spring handler |
| Integrations | integration.bulkEmployees - Bulk import employees (HR feed / CSV) | Partial | Stub | POST /v1/integration/employees/bulk | No workflow persistence | Partial | P1 | features/employees/api.ts, features/employees/components/ImportDialog.tsx | controller/IntegrationController.java | ImportView.processedCount is not processed. Counts rows as processed without upserts or key replay. |
| Integrations | integrations.list - Integration status cards | Partial | Missing | GET /v1/integrations | No workflow persistence | None | P2 | features/integrations/api.ts, features/dashboards/components/Widgets.tsx, features/integrations/pages/IntegrationDetailPage.tsx, features/integrations/pages/IntegrationsPage.tsx | - | No Spring handler |
| Integrations | integrations.updateConfig - Update non-secret configuration | Partial | Missing | PUT /v1/integrations/:key/config | No workflow persistence | None | P2 | features/integrations/api.ts | - | No Spring handler |
| Integrations | integrations.mappings - Field mappings | Partial | Missing | GET /v1/integrations/:key/mappings | No workflow persistence | None | P2 | features/integrations/api.ts, features/integrations/pages/IntegrationDetailPage.tsx | - | No Spring handler |
| Integrations | integrations.updateMappings - Save field mappings | Partial | Missing | PUT /v1/integrations/:key/mappings | No workflow persistence | None | P2 | features/integrations/api.ts | - | No Spring handler |
| Integrations | integrations.test - Request connection test (executed server-side) | Partial | Missing | POST /v1/integrations/:key/test | No workflow persistence | None | P2 | features/integrations/api.ts, features/integrations/pages/IntegrationDetailPage.tsx | - | No Spring handler |
| Integrations | integrations.runs - Synchronization history | Partial | Missing | GET /v1/integrations/:key/runs | No workflow persistence | None | P2 | features/integrations/api.ts | - | No Spring handler |
| Integrations | integrations.failed - Failed message queue | Partial | Missing | GET /v1/integrations/failed-messages | No workflow persistence | None | P2 | features/integrations/api.ts | - | No Spring handler |
| Integrations | integrations.retry - Retry failed message | Partial | Missing | POST /v1/integrations/failed-messages/:id/retry | No workflow persistence | None | P2 | features/integrations/api.ts | - | No Spring handler |
| Integrations | integrations.reconciliation - Reconciliation report | Partial | Missing | GET /v1/integrations/:key/reconciliation | No workflow persistence | None | P2 | features/integrations/api.ts | - | No Spring handler |
| Auth | entra - Microsoft Entra sign-in and token validation | Client implemented | Partial | JWT /v1/auth/me | N/A | Partial | P0 | lib/auth/msal.ts | security/SecurityConfig.java | JWT via MSAL and Entra. Align enum names and authorities. Require tenant and audience in production. Keep dev tokens isolated. |
| Auth | rbac - Role and permission enforcement | Client implemented | Partial | JWT /v1/auth/me | N/A | Partial | P0 | lib/auth/profile.ts | security/EntraJwtAuthenticationConverter.java | JWT via MSAL and Entra. Align enum names and authorities. Require tenant and audience in production. Keep dev tokens isolated. |

## Routes from F/app/routes.tsx

~~~tsx
  ['admin/dashboard', P.AdminDashboard, 'admin:settings'],
  ['dispatcher/dashboard', P.DispatcherDashboard, 'controlroom:access'],
  ['scheduler/dashboard', P.SchedulerDashboard, 'schedule:write'],
  ['supervisor/dashboard', P.SupervisorDashboard, 'approvals:decide'],
  ['manager/dashboard', P.ManagerDashboard, 'reports:read'],
  ['employees', P.Employees, 'employees:read'],
  ['employees/:id', P.EmployeeProfile, 'employees:read'],
  ['master', P.MasterData, 'masterdata:read'],
  ['master/:entity', P.MasterData, 'masterdata:read'],
  ['boards', P.Boards, 'boards:read'],
  ['boards/:id', P.BoardDetail, 'boards:read'],
  ['seniority', P.Seniority, 'seniority:read'],
  ['qualifications', P.Qualifications, 'qualifications:read'],
  ['scheduling', P.Scheduling, 'schedule:read'],
  ['control-room', P.ControlRoom, 'controlroom:access'],
  ['vacancies', P.Vacancies, 'vacancies:read'],
  ['vacancies/:id', P.VacancyDetail, 'vacancies:read'],
  ['calling', P.Calling, 'calls:read'],
  ['calling/:id', P.CallDetail, 'calls:read'],
  ['duty-rest', P.DutyRest, 'dutyrest:read'],
  ['duty-rest/:employeeId', P.EmployeeDutyRest, 'dutyrest:read'],
  ['rules', P.Rules, 'rules:read'],
  ['rules/new', P.RuleEditor, 'rules:write'],
  ['rules/:id', P.RuleDetail, 'rules:read'],
  ['rules/:id/edit', P.RuleEditor, 'rules:write'],
  ['leave', P.Leave, 'leave:read'],
  ['vacation', P.Vacation, 'vacation:admin'],
  ['attendance', P.Attendance, 'attendance:read'],
  ['bidding', P.Bidding, 'bidding:read'],
  ['bidding/:id', P.BidCycle, 'bidding:read'],
  ['approvals', P.Approvals, 'approvals:read'],
  ['reports', P.Reports, 'reports:read'],
  ['reports/builder', P.ReportBuilder, 'reports:write'],
  ['reports/:key', P.ReportView, 'reports:read'],
  ['admin/users', P.Users, ['admin:users', 'admin:roles']],
  ['admin/notifications', P.NotificationsAdmin, 'admin:notifications'],
  ['admin/organization', P.Organization, 'admin:settings'],
  ['admin/audit', P.Audit, 'audit:read'],
  ['admin/privacy', P.Privacy, 'privacy:admin'],
  ['integrations', P.Integrations, 'integrations:read'],
  ['integrations/:key', P.IntegrationDetail, 'integrations:read'],
  ['offline', P.Offline, 'offline:access'],
  ['me', P.MyHome, 'self:read'],
  ['me/schedule', P.MySchedule, 'self:read'],
  ['me/calls', P.MyCalls, 'self:read'],
  ['me/board', P.MyBoard, 'self:read'],
  ['me/duty-rest', P.MyDutyRest, 'self:read'],
  ['me/leave', P.MyLeave, 'self:read'],
  ['me/vacation', P.MyVacation, 'self:read'],
  ['me/bids', P.MyBids, 'self:read'],
  ['me/notices', P.MyNotices, 'self:read'],
  ['me/profile', P.MyProfile, 'self:read'],
  { path: '/login', element: <LoginPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  { path: '/session-expired', element: <SessionExpiredPage /> },
  { path: '/access-denied', element: <AccessDeniedPage /> },
  { path: '/logout', element: <LogoutPage /> },
      { path: 'dashboard', element: <RoleHome /> },
      { path: 'admin', element: <Navigate to="/admin/dashboard" replace /> },
      { path: '*', element: <NotFoundPage /> },
~~~

## Component and form index

Static JSX scan of production TSX. Hook names connect screens to feature API files. Handler samples are abbreviated. No claim that every control was clicked. Generic controls inherit their parent permissions.

| File | Hooks | Interaction markers | Handler and gating samples |
|---|---|---|---|
| main.tsx |  |  |  |
| app/App.tsx | useUiStore, useState, useEffect |  |  |
| app/ErrorBoundary.tsx |  | onClick | () => (window.location.href = '/') / () => this.setState({ error: null  |
| app/guards.tsx | useAuthStore, useLocation | hasPermission, RequirePermission |  |
| app/routes.tsx |  | RequirePermission |  |
| app/shell/AppShell.tsx | useState, useCommandPalette, useAuthStore, useLocation, useIdleTimeout, useEffect |  |  |
| app/shell/Banners.tsx | useState, useOnline, useEffect, useLiveStore, useRegisterSW | onClick, disabled | () => { sessionStorage.setItem('crewrail-mock-banner', 'hidden'); setHidden(true); / () => setNeedRefresh(false) / () => updateServiceWorker(true) |
| app/shell/Brand.tsx |  |  |  |
| app/shell/Breadcrumbs.tsx | useLocation |  |  |
| app/shell/CommandPalette.tsx | useCommandPalette, useState, useHotkeys, useDebounce, usePermission, useGlobalSearch, useNavGroups, useNavigate, useEffect | onValueChange, onSelect |  |
| app/shell/NotificationCenter.tsx | useNotifications, useMarkNotificationsRead, useNavigate | onClick, disabled | () => onOpen(n) / !unread.length / () => mark.mutate('ALL') |
| app/shell/Sidebar.tsx | useNavGroups, useAuthStore, useNavBadges, useUiStore | hasPermission, onClick | onNavigate / toggleSidebar |
| app/shell/Topbar.tsx | useUiStore, useTerminals, useAuthStore, useNavigate | onChange, onSelect, onValueChange, onClick | onMenu / onSearch |
| components/charts/index.tsx | useState | onClick | () => setTable((t) => !t) |
| components/common/Cards.tsx |  |  |  |
| components/common/ConfirmDialog.tsx | useState, useEffect | onChange, onClick, disabled | () => onOpenChange(false) / loading / async () => { |
| components/common/DataSource.tsx |  |  |  |
| components/common/DataTable.tsx | useState, usePermission, useMemo, useReactTable, useRef, useVirtualizer | onCheckedChange, onClick, onChange, onSelect, disabled | (e) => e.stopPropagation() / onRowClick ? () => onRowClick(row.original) : undefined / !filteredCount / h.column.getToggleSortingHandler() / () => table.previousPage() / !table.getCanPreviousPage() / () => table.nextPage() / !table.getCanNextPage() |
| components/common/FileUpload.tsx | useRef, useState | disabled, onClick, onChange | disabled / () => !disabled && ref.current?.click() / () => { setFile(null); onFile(null); if (ref.current) ref.current.value = '';  |
| components/common/Filters.tsx | useState, useDebounce, useEffect | onChange, onClick | () => setLocal('') / () => onChange(r) |
| components/common/Form.tsx | useId | onChange, disabled, onClick | disabled / () => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value]) |
| components/common/Misc.tsx | usePermission |  |  |
| components/common/PageHeader.tsx |  |  |  |
| components/common/Pickers.tsx | useState, useNavigate, useCreatedRecords | endpointAvailable, onChange, disabled, onSubmit | disabled / (e) => { e.preventDefault(); if (id.trim()) nav(to(id.trim())); / !id.trim() |
| components/common/States.tsx |  | onClick | onRetry |
| components/common/StatusBadge.tsx |  |  |  |
| components/ui/badge.tsx |  |  |  |
| components/ui/button.tsx |  | endpointAvailable, disabled | disabled // loading // unavailable |
| components/ui/card.tsx |  |  |  |
| components/ui/dialog.tsx |  |  |  |
| components/ui/dropdown-menu.tsx |  | disabled |  |
| components/ui/input.tsx |  | disabled |  |
| components/ui/label.tsx |  | disabled |  |
| components/ui/misc.tsx |  | disabled |  |
| components/ui/popover.tsx |  |  |  |
| components/ui/sheet.tsx |  |  |  |
| components/ui/table.tsx |  |  |  |
| components/ui/tabs.tsx |  | disabled |  |
| components/ui/tooltip.tsx |  |  |  |
| features/master-data/config.tsx |  |  |  |
| features/admin/pages/AuditLogPage.tsx | useState, useAudit, useMemo | onChange |  |
| features/admin/pages/NotificationsAdminPage.tsx | useTemplates, useSaveTemplate, usePreviewTemplate, usePermission, useState, useRef, useEffect, useNotificationLog, useRetryNotification, useMemo | onClick, disabled, onChange, onCheckedChange | () => setSelId(t.id) / !canEdit / () => insert(f) / !dirty / () => setDraft({ ...sel / !dirty // unknown.length > 0 // !draft.body.trim() / () => save.mutate({ params: { id: sel.id / () => preview.mutate({ params: { id: sel.id / retry.isPending / () => retry.mutate({ params: { id: n.id  |
| features/admin/pages/OrganizationPage.tsx | useOrgSettings, useSaveSettings, useTerminals, usePermission, useForm, useEffect | onSubmit, disabled, onCheckedChange, onClick | handleSubmit((v) => save.mutate({ body: { ...v, escalationContacts: v.escalationContacts.split(',').map(( / !canEdit / !isDirty / () => q.data && reset({ ...q.data, escalationContacts: q.data.escalationContacts.join(', ')  |
| features/admin/pages/PrivacyPage.tsx | usePrivacyRequests, useUpdatePrivacyRequest, useMemo, useRetention, useHolds, useCreateHold, useState | disabled, onClick, onChange | update.isPending / () => update.mutate({ params: { id: r.id / () => setOpen(true) / () => setOpen(false) / name.trim().length < 3 // scope.trim().length < 3 / async () => { await create.mutateAsync({ body: { name, scope: `${scopeType |
| features/admin/pages/UsersRolesPage.tsx | usePermission, useUsers, useAuthStore, useState, useUpdateUser, useMemo, useTerminals, useInviteUser, useEffect, useRoles, useUpdateRole | onClick, disabled, onChange, onCheckedChange | () => setEditing(u) / u.id === me / () => setToggle(u) / () => setInviting(true) / !!user / onClose / !valid / async () => { / () => setDraft(Object.fromEntries(q.data!.map((r) => [r.key, [...r.permissions]]))) / () => setConfirm(true) / !canEdit // (r.key === 'ADMIN' && p.startsWith('admin:')) |
| features/approvals/components/ApprovalDrawer.tsx | useDecideApproval, usePermission, useOnline, useState, useEffect | onChange, disabled, onClick | !valid // !online / () => act('ESCALATE') / () => act('REJECT') / () => act('APPROVE') |
| features/approvals/pages/ApprovalsPage.tsx | useApprovals, useSearchParams, useState, useMemo | onValueChange, onChange |  |
| features/approvals/pages/SupervisorDashboard.tsx | useUiStore, useDashboard, useApprovals, useOverrides, useAttendance |  |  |
| features/attendance/components/AttendanceForms.tsx | useEmployees, useManualEntry, useForm, useEffect, useRequestCorrection | onSubmit, onClick | handleSubmit(async (v) => { / () => onOpenChange(false) / handleSubmit(async (v) => { await save.mutateAsync({ body: { ...v, previous: localInputToIso(v.previous), |
| features/attendance/pages/AttendancePage.tsx | useDecideTime, usePermission, useState, useAttendance, useMemo, useMileage, useOvertime, useCorrections, useEqualization, usePayrollBatches, usePayrollPreview | disabled, onClick, onChange | decide.isPending / (e) => { e.stopPropagation(); decide.mutate({ params: { id / () => setCorrOpen(true) / () => setManualOpen(true) / to < from / () => { setRun(true); if (run) void preview.refetch();  |
| features/auth/components/DevSignIn.tsx | useState | onSubmit, onClick, onChange, disabled | (e) => { e.preventDefault(); void submit(); / () => pickRole(r) / !username.trim() // !name.trim() |
| features/auth/pages/LoginPage.tsx | useAuthStore, useLocation, useNavigate, useState, useEntraInteraction, useEffect | onClick, disabled | msLogin / !entraConfigured // msLoading // msBusy |
| features/auth/pages/RailwayArt.tsx |  |  |  |
| features/auth/pages/StatusPages.tsx | useNavigate, useEffect, useAuthStore | onClick | async () => { await signOut(); nav('/login', { replace: true  |
| features/bidding/pages/BidCyclePage.tsx | useParams, useBidCycle, useJobs, usePermission, useCycleBids, usePreviewAwards, usePublishAwards, useState, usePublishedAwards, useMemo | endpointAvailable, onClick | async () => setPreviewAwards(awardsFrom(await preview.mutateAsync({ params: { id: c.id / () => setConfirm(true) |
| features/bidding/pages/BiddingPage.tsx | useBidCycles, useState, useJobs, useOpenCycle, useNavigate | endpointAvailable, onClick, disabled, onChange | () => setOpen(true) / () => onOpenChange(false) / !valid / async () => { const c = await create.mutateAsync({ body: bidCyclePayload({ jobIds, opens: localInputToIso |
| features/boards/components/AddMemberDialog.tsx | useEmployees, useAddBoardMember, useState, useMemo | onChange, onClick, disabled | () => setSelected(e.id) / () => onOpenChange(false) / !selected / async () => { await add.mutateAsync({ params: { id: board.id, employeeId: selected!  |
| features/boards/components/BoardForm.tsx | useTerminals, useCreateBoard, useUpdateBoard, useForm, useEffect | onSubmit, disabled, onClick | submit / !!board / !board / () => onOpenChange(false) |
| features/boards/pages/BoardDetailPage.tsx | useParams, useBoard, useLiveEvent, usePermission, useOnline, useRemoveBoardMember, useState, useMemo, useBoardHistory, useBoardSnapshot | endpointAvailable, onClick, disabled, onChange | (e) => e.stopPropagation() / (e) => { e.stopPropagation(); opts.onRemove!(row.original); / () => window.print() / () => setConfigOpen(true) / () => setAddOpen(true) / !online / () => setApplied(localInputToIso(at)) / !at |
| features/boards/pages/BoardsPage.tsx | useNavigate, useUiStore, useState, useBoards, useTerminals, useMemo | endpointAvailable, onClick, onValueChange, onChange | () => setCreateOpen(true) |
| features/calling/components/CallPanel.tsx | useCall, useOnline, usePermission, useState, useAdvanceCall, useCancelCall, useRecordOutcome, useEligibleCrew, useRequestOverride | onClick, disabled, onChange | () => advance.mutate({ params: { id: call.id / !online / () => setRecordFor(a) / () => setOverrideOpen(true) / () => setCancelOpen(true) / () => setOutcome(o) / onClose / !outcome / async () => { await record.mutateAsync({ params: { id: call.id, attemptId: attempt!.id / () => onOpenChange(false) / !valid / async () => { await req.mutateAsync({ params: { id: call.id  |
| features/calling/components/StartCallDialog.tsx | useOnline, useStartCall, useState, useEffect, useEligibleCrew | endpointAvailable, disabled, onChange, onSelect, onClick | !supported / () => onOpenChange(false) / submit / !canStart |
| features/calling/pages/CallDetailPage.tsx | useParams, useCall, useLiveEvent |  |  |
| features/calling/pages/CallingPage.tsx | useNavigate, useCalls, useLiveEvent, useOverrides, useMemo, useState, useDownloadCallLog, useApproveOverride | endpointAvailable, onChange, onClick, onSubmit, disabled | () => csv.mutate({ from: new Date(range.from).toISOString(), to: new Date(`${range.to / async (e) => { e.preventDefault(); await approve.mutateAsync({ params: { id: id.trim() / !id.trim() |
| features/control-room/components/EmployeeQuickView.tsx | usePermission, useEmployee, useDutyStatus |  |  |
| features/control-room/pages/ControlRoomPage.tsx | useNavigate, useOnline, usePermission, useUiStore, useOpenVacancies, useLiveEvent, useBoards, useState, useBoard, useRef, useEffect, useMemo, useSessionCalls, useHotkeys, useExceptions, useNotifications, useOverrides | endpointAvailable, onClick, disabled, onChange, onSelect | () => setFocus(focus === k ? null : k) / !search && !priority / () => { const name = [priority, search].filter(Boolean).join(' · '); saveFilter({ id: uuid(), scope: 'con / () => removeFilter(f.id) / () => setHelpOpen(true) / !selected // !online // !CALLABLE.includes(selected?.status ?? '') / () => setCallOpen(true) / () => setSelectedId(v.id) / () => setQuickView(m.employeeId) |
| features/dashboards/components/DashboardFilters.tsx | useUiStore, useTerminals, useBoards | onChange, disabled | !DASHBOARD_FILTERS_AVAILABLE |
| features/dashboards/components/Widgets.tsx | useActivity, useAssignments, useNotifications, usePermission, useApprovals, useIntegrations |  |  |
| features/dashboards/pages/AdminDashboard.tsx | useUiStore, useState, useDashboard | onClick, onChange | () => q.refetch() |
| features/dashboards/pages/RoleDashboards.tsx | useUiStore, useOpenVacancies, useCalls, useDutyOverview, useDashboard, useMemo, useAssignments |  |  |
| features/duty-rest/components/RecordTimeDialog.tsx | useEmployees, useRecordTime, useForm, useEffect | onSubmit, disabled, onClick | handleSubmit(async (v) => { await record.mutateAsync({ body: timeRecordPayload({ employeeId: v.employeeId / !!employeeId / () => onOpenChange(false) |
| features/duty-rest/pages/DutyRestPage.tsx | useNavigate, useUiStore, useState, useTerminals, useDutyOverview, useMemo, useEmployees | endpointAvailable, onClick, onChange, disabled | () => setRecordOpen(true) / !employees.data?.length |
| features/duty-rest/pages/EmployeeDutyRestPage.tsx | useParams, useDutyStatus, useEmployee, useState, useMemo, useDutyProjection | onClick, onChange, disabled | () => setRecordOpen(true) / () => setRun({ start: localInputToIso(start), minutes: Number(minutes) / !start // !Number.isSafeInteger(Number(minutes)) // Number(minutes) < 1 |
| features/employees/components/EmployeeForm.tsx | useTerminals, useQualificationCatalogue, usePermission, useSaveEmployee, useForm, useEffect | onSubmit, disabled, onChange, onClick | onSubmit / editing / editing && !full / !full / editing && !canSeniority / editing && !canQuals / () => onOpenChange(false) / editing && !isDirty |
| features/employees/components/ImportDialog.tsx | useState, useBulkImport | onClick, disabled | () => downloadBlob(toCsv([{ externalId: 'E9001', name: 'Sample Name', status: 'ACTIVE' / () => { setRows(null); setResult(null); onOpenChange(false); / submit / !valid.length |
| features/employees/pages/EmployeeProfilePage.tsx | useParams, useEmployee, useTerminalName, usePermission, useState, useDutyStatus, useQualificationRecords, useEmployeeBoards, useEmployeeAssignments, useEmployeeAttendance, useEmployeeLeave, useEmployeeHistory | onClick, onValueChange | () => setEdit(true) |
| features/employees/pages/EmployeesPage.tsx | useNavigate, useEmployees, useTerminals, useTerminalName, useUiStore, usePermission, useState, useMemo | onClick, onChange | () => setImportOpen(true) / () => setFormOpen(true) |
| features/integrations/pages/IntegrationDetailPage.tsx | useParams, useIntegrations, useTestConnection, usePermission, useSaveConfig, useMemo, useState, useEffect, useMappings, useSaveMappings, useSyncRuns, useReconciliation | onClick, disabled, onCheckedChange, onChange | () => test.mutate({ params: { key: i.key / !canEdit / !canEdit // String(v).includes('server-side') / !dirty / () => setDraft(Object.fromEntries(visible)) / () => save.mutate({ params: { key: i.key / () => setRows((r) => r.filter((_, k) => k !== i)) / () => setRows((r) => [...r, { source: '', target: '', transform: 'NONE', required: false / () => setRows(q.data!.map((m) => ({ ...m / !dirty // invalid / () => save.mutate({ params: { key: integrationKey  |
| features/integrations/pages/IntegrationsPage.tsx | useIntegrations, useFailedMessages, useRetryMessage, usePermission, useMemo | disabled, onClick | retry.isPending / () => retry.mutate({ params: { id: m.id  |
| features/leave/components/DecisionDialog.tsx | useDecideLeave, useState | onChange, onClick, disabled | onClose / needNote && note.trim().length < 10 / async () => { await decide.mutateAsync({ params: { id: request!.id  |
| features/leave/pages/LeavePage.tsx | usePendingLeave, useState, useMemo, useUiStore, useLeaveCalendar, useTerminals, useAvailabilitySummary, useLeaveHistory | onClick, onChange | (e) => { e.stopPropagation(); setDecide({ r, approve: true / (e) => { e.stopPropagation(); setDecide({ r, approve: false  |
| features/leave/pages/VacationAdminPage.tsx | useVacationRuns, useTerminalName, useState, useSessionRuns, usePublishRun, useReverseRun, usePermission, useMemo, useManualAllocate, useEffect, useTerminals, usePreviewRun, useVacationPreferences, useVacationSettings, useSaveVacationSettings | endpointAvailable, onClick, onSubmit, onChange, disabled, onCheckedChange | () => setCreateOpen(true) / (e) => { e.preventDefault(); const id = typedId.trim(); setOpened((o) => [...new Set([...o, id])]); setSe / !typedId.trim() / () => setSelected(r.id) / () => setManual(row.original) / () => setConfirm('reverse') / () => setConfirm('publish') / () => setWeeks((x) => x.filter((_, k) => k !== i)) / () => setWeeks((x) => [...x, { start: '', end: '' / onClose / !valid / async () => { await save.mutateAsync({ params: { id: run.id, employeeId: allocation |
| features/master-data/components/EntityForm.tsx | useOptions, useTerminals, useMasterList, useQualificationCatalogue, useSaveMaster, useMemo, useForm, useEffect | onSubmit, disabled, onChange, onCheckedChange, onClick | onSubmit / disabled / () => onOpenChange(false) |
| features/master-data/pages/MasterDataPage.tsx | useParams, useNavigate, useMasterList, useTerminalName, usePermission, useState, useMemo, useSaveMaster | endpointAvailable, onValueChange, onClick, onSelect, onChange | (e) => e.stopPropagation() / () => { setEditing(undefined); setFormOpen(true);  |
| features/offline/pages/OfflinePage.tsx | useOnline, useAuthStore, useState, useCallback, useEffect, useTerminals, useApiMutation | onClick, disabled, onChange | () => window.print() / !online / capture / () => setD({ ...d, manualCalls: d.manualCalls.filter((_, k) => k !== i) / () => setD({ ...d, manualCalls: [...d.manualCalls, { employee: '', vacancy: '', outcome: 'ACCEPTED', at: / !online // !valid / async () => { await submit.mutateAsync({ body: { startedAt: d.startedAt, endedAt: new Date().toISOString( |
| features/qualifications/pages/QualificationsPage.tsx | useQualificationRecords, useState, useMemo, usePermission, useVerifyQualification, useUploadEvidence, useQualificationCatalogue, useCreateQualificationDef, useForm | endpointAvailable, onValueChange, disabled, onSelect, onChange, onClick, onSubmit, onCheckedChange | !endpointAvailable('qualifications.uploadEvidence') / !endpointAvailable('qualifications.verify') / onClose / !file / async () => { await upload.mutateAsync({ id: record!.id, file: file! / () => { reset(); setOpen(true); / handleSubmit(async (v) => { await create.mutateAsync({ body: v / () => setOpen(false) |
| features/reports/components/ResultView.tsx | useResultColumns, useMemo |  |  |
| features/reports/pages/ManagerDashboard.tsx | useTerminals, useState, useAnalytics | disabled, onChange | !DASHBOARD_FILTERS_AVAILABLE |
| features/reports/pages/ReportBuilderPage.tsx | useSearchParams, useSavedReports, useReportQuery, useSaveReport, useState, useEffect, useMemo | onChange, disabled, onCheckedChange, onClick | !!def.groupBy / () => set({ filters: def.filters.filter((_, k) => k !== i) / () => set({ filters: [...def.filters, { field: '', op: 'eq', value: '' / !def.groupBy / !def.groupBy // def.aggregation === 'COUNT' / errors.length > 0 / () => run.mutate(query()) / errors.length > 0 // def.name.trim().length < 3 / async () => { const r = await save.mutateAsync({ body: def  |
| features/reports/pages/ReportsPage.tsx | useSavedReports, useDownloadCallLog, useState | onChange, disabled, onClick | to < from / () => callLog.mutate({ from: `${from |
| features/reports/pages/ReportViewPage.tsx | useParams, useTerminals, useReportQuery, useState, useEffect | onClick, onChange, disabled | () => window.print() / run / !!report.dateField && to < from |
| features/rules/components/Lifecycle.tsx |  |  |  |
| features/rules/pages/RuleDetailPage.tsx | useParams, useRule, useAuthStore, useState, useSimulateRule, useApproveRule, useScheduleRule, useRuleVersions, useMemo, useAudit | endpointAvailable, onClick, disabled, onChange | () => setConfirm('approve') / ownRule / () => setConfirm('schedule') / simRange.to < simRange.from // r.status === 'ACTIVE' // r.status === 'RETIRED' / async () => setSim(normalizeSimulation(await simulate.mutateAsync({ params: { id: r.id  |
| features/rules/pages/RuleEditorPage.tsx | useParams, useNavigate, useRule, useRuleSchema, useTerminals, useDraftRule, useUpdateRule, useForm, useFieldArray, useEffect, useMemo | endpointAvailable, onSubmit, disabled, onChange, onClick | submit / !extended / !!id / () => conds.remove(i) / SCHEMA_AVAILABLE && !typeDef / () => conds.append({ field: '', operator: 'GT', threshold: '', unit: 'NONE'  |
| features/rules/pages/RulesPage.tsx | useColumns, useMemo, useNavigate, useAllRules, useState, useActiveRules | onClick, onChange | (e) => e.stopPropagation() |
| features/scheduling/components/AssignmentDrawer.tsx | useOnline, usePermission, useEmployees, useJobs, usePositions, useTerminals, useCreateAssignment, useUpdateAssignment, useCancelAssignment, useReplacementRequest, useState, useForm, useEffect, useDebounce, useMemo | onSubmit, disabled, onClick | submit / readOnly / () => setConfirm('replace') / !online / () => setConfirm('cancel') / () => onOpenChange(false) / blocked // !online |
| features/scheduling/components/ScheduleTimeline.tsx | useMemo | onSelect, onClick | () => onSelect(a) |
| features/scheduling/components/TemplatesPanel.tsx | useTemplates, useTerminalName, useState, useApplyTemplate, useCreateTemplate, useTerminals, useJobs, usePositions | onClick, onChange, disabled | () => setCreateOpen(true) / () => setApplyFor(t) / () => { setResult(null); onClose(); / !from // !to // to < from / async () => setResult(await apply.mutateAsync({ params: { id: template!.id / slots.length === 1 / () => setSlots((x) => x.filter((_, k) => k !== i)) / () => setSlots((s) => [...s, { jobName: '', position: '', start: '06:00', durationMinutes: 480 / () => onOpenChange(false) / !valid / async () => { await create.mutateAsync({ body: { name, terminalId, recurren |
| features/scheduling/pages/SchedulingPage.tsx | useUiStore, useState, useTerminals, usePermission, useOnline, useAssignments, useUpdateAssignment, useRef, useMemo, useCallback | endpointAvailable, onSelect, onClick, disabled, onValueChange, onChange | () => setDrawer({ open: true, seed: { start: addHours(startOfDay(new Date()), 30).toISOString(), end: add / !online / () => setTlGroup(g) / () => setTlHours(h) / () => setTlStart((d) => addHours(d, -tlHours)) / () => setTlStart(tzStartOfToday()) / () => setTlStart((d) => addHours(d, tlHours)) |
| features/self-service/components/MobileBits.tsx |  |  |  |
| features/self-service/pages/MyBids.tsx | useMyBids, useSubmitBid, useOnline, useState, useEffect | endpointAvailable, onSubmit, onChange, disabled, onClick | async (e) => { e.preventDefault(); await submit.mutateAsync({ params: { cycleId: cycleId.trim() / !online // !cycleId.trim() // !jobs.length / i === 0 / () => move(i, -1) / i === ranked.length - 1 / () => move(i, 1) / () => setRanked((r) => r.filter((x) => x !== id)) / () => setRanked((r) => [...r, j.id]) / !online // !dirty // !ranked.length / () => submit.mutate({ params: { cycleId: b.cycle.id  |
| features/self-service/pages/MyBoard.tsx | useMyBoard |  |  |
| features/self-service/pages/MyCalls.tsx | useState, useEffect, useMyCalls, useRespondCall, useOnline | disabled, onClick | !online // respond.isPending / () => setDeclining(c) / !online / () => answer(c, 'ACCEPTED') |
| features/self-service/pages/MyDutyRest.tsx | useMyDutyRest |  |  |
| features/self-service/pages/MyHome.tsx | useAuthStore, useMySchedule, useMyCalls, useMyBoard, useMyDutyRest, useMyNotices, useMyBalances |  |  |
| features/self-service/pages/MyLeave.tsx | useMyLeave, useMyBalances, useCancelMyLeave, useOnline, useState, useRequestLeave, useForm, useEffect | disabled, onClick, onSubmit | !online / () => setOpen(true) / () => setCancelling(l) / handleSubmit(async (v) => { await req.mutateAsync({ body: leaveRequestPayload({ type: v.type, from: local |
| features/self-service/pages/MyNotices.tsx | useMyNotices, useAckNotice, useOnline, useState | endpointAvailable, disabled, onClick, onSubmit, onChange | !online / () => ack.mutate({ params: { id: n.id / async (e) => { e.preventDefault(); await ack.mutateAsync({ params: { id: id.trim() / !online // !id.trim() |
| features/self-service/pages/MyProfile.tsx | useMyProfile, useUpdateContact, useOnline, useState, useEffect | onChange, onCheckedChange, disabled, onClick | !prefs.quietHours / !online // !dirty // !!phoneErr // !!chanErr // !prefs.channels.length / () => save.mutate({ body: { phone, contactPreferences: prefs / () => void signOut() |
| features/self-service/pages/MySchedule.tsx | useMySchedule, useState, useMemo | onClick, onValueChange | () => window.print() |
| features/self-service/pages/MyVacation.tsx | useMyVacationPrefs, useSaveVacationPrefs, useOnline, useState, useEffect | disabled, onClick, onChange | i === 0 / () => move(i, -1) / i === choices.length - 1 / () => move(i, 1) / () => setChoices((x) => x.filter((_, k) => k !== i)) / () => setChoices((x) => [...x, { start: '', end: '' / !online // !dirty // errors.some(Boolean) // !choices.length / () => save.mutate({ body: { year: q.data?.year, choices  |
| features/seniority/pages/SeniorityPage.tsx | useState, useRoster, useDistricts, useTerminals, usePermission, useMemo, useUpdateSeniority, useEffect, useTieBreakers, useSaveTieBreakers | onClick, onChange, disabled | (e) => e.stopPropagation() / () => setEditing(row.original) / !canWrite / i === 0 / () => move(i, -1) / i === rules.length - 1 / () => move(i, 1) / () => setRules((rs) => rs.filter((x) => x.field !== r.field).map((x, k) => ({ ...x, order: k + 1 / () => setRules((rs) => [...rs, { field: f, direction: 'ASC', order: rs.length + 1 / !dirty / () => setRules([...(q.data ?? [])].sort((a, b) => a.order - b.order)) / !dirty // !rules.length / () => save.mutate({ body: rules  |
| features/vacancies/components/EligibleCrewList.tsx | useEligibleCrew | onSelect, disabled, onClick | !onSelect / () => onSelect?.(c) |
| features/vacancies/components/VacancyForm.tsx | useJobs, useBoards, usePositions, useQualificationCatalogue, useCreateVacancy, useForm, useEffect | endpointAvailable, onSubmit, disabled, onChange, onClick | submit / !endpointAvailable('positions.list') / () => onOpenChange(false) |
| features/vacancies/pages/VacanciesPage.tsx | useNavigate, useAllVacancies, useLiveEvent, useTerminals, useUiStore, useState, useMemo | onClick, onValueChange, onChange | () => setCreateOpen(true) |
| features/vacancies/pages/VacancyDetailPage.tsx | useParams, useVacancy, useLiveEvent, useOnline, useState, useCancelVacancy, useEscalateVacancy, useSessionCalls, useVacancyHistory | onClick, disabled | () => setConfirm('cancel') / !online / () => setConfirm('escalate') / () => setCallOpen(true) |

## Requirements boundary

frontend/RFP_COMPLIANCE_MATRIX.md is a previous client review. Its historical claims are not runtime evidence. Rows 1-18 map to workforce, dispatch, reporting and self-service above. Rows 19-25 cover device support, training, continuity, SSO and exchange. Mobile overflow is observed, MSW provides simulation and F/lib/offline/snapshots.ts provides local fallback. Scheduled exports, production continuity and provider delivery remain unverified. Rows 26-39 require infrastructure, privacy, accessibility, governance, migration, support and acceptance evidence beyond this source audit. Optional 40-45 are excluded. Existing UI scope is included even where procurement classifies a feature as optional.
