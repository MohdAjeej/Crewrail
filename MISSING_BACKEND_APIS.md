# CrewRail | Missing operations and placeholders

Paths use F = frontend/src/, B = crew-rail backend/crew-rail/crew-rail/, J = B/src/main/java/com/example/crew_rail/. Client references are relative to F and Java references to J. IDs refer to F/lib/api/endpoints.ts. Audit date 2026-12-31. Static findings unless a test is named.

136 missing method/path combinations in the proposed client contract. These are suggestions for agreement with the backend team. Existing local alternatives include F/lib/export.ts and F/lib/auth/permissions.ts. A dedicated server route may be unnecessary for those use cases. The final section separates 30 concrete handlers that return synthetic results or perform no durable action.

| Module | Missing | Stub |
|---|---|---|
| Auth | 0 | 0 |
| Session | 5 | 0 |
| Employees | 6 | 0 |
| Master data | 16 | 0 |
| Crew boards | 5 | 0 |
| Seniority | 4 | 0 |
| Qualifications | 5 | 0 |
| Scheduling | 9 | 0 |
| Vacancies | 5 | 3 |
| Calling | 4 | 5 |
| Duty & rest | 1 | 3 |
| Rules | 6 | 4 |
| Leave | 3 | 2 |
| Vacation | 6 | 2 |
| Attendance | 9 | 1 |
| Bidding | 4 | 3 |
| Self-service | 13 | 4 |
| Approvals | 2 | 0 |
| Reports | 5 | 2 |
| Audit | 0 | 0 |
| Administration | 13 | 0 |
| Privacy | 5 | 0 |
| Offline | 1 | 0 |
| Integrations | 9 | 1 |

| Module | Action | Proposed endpoint | Payload | Response | UI permission | Dependency | Priority |
|---|---|---|---|---|---|---|---|
| Session | search.global Global search across employees, trains, vacancies, boards | GET /v1/search | ?q=string&limit=number | { results: { type, id, label, sublabel, href }[] } | authenticated | features/common/api.ts | P3 |
| Session | notifications.list Notification centre feed for current user | GET /v1/notifications | Path or none | AppNotification[] | authenticated | app/shell/NotificationCenter.tsx, features/common/api.ts, features/control-room/pages/ControlRoomPage.tsx, features/dashboards/components/Widgets.tsx | P2 |
| Session | notifications.markRead Mark notifications as read | POST /v1/notifications/read | { ids: string[] / "ALL" } | - | authenticated | features/common/api.ts | P2 |
| Session | activity.list Recent operational activity | GET /v1/activity | ?terminalId&limit | ActivityItem[] | dashboard:view | features/common/api.ts, features/dashboards/components/Widgets.tsx | P3 |
| Session | events.stream Server-Sent Events stream (vacancy.*, call.*, board.*, compliance.*) | GET /v1/events | Path or none | text/event-stream; event: <topic>, data: JSON | authenticated | lib/realtime/index.ts (alternate) | P3 |
| Employees | employees.update Update employee profile fields (effective-dated) | PUT /api/employees/:id | Partial<EmployeeInput> & { effectiveFrom: date, reason: string } | Employee | employees:write | features/employees/api.ts, features/employees/components/EmployeeForm.tsx | P1 |
| Employees | employees.history Effective-dated change history | GET /api/employees/:id/history | Path or none | EmployeeHistoryEntry[] | employees:read | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | P1 |
| Employees | employees.assignments Assignments for an employee | GET /v1/employees/:id/assignments | Path or none | Assignment[] | employees:read | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | P1 |
| Employees | employees.attendance Attendance records for an employee | GET /v1/employees/:id/attendance | Path or none | AttendanceRecord[] | attendance:read | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | P1 |
| Employees | employees.leave Leave requests for an employee | GET /v1/employees/:id/leave-requests | Path or none | LeaveRequest[] | leave:read | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | P1 |
| Employees | employees.boards Boards the employee belongs to | GET /v1/employees/:id/boards | Path or none | { boardId, boardName, position, type }[] | boards:read | features/employees/api.ts, features/employees/pages/EmployeeProfilePage.tsx | P1 |
| Master data | terminals.update Update terminal / status | PUT /v1/terminals/:id | Partial<Terminal> | Terminal | masterdata:write | features/master-data/api.ts | P1 |
| Master data | yards.list List yards | GET /v1/yards | Path or none | Yard[] | masterdata:read | features/master-data/api.ts, features/master-data/config.tsx | P1 |
| Master data | yards.create Create yard | POST /v1/yards | Omit<Yard,"id"> | Yard | masterdata:write | features/master-data/api.ts | P1 |
| Master data | yards.update Update yard | PUT /v1/yards/:id | Partial<Yard> | Yard | masterdata:write | features/master-data/api.ts | P1 |
| Master data | trains.list List trains | GET /v1/trains | Path or none | Train[] | masterdata:read | features/master-data/api.ts, features/master-data/config.tsx | P1 |
| Master data | trains.create Create train | POST /v1/trains | Omit<Train,"id"> | Train | masterdata:write | features/master-data/api.ts | P1 |
| Master data | trains.update Update train incl. delay / cancellation | PUT /v1/trains/:id | Partial<Train> | Train | masterdata:write | features/master-data/api.ts | P1 |
| Master data | jobs.list List jobs | GET /v1/jobs | Path or none | Job[] | masterdata:read | features/master-data/api.ts, features/master-data/config.tsx | P1 |
| Master data | jobs.create Create job | POST /v1/jobs | Omit<Job,"id"> | Job | masterdata:write | features/master-data/api.ts | P1 |
| Master data | jobs.update Update job | PUT /v1/jobs/:id | Partial<Job> | Job | masterdata:write | features/master-data/api.ts | P1 |
| Master data | positions.list List positions | GET /v1/positions | Path or none | Position[] | masterdata:read | features/master-data/api.ts, features/master-data/config.tsx, features/vacancies/components/VacancyForm.tsx | P1 |
| Master data | positions.create Create position | POST /v1/positions | Omit<Position,"id"> | Position | masterdata:write | features/master-data/api.ts | P1 |
| Master data | positions.update Update position | PUT /v1/positions/:id | Partial<Position> | Position | masterdata:write | features/master-data/api.ts | P1 |
| Master data | assignmentTypes.list List assignment types | GET /v1/assignment-types | Path or none | AssignmentType[] | masterdata:read | features/master-data/api.ts, features/master-data/config.tsx | P1 |
| Master data | assignmentTypes.create Create assignment type | POST /v1/assignment-types | Omit<AssignmentType,"id"> | AssignmentType | masterdata:write | features/master-data/api.ts | P1 |
| Master data | assignmentTypes.update Update assignment type | PUT /v1/assignment-types/:id | Partial<AssignmentType> | AssignmentType | masterdata:write | features/master-data/api.ts | P1 |
| Crew boards | boards.list List boards (filter by terminal/type) | GET /v1/boards | ?terminalId&type | Board[] (members optional) | boards:read | features/boards/api.ts, features/boards/pages/BoardsPage.tsx, features/control-room/pages/ControlRoomPage.tsx, features/offline/pages/OfflinePage.tsx | P1 |
| Crew boards | boards.update Update board configuration | PUT /v1/boards/:id | Partial<Board> | Board | boards:write | features/boards/api.ts, features/boards/components/BoardForm.tsx | P1 |
| Crew boards | boards.removeMember Remove employee from board | DELETE /v1/boards/:id/members/:employeeId | ?reason | Board | boards:write | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx | P1 |
| Crew boards | boards.history Board ordering history | GET /v1/boards/:id/history | Path or none | BoardHistoryEntry[] | boards:read | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx | P1 |
| Crew boards | boards.snapshot Historical board state at a timestamp | GET /v1/boards/:id/snapshot | ?at=ISO | Board | boards:read | features/boards/api.ts, features/boards/pages/BoardDetailPage.tsx | P1 |
| Seniority | seniority.roster Seniority roster | GET /v1/seniority/roster | ?district&terminalId&craft&asOf | SeniorityEntry[] | seniority:read | features/seniority/api.ts, features/seniority/pages/SeniorityPage.tsx | P1 |
| Seniority | seniority.districts Seniority districts | GET /v1/seniority/districts | Path or none | { code, name, terminals: string[] }[] | seniority:read | features/seniority/api.ts | P1 |
| Seniority | seniority.tieBreakers Tie-breaker configuration | GET /v1/seniority/tie-breakers | Path or none | TieBreakerRule[] | seniority:read | features/seniority/api.ts, features/seniority/pages/SeniorityPage.tsx | P1 |
| Seniority | seniority.updateTieBreakers Update tie-breaker configuration | PUT /v1/seniority/tie-breakers | TieBreakerRule[] | - | seniority:write | features/seniority/api.ts | P1 |
| Qualifications | qualifications.catalogue Qualification catalogue | GET /v1/qualifications | Path or none | QualificationDef[] | qualifications:read | features/qualifications/api.ts | P1 |
| Qualifications | qualifications.createDef Add catalogue entry | POST /v1/qualifications | QualificationDef | QualificationDef | qualifications:write | features/qualifications/api.ts | P1 |
| Qualifications | qualifications.records Employee qualification records with expiry | GET /v1/qualification-records | ?employeeId&expiringWithinDays&kind | EmployeeQualification[] (sensitive records redacted unless qualifications:sensitive) | qualifications:read | features/qualifications/api.ts, features/employees/pages/EmployeeProfilePage.tsx, features/qualifications/pages/QualificationsPage.tsx | P1 |
| Qualifications | qualifications.uploadEvidence Upload evidence document | POST /v1/qualification-records/:id/evidence | multipart/form-data file | EmployeeQualification | qualifications:write | features/qualifications/api.ts, features/qualifications/pages/QualificationsPage.tsx | P1 |
| Qualifications | qualifications.verify Verify / reject record | POST /v1/qualification-records/:id/verify | { verification: VERIFIED/REJECTED, note } | EmployeeQualification | qualifications:verify | features/qualifications/api.ts, features/qualifications/pages/QualificationsPage.tsx | P1 |
| Scheduling | schedule.list Assignments in a date range | GET /v1/assignments | ?from&to&terminalId&employeeId&trainId | Assignment[] | schedule:read | features/scheduling/api.ts, features/dashboards/components/Widgets.tsx, features/dashboards/pages/RoleDashboards.tsx, features/scheduling/pages/SchedulingPage.tsx | P1 |
| Scheduling | schedule.create Create assignment (regular/temporary/relief/deadhead) | POST /v1/assignments | Omit<Assignment,"id"/"warnings"> | Assignment | schedule:write | features/scheduling/api.ts, features/scheduling/components/AssignmentDrawer.tsx, features/scheduling/pages/SchedulingPage.tsx | P1 |
| Scheduling | schedule.update Modify / move assignment | PUT /v1/assignments/:id | Partial<Assignment> | Assignment | schedule:write | features/scheduling/api.ts, features/scheduling/components/AssignmentDrawer.tsx | P1 |
| Scheduling | schedule.cancel Cancel assignment | POST /v1/assignments/:id/cancel | { reason } | - | schedule:write | features/scheduling/api.ts | P1 |
| Scheduling | schedule.validate Backend validation (conflicts, qualifications, duty/rest) before commit | POST /v1/assignments/validate | Partial<Assignment> | ScheduleValidation | schedule:read | features/scheduling/api.ts, features/scheduling/components/AssignmentDrawer.tsx | P1 |
| Scheduling | schedule.replacement Request replacement → creates vacancy | POST /v1/assignments/:id/replacement-request | { reason } | Vacancy | schedule:write | features/scheduling/api.ts | P1 |
| Scheduling | schedule.templates Schedule templates | GET /v1/schedule-templates | Path or none | ScheduleTemplate[] | schedule:read | features/scheduling/api.ts | P1 |
| Scheduling | schedule.createTemplate Create template | POST /v1/schedule-templates | Omit<ScheduleTemplate,"id"> | ScheduleTemplate | schedule:write | features/scheduling/api.ts | P1 |
| Scheduling | schedule.applyTemplate Generate assignments from template | POST /v1/schedule-templates/:id/apply | { from, to } | { created: number, conflicts: string[] } | schedule:write | features/scheduling/api.ts | P1 |
| Vacancies | vacancies.all All vacancies incl. filled/cancelled | GET /v1/vacancies/search | ?status&from&to&terminalId | Vacancy[] | vacancies:read | features/vacancies/api.ts, features/vacancies/pages/VacanciesPage.tsx | P1 |
| Vacancies | vacancies.get Vacancy detail | GET /v1/vacancies/:id | Path or none | Vacancy | vacancies:read | features/vacancies/api.ts | P1 |
| Vacancies | vacancies.history Vacancy event history | GET /v1/vacancies/:id/history | Path or none | AuditEvent[] | vacancies:read | features/vacancies/api.ts, features/vacancies/pages/VacancyDetailPage.tsx | P1 |
| Vacancies | vacancies.cancel Cancel vacancy | POST /v1/vacancies/:id/cancel | { reason } | - | vacancies:write | features/vacancies/api.ts | P1 |
| Vacancies | vacancies.escalate Escalate vacancy | POST /v1/vacancies/:id/escalate | { note } | - | vacancies:write | features/vacancies/api.ts | P1 |
| Calling | calls.list Active and recent calls | GET /v1/calls | ?status&from&to | Call[] | calls:read | features/calling/api.ts, features/calling/pages/CallingPage.tsx, features/dashboards/pages/RoleDashboards.tsx | P0 |
| Calling | calls.cancel Cancel an in-progress call | POST /v1/calls/:id/cancel | { reason } | - | calls:initiate | features/calling/api.ts | P0 |
| Calling | calls.overrides Override requests | GET /v1/calls/overrides | ?status | OverrideRequest[] | calls:read | features/calling/api.ts, features/control-room/pages/ControlRoomPage.tsx | P0 |
| Calling | calls.advance Supervised mode: approve contacting next candidate | POST /v1/calls/:id/advance | Path or none | Call | calls:initiate | features/calling/api.ts, features/calling/components/StartCallDialog.tsx | P0 |
| Duty & rest | dutyRest.overview Compliance overview for many employees | GET /v1/duty-rest | ?terminalId&state | DutyRestStatus[] | dutyrest:read | features/duty-rest/api.ts, features/duty-rest/pages/DutyRestPage.tsx | P0 |
| Rules | rules.all All rules incl. drafts and history | GET /v1/rules/catalog | ?category&status | Rule[] | rules:read | features/rules/api.ts, features/rules/pages/RulesPage.tsx | P1 |
| Rules | rules.get Rule detail | GET /v1/rules/:id | Path or none | Rule | rules:read | features/rules/api.ts, features/rules/pages/RuleDetailPage.tsx | P1 |
| Rules | rules.update Edit draft (creates new version) | PUT /v1/rules/:id | Partial<Rule> | Rule | rules:write | features/rules/api.ts, features/rules/pages/RuleDetailPage.tsx, features/rules/pages/RuleEditorPage.tsx | P1 |
| Rules | rules.versions Version history | GET /v1/rules/:id/versions | Path or none | Rule[] | rules:read | features/rules/api.ts | P1 |
| Rules | rules.schedule Schedule activation | POST /v1/rules/:id/schedule | { activateAt } | Rule | rules:approve | features/rules/api.ts | P1 |
| Rules | rules.schema Backend-supported rule types, fields, operators, units | GET /v1/rules/schema | Path or none | { types: { type, category, fields: { key, label, unit }[] }[] } | rules:read | features/rules/api.ts, features/rules/pages/RuleEditorPage.tsx | P1 |
| Leave | leave.history Decided leave requests | GET /v1/leave-requests/history | ?from&to&status | LeaveRequest[] | leave:read | features/leave/api.ts | P1 |
| Leave | leave.calendar Approved absences for calendar | GET /v1/leave-calendar | ?from&to&terminalId | LeaveRequest[] | leave:read | features/leave/api.ts | P1 |
| Leave | leave.availability Availability summary by day | GET /v1/availability | ?from&to&terminalId | { date, available, onLeave, bookedOff, limit }[] | leave:read | features/leave/api.ts, features/leave/pages/LeavePage.tsx | P1 |
| Vacation | vacation.runs List vacation runs | GET /v1/vacation-runs | Path or none | VacationRun[] | vacation:admin | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | P2 |
| Vacation | vacation.reverse Reverse unpublished run | POST /v1/vacation-runs/:id/reverse | { reason } | - | vacation:publish | features/leave/api.ts | P2 |
| Vacation | vacation.allocate Manual allocation override (pre-publication) | PUT /v1/vacation-runs/:id/allocations/:employeeId | { weeks: {start,end}[], reason } | VacationRun | vacation:admin | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | P2 |
| Vacation | vacation.settings Entitlements, periods, concurrency limits | GET /v1/vacation/settings | Path or none | { entitlements: {yearsService, weeks}[], periods: {name,start,end,maxConcurrent}[], autoAllocate: boolean } | vacation:admin | features/leave/api.ts | P2 |
| Vacation | vacation.updateSettings Update vacation settings | PUT /v1/vacation/settings | Path or none | - | vacation:admin | features/leave/api.ts, features/leave/pages/VacationAdminPage.tsx | P2 |
| Vacation | vacation.preferences All employee preferences | GET /v1/vacation/preferences | ?year&craft&terminalId | - | vacation:admin | features/leave/api.ts | P2 |
| Attendance | attendance.list Daily attendance records | GET /v1/attendance | ?date&terminalId&status | AttendanceRecord[] | attendance:read | features/attendance/api.ts, features/attendance/pages/AttendancePage.tsx | P1 |
| Attendance | attendance.manual Manual time entry (requires approval) | POST /v1/attendance/manual | { employeeId, date, orderedAt, onDutyAt, offDutyAt, reason } | - | attendance:write | features/attendance/api.ts | P1 |
| Attendance | attendance.corrections Time correction requests | GET /v1/time-corrections | Path or none | TimeCorrection[] | attendance:read | features/attendance/api.ts | P1 |
| Attendance | attendance.requestCorrection Submit time correction | POST /v1/time-corrections | Path or none | - | attendance:write | features/attendance/api.ts | P1 |
| Attendance | attendance.decide Approve / deny time, mileage, overtime or correction | POST /v1/time-approvals/:id/decision | { approved, note, kind } | - | attendance:approve | features/attendance/api.ts | P1 |
| Attendance | mileage.list Mileage records | GET /v1/mileage | Path or none | MileageRecord[] | attendance:read | features/attendance/api.ts | P1 |
| Attendance | overtime.list Overtime records | GET /v1/overtime | Path or none | OvertimeRecord[] | attendance:read | features/attendance/api.ts | P1 |
| Attendance | equalization.summary Overtime / mileage equalization summary | GET /v1/equalization | Path or none | EqualizationRow[] | attendance:read | features/attendance/api.ts, features/attendance/pages/AttendancePage.tsx | P1 |
| Attendance | payroll.batches Payroll export batch status | GET /v1/integration/payroll-export/batches | Path or none | PayrollExportBatch[] | payroll:export | features/attendance/api.ts | P1 |
| Bidding | bidding.cycles List bid cycles | GET /v1/bid-cycles | Path or none | BidCycle[] | bidding:read | features/bidding/api.ts, features/bidding/pages/BiddingPage.tsx | P1 |
| Bidding | bidding.get Bid cycle detail | GET /v1/bid-cycles/:id | Path or none | BidCycle | bidding:read | features/bidding/api.ts, features/bidding/pages/BidCyclePage.tsx | P1 |
| Bidding | bidding.bids Submitted bids | GET /v1/bid-cycles/:id/bids | Path or none | { employeeId, employeeName, seniorityRank, rankedJobIds[], submittedAt, revisions }[] | bidding:admin | features/bidding/api.ts | P1 |
| Bidding | bidding.awards Published awards | GET /v1/bid-cycles/:id/awards | Path or none | BidAward[] | bidding:read | features/bidding/api.ts | P1 |
| Self-service | me.leaveRequests My leave requests | GET /v1/me/leave-requests | Path or none | LeaveRequest[] | self:read | features/self-service/api.ts, features/self-service/pages/MyLeave.tsx | P1 |
| Self-service | me.cancelLeave Cancel pending request | POST /v1/me/leave-requests/:id/cancel | Path or none | - | self:write | features/self-service/api.ts | P1 |
| Self-service | me.balances My leave balances | GET /v1/me/leave-balances | Path or none | LeaveBalance[] | self:read | features/self-service/api.ts | P1 |
| Self-service | me.notices Notices | GET /v1/me/notices | Path or none | Notice[] | self:read | features/self-service/api.ts, features/self-service/pages/MyNotices.tsx | P1 |
| Self-service | me.profile My profile | GET /v1/me/profile | Path or none | Employee | self:read | features/self-service/api.ts, features/self-service/pages/MyProfile.tsx | P1 |
| Self-service | me.updateContact Update contact preferences | PUT /v1/me/contact-preferences | ContactPreferences & { phone?, email? } | - | self:write | features/self-service/api.ts | P1 |
| Self-service | me.dutyRest My duty/rest status | GET /v1/me/duty-rest | Path or none | DutyRestStatus | self:read | features/self-service/api.ts, features/self-service/pages/MyDutyRest.tsx | P1 |
| Self-service | me.board My board positions | GET /v1/me/board-position | Path or none | { boardId, boardName, position, total, ahead: number, estimatedCallAt }[] | self:read | features/self-service/api.ts, features/self-service/pages/MyBoard.tsx | P1 |
| Self-service | me.calls My pending / recent call-outs | GET /v1/me/calls | Path or none | { attemptId, callId, vacancyLabel, startAt, expiresAt, status, outcome }[] | self:read | features/self-service/api.ts, features/self-service/pages/MyCalls.tsx | P1 |
| Self-service | me.respondCall Accept / refuse call-out | POST /v1/me/calls/:attemptId/response | { outcome: ACCEPTED/REFUSED/UNAVAILABLE, note } | - | self:write | features/self-service/api.ts | P0 |
| Self-service | me.bids Open cycles and my submitted bids | GET /v1/me/bids | Path or none | { cycle: BidCycle, jobs: Job[], rankedJobIds: string[], award?: BidAward }[] | self:read | features/self-service/api.ts, features/self-service/pages/MyBids.tsx | P1 |
| Self-service | me.vacationPrefs My vacation preferences | GET /v1/me/vacation-preferences | Path or none | { year, choices: { start, end }[] } | self:read | features/self-service/api.ts, features/self-service/pages/MyVacation.tsx | P1 |
| Self-service | me.updateVacationPrefs Update vacation preferences | PUT /v1/me/vacation-preferences | Path or none | - | self:write | features/self-service/api.ts | P1 |
| Approvals | approvals.list Unified approval queue | GET /v1/approvals | ?kind&status | ApprovalItem[] | approvals:read | features/approvals/api.ts, features/approvals/pages/ApprovalsPage.tsx, features/approvals/pages/SupervisorDashboard.tsx, features/dashboards/components/Widgets.tsx | P1 |
| Approvals | approvals.decide Approve / reject / escalate (multi-level) | POST /v1/approvals/:id/decision | { decision: APPROVE/REJECT/ESCALATE, reasonCode, explanation } | ApprovalItem | approvals:decide | features/approvals/api.ts | P1 |
| Reports | reports.analytics Management analytics series | GET /v1/reports/analytics | ?from&to&terminalId | - | reports:read | features/reports/api.ts, features/reports/pages/ManagerDashboard.tsx | P2 |
| Reports | reports.run Run report definition (builder & standard reports) | POST /v1/reports/query | { dataset, columns, filters, groupBy, aggregation, measure } | { columns: string[], rows: object[] } | reports:read | features/reports/api.ts, features/reports/pages/ReportBuilderPage.tsx, features/reports/pages/ReportsPage.tsx, features/reports/pages/ReportViewPage.tsx | P2 |
| Reports | reports.saved Saved reports | GET /v1/reports/saved | Path or none | SavedReport[] | reports:read | features/reports/api.ts | P3 |
| Reports | reports.save Save / schedule report | POST /v1/reports/saved | SavedReport | - | reports:write | features/reports/api.ts, features/reports/pages/ReportBuilderPage.tsx | P3 |
| Reports | reports.export Server-side export (XLSX / PDF / CSV) | POST /v1/reports/export | { definition, format } | binary file | reports:export | lib/export.ts (local) | P2 |
| Administration | admin.users Users | GET /v1/admin/users | Path or none | AppUser[] | admin:users | features/admin/api.ts, features/admin/pages/UsersRolesPage.tsx | P2 |
| Administration | admin.updateUser Update roles / terminals / status | PUT /v1/admin/users/:id | Partial<AppUser> | - | admin:users | features/admin/api.ts | P2 |
| Administration | admin.inviteUser Provision user (Entra ID object id) | POST /v1/admin/users | { email, roles, terminals } | - | admin:users | features/admin/api.ts | P2 |
| Administration | admin.roles Roles and permissions | GET /v1/admin/roles | Path or none | RoleDef[] | admin:roles | features/admin/api.ts, features/admin/pages/UsersRolesPage.tsx | P2 |
| Administration | admin.updateRole Update role permissions | PUT /v1/admin/roles/:key | { permissions: string[] } | - | admin:roles | features/admin/api.ts, features/admin/pages/UsersRolesPage.tsx | P2 |
| Administration | admin.permissions Permission catalogue | GET /v1/admin/permissions | Path or none | { key, label, group }[] | admin:roles | lib/auth/permissions.ts (local) | P2 |
| Administration | admin.settings Organisation settings | GET /v1/admin/settings | Path or none | OrgSettings | admin:settings | features/admin/api.ts, features/admin/pages/OrganizationPage.tsx | P2 |
| Administration | admin.updateSettings Update organisation settings | PUT /v1/admin/settings | Path or none | - | admin:settings | features/admin/api.ts | P2 |
| Administration | admin.templates Notification templates | GET /v1/admin/notification-templates | Path or none | NotificationTemplate[] | admin:notifications | features/admin/api.ts, features/admin/pages/NotificationsAdminPage.tsx | P2 |
| Administration | admin.updateTemplate Update template | PUT /v1/admin/notification-templates/:id | Path or none | - | admin:notifications | features/admin/api.ts | P2 |
| Administration | admin.previewTemplate Server-rendered template preview | POST /v1/admin/notification-templates/:id/preview | { sample: Record<string,string> } | { subject, body } | admin:notifications | features/admin/api.ts, features/admin/pages/NotificationsAdminPage.tsx | P3 |
| Administration | admin.notificationLog Notification delivery history | GET /v1/admin/notifications | ?status&channel | NotificationLog[] | admin:notifications | features/admin/api.ts, features/admin/pages/NotificationsAdminPage.tsx | P2 |
| Administration | admin.retryNotification Retry failed notification | POST /v1/admin/notifications/:id/retry | Path or none | - | admin:notifications | features/admin/api.ts | P2 |
| Privacy | privacy.retention Retention policies | GET /v1/privacy/retention-policies | Path or none | RetentionPolicy[] | privacy:admin | features/admin/api.ts, features/admin/pages/PrivacyPage.tsx | P2 |
| Privacy | privacy.holds Legal holds | GET /v1/privacy/legal-holds | Path or none | LegalHold[] | privacy:admin | features/admin/api.ts | P2 |
| Privacy | privacy.createHold Place legal hold | POST /v1/privacy/legal-holds | Path or none | - | privacy:admin | features/admin/api.ts | P2 |
| Privacy | privacy.requests Access / correction / export requests | GET /v1/privacy/requests | Path or none | PrivacyRequest[] | privacy:admin | features/admin/api.ts, features/admin/pages/PrivacyPage.tsx | P2 |
| Privacy | privacy.updateRequest Update request status | POST /v1/privacy/requests/:id/status | { status, note } | - | privacy:admin | features/admin/api.ts | P2 |
| Offline | offline.outageReport Submit outage log captured while offline (reviewed by supervisor) | POST /v1/outage-reports | { startedAt, endedAt?, terminal, summary, manualCalls: {employee, vacancy, outcome, at}[] } | - | offline:access | features/offline/pages/OfflinePage.tsx | P2 |
| Integrations | integrations.list Integration status cards | GET /v1/integrations | Path or none | Integration[] (credentials never returned) | integrations:read | features/integrations/api.ts, features/dashboards/components/Widgets.tsx, features/integrations/pages/IntegrationDetailPage.tsx, features/integrations/pages/IntegrationsPage.tsx | P2 |
| Integrations | integrations.updateConfig Update non-secret configuration | PUT /v1/integrations/:key/config | Record<string, string/number/boolean> | - | integrations:admin | features/integrations/api.ts | P2 |
| Integrations | integrations.mappings Field mappings | GET /v1/integrations/:key/mappings | Path or none | FieldMapping[] | integrations:read | features/integrations/api.ts, features/integrations/pages/IntegrationDetailPage.tsx | P2 |
| Integrations | integrations.updateMappings Save field mappings | PUT /v1/integrations/:key/mappings | Path or none | - | integrations:admin | features/integrations/api.ts | P2 |
| Integrations | integrations.test Request connection test (executed server-side) | POST /v1/integrations/:key/test | Path or none | { ok: boolean, latencyMs, message } | integrations:admin | features/integrations/api.ts, features/integrations/pages/IntegrationDetailPage.tsx | P2 |
| Integrations | integrations.runs Synchronization history | GET /v1/integrations/:key/runs | Path or none | SyncRun[] | integrations:read | features/integrations/api.ts | P2 |
| Integrations | integrations.failed Failed message queue | GET /v1/integrations/failed-messages | Path or none | FailedMessage[] | integrations:read | features/integrations/api.ts | P2 |
| Integrations | integrations.retry Retry failed message | POST /v1/integrations/failed-messages/:id/retry | Path or none | - | integrations:admin | features/integrations/api.ts | P2 |
| Integrations | integrations.reconciliation Reconciliation report | GET /v1/integrations/:key/reconciliation | Path or none | { source: number, crewrail: number, matched: number, missingInCrewRail: string[], missingInSource: string[], mismatched: {id, field, source, crewrail}[] } | integrations:read | features/integrations/api.ts | P2 |

## Existing placeholders

| Action | Existing endpoint | Service | Evidence |
|---|---|---|---|
| vacancies.listOpen | GET /v1/vacancies | serviceimpl/VacancyServiceImpl.java | return new VacancyView( / return List.of(); / return List.of(); |
| vacancies.create | POST /v1/vacancies | serviceimpl/VacancyServiceImpl.java | return new VacancyView( / return List.of(); / return List.of(); |
| vacancies.eligibleCrew | GET /v1/vacancies/:id/eligible-crew | serviceimpl/VacancyServiceImpl.java | return new VacancyView( / return List.of(); / return List.of(); |
| calls.start | POST /v1/calls | serviceimpl/CallingServiceImpl.java | return new CallView( / return new CallView(id, null, CallMode.AUTO, "IN_PROGRESS", null, Instant.now()); / return new CallView(id, null, CallMode.AUTO, request.outcome().name(), null, Instant.now()); / return new CallView( / return new CallView(overrideId, null, CallMode.MANUAL, "ASSIGNED", null, Instant.now()); |
| calls.get | GET /v1/calls/:id | serviceimpl/CallingServiceImpl.java | return new CallView( / return new CallView(id, null, CallMode.AUTO, "IN_PROGRESS", null, Instant.now()); / return new CallView(id, null, CallMode.AUTO, request.outcome().name(), null, Instant.now()); / return new CallView( / return new CallView(overrideId, null, CallMode.MANUAL, "ASSIGNED", null, Instant.now()); |
| calls.recordOutcome | POST /v1/calls/:id/attempts/:attemptId/outcome | serviceimpl/CallingServiceImpl.java | return new CallView( / return new CallView(id, null, CallMode.AUTO, "IN_PROGRESS", null, Instant.now()); / return new CallView(id, null, CallMode.AUTO, request.outcome().name(), null, Instant.now()); / return new CallView( / return new CallView(overrideId, null, CallMode.MANUAL, "ASSIGNED", null, Instant.now()); |
| calls.requestOverride | POST /v1/calls/:id/override | serviceimpl/CallingServiceImpl.java | return new CallView( / return new CallView(id, null, CallMode.AUTO, "IN_PROGRESS", null, Instant.now()); / return new CallView(id, null, CallMode.AUTO, request.outcome().name(), null, Instant.now()); / return new CallView( / return new CallView(overrideId, null, CallMode.MANUAL, "ASSIGNED", null, Instant.now()); |
| calls.approveOverride | POST /v1/calls/overrides/:id/approve | serviceimpl/CallingServiceImpl.java | return new CallView( / return new CallView(id, null, CallMode.AUTO, "IN_PROGRESS", null, Instant.now()); / return new CallView(id, null, CallMode.AUTO, request.outcome().name(), null, Instant.now()); / return new CallView( / return new CallView(overrideId, null, CallMode.MANUAL, "ASSIGNED", null, Instant.now()); |
| dutyRest.recordTime | POST /v1/time-records | serviceimpl/DutyRestServiceImpl.java | // TODO: persist duty/rest time record / return new DutyRestView(employeeId, true, 0L, 0L, asOf, "AVAILABLE"); / return new DutyRestView(employeeId, true, duration.toMinutes(), 0L, start.plus(duration), "PROJECTED"); |
| dutyRest.status | GET /v1/employees/:id/duty-rest | serviceimpl/DutyRestServiceImpl.java | // TODO: persist duty/rest time record / return new DutyRestView(employeeId, true, 0L, 0L, asOf, "AVAILABLE"); / return new DutyRestView(employeeId, true, duration.toMinutes(), 0L, start.plus(duration), "PROJECTED"); |
| dutyRest.projection | GET /v1/employees/:id/duty-rest/projection | serviceimpl/DutyRestServiceImpl.java | // TODO: persist duty/rest time record / return new DutyRestView(employeeId, true, 0L, 0L, asOf, "AVAILABLE"); / return new DutyRestView(employeeId, true, duration.toMinutes(), 0L, start.plus(duration), "PROJECTED"); |
| rules.active | GET /v1/rules | serviceimpl/RuleServiceImpl.java | return new RuleView( / return new SimulationView(id, from, to, 0, List.of()); / return new RuleView( / return List.of(); |
| rules.draft | POST /v1/rules | serviceimpl/RuleServiceImpl.java | return new RuleView( / return new SimulationView(id, from, to, 0, List.of()); / return new RuleView( / return List.of(); |
| rules.simulate | POST /v1/rules/:id/simulate | serviceimpl/RuleServiceImpl.java | return new RuleView( / return new SimulationView(id, from, to, 0, List.of()); / return new RuleView( / return List.of(); |
| rules.approve | POST /v1/rules/:id/approve | serviceimpl/RuleServiceImpl.java | return new RuleView( / return new SimulationView(id, from, to, 0, List.of()); / return new RuleView( / return List.of(); |
| leave.pending | GET /v1/leave-requests | serviceimpl/LeaveServiceImpl.java | return List.of(); / return new LeaveView(id, actorId, "LEAVE", Instant.now(), Instant.now(), status, decision.note()); |
| leave.decide | POST /v1/leave-requests/:id/decision | serviceimpl/LeaveServiceImpl.java | return List.of(); / return new LeaveView(id, actorId, "LEAVE", Instant.now(), Instant.now(), status, decision.note()); |
| vacation.previewRun | POST /v1/vacation-runs | serviceimpl/VacationServiceImpl.java | return new VacationRunView( / return new VacationRunView(id, "UNKNOWN", null, 0, "PUBLISHED"); |
| vacation.publishRun | POST /v1/vacation-runs/:id/publish | serviceimpl/VacationServiceImpl.java | return new VacationRunView( / return new VacationRunView(id, "UNKNOWN", null, 0, "PUBLISHED"); |
| payroll.export | GET /v1/integration/payroll-export | serviceimpl/IntegrationServiceImpl.java | return new ImportView(idempotencyKey, rows.size(), rows.size()); / return List.of(); |
| bidding.open | POST /v1/bid-cycles | serviceimpl/BidServiceImpl.java | return new BidCycleView( / return new AwardView(id, Map.of(), false, null); / return new AwardView(id, Map.of(), true, actorId); |
| bidding.preview | POST /v1/bid-cycles/:id/award-preview | serviceimpl/BidServiceImpl.java | return new BidCycleView( / return new AwardView(id, Map.of(), false, null); / return new AwardView(id, Map.of(), true, actorId); |
| bidding.publish | POST /v1/bid-cycles/:id/publish | serviceimpl/BidServiceImpl.java | return new BidCycleView( / return new AwardView(id, Map.of(), false, null); / return new AwardView(id, Map.of(), true, actorId); |
| me.schedule | GET /v1/me/schedule | serviceimpl/SelfServiceImpl.java | return new ScheduleView(actorId, List.of()); / return new LeaveView( / // TODO: persist employee bid / // TODO: persist notice acknowledgement |
| me.requestLeave | POST /v1/me/leave-requests | serviceimpl/SelfServiceImpl.java | return new ScheduleView(actorId, List.of()); / return new LeaveView( / // TODO: persist employee bid / // TODO: persist notice acknowledgement |
| me.submitBid | PUT /v1/me/bids/:cycleId | serviceimpl/SelfServiceImpl.java | return new ScheduleView(actorId, List.of()); / return new LeaveView( / // TODO: persist employee bid / // TODO: persist notice acknowledgement |
| me.ackNotice | POST /v1/me/notices/:id/acknowledge | serviceimpl/SelfServiceImpl.java | return new ScheduleView(actorId, List.of()); / return new LeaveView( / // TODO: persist employee bid / // TODO: persist notice acknowledgement |
| reports.dashboard | GET /v1/reports/dashboard | serviceimpl/ReportServiceImpl.java | return new DashboardView(terminalId, 0L, 0L, 0L); / return "id,vacancyId,mode,status,startedAt\n"; |
| reports.callLogCsv | GET /v1/reports/call-log.csv | serviceimpl/ReportServiceImpl.java | return new DashboardView(terminalId, 0L, 0L, 0L); / return "id,vacancyId,mode,status,startedAt\n"; |
| integration.bulkEmployees | POST /v1/integration/employees/bulk | serviceimpl/IntegrationServiceImpl.java | return new ImportView(idempotencyKey, rows.size(), rows.size()); / return List.of(); |

