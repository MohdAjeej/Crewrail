# CrewRail frontend: implementation report

31 December 2026. Companion to `Frontend_Functionality_Audit_Updated.pdf`.

## Correction to the previous version

The previous version reported 37 of 129 requirements complete (28.7 %). That was too high. Its live checks used simulated server answers with more fields than the records documented in the project's API documents. Against the documented records, 20 of 129 (15.5 %) are complete.

The first audit had the same weakness, so some items it counted as complete are also partial now. No working function was removed; the measure is stricter.

| Status | First audit | Previous version | Now |
|---|---|---|---|
| Complete | 23 | 37 | 20 |
| Partial | 83 | 68 | 85 |
| Not implemented | 17 | 17 | 17 |
| Cannot be verified from the frontend | 6 | 7 | 7 |
| **Complete, share of 129** | 17.8 % | 28.7 % | 15.5 % |

All checks ran against simulated servers, never the real backend. `BACKEND_COMPLETION_REPORT.md` also describes about 30 of the 44 matched endpoints as placeholders that do not store data, so "complete" here means the frontend part is complete.

## By module

| Module | Total | Complete | Partial | Not implemented | Unverified | Complete % |
|---|---|---|---|---|---|---|
| Workforce and qualification records | 9 | 2 | 7 | 0 | 0 | 22.2 |
| Crew boards and assignments | 15 | 2 | 12 | 0 | 1 | 13.3 |
| Scheduling and calling | 12 | 1 | 9 | 0 | 2 | 8.3 |
| Duty and rest compliance | 7 | 0 | 5 | 0 | 2 | 0.0 |
| Agreement rules | 8 | 0 | 8 | 0 | 0 | 0.0 |
| Time, attendance and leave | 12 | 2 | 10 | 0 | 0 | 16.7 |
| Operational updates | 6 | 0 | 5 | 1 | 0 | 0.0 |
| Employee self-service | 7 | 0 | 7 | 0 | 0 | 0.0 |
| Notifications | 6 | 1 | 5 | 0 | 0 | 16.7 |
| Reporting and audit | 8 | 3 | 5 | 0 | 0 | 37.5 |
| Continuity | 3 | 3 | 0 | 0 | 0 | 100.0 |
| Optional modules and expansion | 20 | 0 | 6 | 14 | 0 | 0.0 |
| Identity and access | 3 | 2 | 0 | 0 | 1 | 66.7 |
| Integration | 4 | 3 | 0 | 1 | 0 | 75.0 |
| Privacy | 6 | 0 | 5 | 1 | 0 | 0.0 |
| Accessibility and devices | 2 | 1 | 0 | 0 | 1 | 50.0 |
| Data ownership and export | 1 | 0 | 1 | 0 | 0 | 0.0 |

## Complete now, and not in the first audit (9)

| ID | Requirement | Evidence |
|---|---|---|
| WF-05 | qualifications | Codes listed, filtered, edited and saved live from the employee and qualification pages |
| TA-01 | time worked | Record one or import a checked CSV; hours per employee for a period; live |
| NT-03 | in-application | Notification centre built from live data with settings per user, read state and pop-ups |
| CO-01 | fallback procedures | Step-by-step procedures, printable, progress kept; outage log works offline |
| CO-02 | data exports | Workbook, CSV or printed lists of all permitted data sets, live |
| CO-03 | recovery capabilities | Duty times logged offline are checked and sent after reconnect; calls tracked; outage closed with a PDF |
| IN-01 | HR | Managed file interface: employee CSV with checks and exchange history, live |
| IN-02 | time | Managed file interface: time CSV with checks, retry and problem file, live |
| IN-03 | payroll | Managed file interface: payroll events previewed, CSV and Excel, live |

## Complete in the first audit and still complete (11)

| ID | Requirement | Evidence |
|---|---|---|
| WF-04 | seniority | Date and rank created, edited, saved (PUT /seniority), shown in list and profile |
| CB-12 | opening multiple positions for bid | Cycle with 3 jobs opened live |
| CB-15 | assigning positions through a | Batch award preview with names and seniority, then publish, live (continues on the next page) |
| SC-03 | identify eligible employees | Ranked list with eligibility, reason and seniority live |
| TA-03 | on-duty/off-duty time | Validated and sent live |
| RP-04 | call logs | CSV by date range live |
| RP-07 | ad hoc exports | Any table as shown, to CSV, Excel, PDF |
| RP-08 | audit history | Search, filter, detail and export live; read-only |
| ID-01 | Integration with Microsoft Entra ID (Azure AD) for single sign-on | Real MSAL flow, 14 of 14 tests with a simulated Microsoft |
| ID-02 | role-based access | Six roles: own home page, menus, page and action refusal |
| DV-01 | Responsive browser access and supported mobile options | 320 to 1920 px and phone tests pass; installable app |

## Partial because the server's answer lacks data (17)

These endpoints exist and the screens are built. They fill in when the listed fields are sent.

| ID | Requirement | State today | Data needed |
|---|---|---|---|
| SC-05 | offers | Call shown live, but the documented call record has no attempts, so who was offered the job is not known | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-06 | responses | Six outcomes can be recorded only against an attempt, and the call record sends none | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-07 | refusals | Same: needs the attempt list | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-08 | no-answers | Same: needs the attempt list | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-09 | call times | Call start shown; sent and response times of each attempt are not sent | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-10 | outcomes | Same: needs the attempt list | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-11 | support manual override with reason | Request with reason works; the server answers with the call and no override ID, which the approval needs | `POST /v1/calls/{id}/override`: the override request's own ID, which the approval call needs |
| DR-01 | monitor cumulative duty and rest over configurable periods | Minutes worked and rest remaining shown live for all employees; no periods, limits or compliance state are sent | `GET /v1/employees/{id}/duty-rest`: `windows` (period, minutes used, limit) and a compliance `state` |
| DR-02 | 24-hour, 7-day and 28-day windows | Windows are displayed when sent; the documented record has none | `GET /v1/employees/{id}/duty-rest`: `windows` (period, minutes used, limit) and a compliance `state` |
| DR-04 | warnings | Not-eligible employees raise a warning live; no warning state, time to limit or explanation is sent | `GET /v1/employees/{id}/duty-rest`: warning `state`, `timeToLimitMinutes`, `explanation` |
| DR-07 | configurable alerts before limits are exceeded | Thresholds work per user, but have no limits to compare with; only a not-eligible employee raises an alert | `GET /v1/employees/{id}/duty-rest`: `windows` with limits, `timeToLimitMinutes` |
| TA-11 | automatically allocate or grant vacation | Run and publish are sent live; the documented run has no allocations, so the result cannot be reviewed | `POST /v1/vacation-runs`: `allocations` (employee, seniority, weeks) and `conflicts` |
| ES-01 | schedules | Assignment names shown live; the documented schedule has no dates or times | `GET /v1/me/schedule`: items with start, end, kind, train, position, terminal and status instead of names only |
| ES-02 | assignments | Assignment names shown live; no train, position, terminal or time is sent | `GET /v1/me/schedule`: items with start, end, kind, train, position, terminal and status instead of names only |
| RP-01 | operational dashboards | Vacancies, active calls, leave to decide, workforce and terminals live; other figures and all trends are not sent | `GET /v1/reports/dashboard`: crew availability, duty, rest and compliance figures, and daily series |
| RP-02 | compliance reports | Report runs live, but no compliance state is sent, so nobody can be reported as compliant or not | `GET /v1/employees/{id}/duty-rest`: compliance `state` and limits |
| RP-05 | exception reports | Late vacancies and overrides live; hard stops and near limits cannot be judged without limits | `GET /v1/employees/{id}/duty-rest`: compliance `state` and limits |

## Partial because endpoints are missing (68)

Screens exist for these; the live build switches them off until the endpoint is available. The endpoints are marked *proposed* in `frontend/src/lib/api/endpoints.ts`. None has a backend route, and their contracts are not confirmed.

| ID | Requirement | State today | Missing endpoints |
|---|---|---|---|
| WF-01 | employee profiles | Create works live; editing is limited to seniority and qualification codes | `PUT /api/employees/:id` |
| WF-02 | home terminal | Field disabled in live build | `PUT /api/employees/:id` |
| WF-03 | craft/classification | Set on create; cannot be changed live | `PUT /api/employees/:id` |
| WF-06 | restrictions | Field disabled in live build | `PUT /api/employees/:id` |
| WF-07 | status | Field disabled in live build | `PUT /api/employees/:id` |
| WF-08 | contact preferences | Field disabled in live build | `PUT /api/employees/:id` |
| WF-09 | effective-dated history | Change log from the audit records live for users with audit permission; effective dates are not kept by the backend | `GET /api/employees/:id/history` |
| CB-01 | pools | Boards can be created live, but the Pool type, edits and list are unavailable | `GET /v1/boards`, `PUT /v1/boards/:id`, `DELETE /v1/boards/:id/members/:employeeId` |
| CB-02 | spare boards | Same: type, edits and list unavailable | `GET /v1/boards`, `PUT /v1/boards/:id`, `DELETE /v1/boards/:id/members/:employeeId` |
| CB-03 | jobs | Sample data only | `GET /v1/jobs`, `POST /v1/jobs`, `PUT /v1/jobs/:id` |
| CB-04 | trains | Sample data only | `GET /v1/trains`, `POST /v1/trains`, `PUT /v1/trains/:id` |
| CB-05 | yards | Sample data only | `GET /v1/yards`, `POST /v1/yards`, `PUT /v1/yards/:id` |
| CB-06 | terminals | List and create live; no edit | `PUT /v1/terminals/:id` |
| CB-07 | vacancies | Create and list live; cancel, escalate, position and priority unavailable | `GET /v1/vacancies/search`, `GET /v1/vacancies/:id`, `POST /v1/vacancies/:id/cancel`, `POST /v1/vacancies/:id/escalate` |
| CB-08 | temporary assignments | Scheduling sample data only | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/validate` |
| CB-09 | relief | Scheduling sample data only | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/validate` |
| CB-10 | deadheading | Scheduling sample data only | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/validate` |
| CB-11 | other ONTC-defined assignment types | Assignment types sample data only | `GET /v1/assignment-types`, `POST /v1/assignment-types`, `PUT /v1/assignment-types/:id` |
| CB-13 | receiving employee bids | Employee can submit by typed IDs; staff cannot see bids, employees cannot see open cycles | `GET /v1/bid-cycles`, `GET /v1/bid-cycles/:id/bids`, `GET /v1/me/bids` |
| SC-01 | Generate | Templates sample data only | `GET /v1/schedule-templates`, `POST /v1/schedule-templates`, `POST /v1/schedule-templates/:id/apply` |
| SC-02 | modify schedules | Calendar sample data only | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/:id/cancel`, `POST /v1/assignments/validate` |
| DR-06 | exception workflows | Override request and approval live; approval queue and exception list unavailable | `GET /v1/calls/overrides`, `GET /v1/approvals`, `POST /v1/approvals/:id/decision` |
| AG-01 | seniority | Draft, simulate, approve live with typed names; no edit, activation, catalogue, or terminal/craft scope | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-02 | availability | Same | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-03 | mileage | Same | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-04 | maximum hours | Draft with checks, revise, simulate, approve live; activation needs a backend endpoint | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-05 | rest | Same | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-06 | leave | Same | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-07 | overtime | Same | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-08 | other collective or enterprise agreement rules | Same | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| TA-02 | order time | Sample data only | `GET /v1/attendance`, `POST /v1/attendance/manual` |
| TA-04 | attendance | Sample data only | `GET /v1/attendance`, `POST /v1/attendance/manual` |
| TA-05 | absence | Sample data only | `GET /v1/attendance`, `POST /v1/attendance/manual` |
| TA-06 | vacation | Request and decision live; approved vacation cannot be viewed afterwards | `GET /v1/leave-requests/history`, `GET /v1/leave-calendar`, `GET /v1/me/leave-requests` |
| TA-07 | leave | Request and decision live; history, calendar of approved leave and balances unavailable; no staff entry | `GET /v1/leave-requests/history`, `GET /v1/leave-calendar`, `GET /v1/me/leave-requests` |
| TA-08 | sick time | Request only, not for past times; no staff entry or history | `GET /v1/leave-requests/history`, `GET /v1/leave-calendar`, `GET /v1/me/leave-requests` |
| TA-09 | related approvals | Leave approvals live; time approvals unavailable | `POST /v1/time-approvals/:id/decision`, `GET /v1/time-corrections`, `GET /v1/approvals` |
| TA-10 | configurable vacation administration | Entitlements, periods and limits sample data only | `GET /v1/vacation/settings`, `PUT /v1/vacation/settings` |
| TA-12 | enable or disable automated vacation allocation | Switch exists with sample data only | `GET /v1/vacation/settings`, `PUT /v1/vacation/settings` |
| OU-01 | train | Sample data only | `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-02 | job changes | Sample data only | `GET /v1/jobs`, `PUT /v1/jobs/:id`, `GET /v1/events` |
| OU-03 | arrivals | Scheduled arrival field, sample data only | `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-04 | delays | Record delay, sample data only | `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-05 | cancellations | Cancel train, sample data only | `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| ES-03 | notices | List unavailable live | `GET /v1/me/notices` |
| ES-04 | availability | Board position and duty/rest pages unavailable live | `GET /v1/me/board-position`, `GET /v1/me/duty-rest` |
| ES-05 | leave or rest requests | Submit live; own requests, status, balance and cancel unavailable | `GET /v1/me/leave-requests`, `POST /v1/me/leave-requests/:id/cancel`, `GET /v1/me/leave-balances` |
| ES-06 | acknowledgements | Notice by typed ID live; assignment acknowledgement unavailable | `GET /v1/me/notices`, `GET /v1/me/calls`, `POST /v1/me/calls/:attemptId/response` |
| ES-07 | permitted profile information | Unavailable live | `GET /v1/me/profile`, `PUT /v1/me/contact-preferences` |
| NT-01 | email | Templates sample data only | `GET /v1/admin/notification-templates`, `PUT /v1/admin/notification-templates/:id`, `POST /v1/admin/notification-templates/:id/preview` |
| NT-02 | SMS | Templates sample data only | `GET /v1/admin/notification-templates`, `PUT /v1/admin/notification-templates/:id`, `POST /v1/admin/notification-templates/:id/preview` |
| NT-04 | voice | Templates sample data only | `GET /v1/admin/notification-templates`, `PUT /v1/admin/notification-templates/:id`, `POST /v1/admin/notification-templates/:id/preview` |
| NT-05 | escalation | Contacts and escalate action sample data only | `POST /v1/vacancies/:id/escalate` |
| NT-06 | delivery status | Shown per call attempt; delivery log sample data only | `GET /v1/admin/notifications`, `POST /v1/admin/notifications/:id/retry` |
| RP-03 | staffing forecasts | One chart without a live source | `GET /v1/reports/analytics`, `GET /v1/assignments` |
| RP-06 | historical schedules | Sample data only | `GET /v1/assignments`, `POST /v1/reports/query` |
| OP-07 | regulatory compliance | Compliance overview sample data only | `GET /v1/duty-rest`, `GET /v1/qualification-records` |
| OP-08 | certification | Sample data only | `GET /v1/qualification-records`, `GET /v1/qualifications`, `POST /v1/qualification-records/:id/verify` |
| OP-09 | qualification and expiry tracking | Expiry dashboard sample data only | `GET /v1/qualification-records`, `GET /v1/qualifications`, `POST /v1/qualification-records/:id/verify` |
| OP-12 | recurring qualification records | Validity periods and renewals by date, sample data only | `GET /v1/qualification-records`, `GET /v1/qualifications`, `POST /v1/qualification-records/:id/verify` |
| OP-18 | demand forecasting | One chart without a live source | `GET /v1/reports/analytics` |
| OP-20 | analytics | Management analytics page; several charts have no live source | `GET /v1/reports/analytics` |
| PR-01 | configurable retention | View only, sample data only | `GET /v1/privacy/retention-policies` |
| PR-02 | legal hold | Sample data only | `GET /v1/privacy/legal-holds`, `POST /v1/privacy/legal-holds` |
| PR-03 | export | Sample data only | `GET /v1/privacy/requests`, `POST /v1/privacy/requests/:id/status` |
| PR-04 | access | Sample data only | `GET /v1/privacy/requests`, `POST /v1/privacy/requests/:id/status` |
| PR-05 | correction | Sample data only | `GET /v1/privacy/requests`, `POST /v1/privacy/requests/:id/status` |
| DO-01 | complete, usable exports during the term and at termination without proprietary lock-in | Table exports in open formats only; no complete data export | `POST /v1/reports/export`, `GET /v1/assignments`, `GET /v1/attendance` |

## Test results

| Check | Result |
|---|---|
| TypeScript, ESLint, production build | pass |
| Unit and component tests | 163 of 163 |
| End-to-end tests (sample data) | 39 of 39 |
| Live workflows, server answers with every field the screens can use | 149 of 149 |
| Live workflows, documented records only | 138 of 163. The other 25 look for fields the documented records do not have, or for sample rows this simulation does not contain; all 25 pass when the server sends them |
| Automated accessibility scans, documented records | 97 pages, 0 violations |
| Layout for six roles, phone to desktop, documented records | 351 page views, no problems |

## Files changed (78) and added (32)

### Changed

- `frontend/src/app/shell/AppShell.tsx`
- `frontend/src/app/shell/NotificationCenter.tsx`
- `frontend/src/app/shell/Sidebar.tsx`
- `frontend/src/app/shell/Topbar.tsx`
- `frontend/src/components/charts/index.tsx`
- `frontend/src/components/common/Cards.tsx`
- `frontend/src/components/common/DataTable.test.tsx`
- `frontend/src/components/common/DataTable.tsx`
- `frontend/src/components/common/FileUpload.tsx`
- `frontend/src/components/common/States.tsx`
- `frontend/src/components/ui/badge.tsx`
- `frontend/src/components/ui/misc.tsx`
- `frontend/src/features/admin/api.ts`
- `frontend/src/features/admin/pages/AuditLogPage.tsx`
- `frontend/src/features/approvals/pages/ApprovalsPage.tsx`
- `frontend/src/features/approvals/pages/SupervisorDashboard.tsx`
- `frontend/src/features/attendance/api.ts`
- `frontend/src/features/attendance/pages/AttendancePage.tsx`
- `frontend/src/features/bidding/api.ts`
- `frontend/src/features/bidding/pages/BidCyclePage.tsx`
- `frontend/src/features/boards/api.ts`
- `frontend/src/features/boards/pages/BoardsPage.tsx`
- `frontend/src/features/calling/api.ts`
- `frontend/src/features/calling/components/CallPanel.tsx`
- `frontend/src/features/common/api.ts`
- `frontend/src/features/control-room/components/EmployeeQuickView.tsx`
- `frontend/src/features/control-room/pages/ControlRoomPage.tsx`
- `frontend/src/features/dashboards/components/DashboardFilters.tsx`
- `frontend/src/features/dashboards/components/Widgets.tsx`
- `frontend/src/features/dashboards/pages/AdminDashboard.tsx`
- `frontend/src/features/dashboards/pages/RoleDashboards.tsx`
- `frontend/src/features/duty-rest/api.ts`
- `frontend/src/features/duty-rest/components/RecordTimeDialog.tsx`
- `frontend/src/features/duty-rest/pages/DutyRestPage.tsx`
- `frontend/src/features/duty-rest/pages/EmployeeDutyRestPage.tsx`
- `frontend/src/features/employees/api.ts`
- `frontend/src/features/employees/components/ImportDialog.tsx`
- `frontend/src/features/employees/pages/EmployeeProfilePage.tsx`
- `frontend/src/features/integrations/pages/IntegrationDetailPage.tsx`
- `frontend/src/features/integrations/pages/IntegrationsPage.tsx`
- `frontend/src/features/leave/api.ts`
- `frontend/src/features/leave/pages/LeavePage.tsx`
- `frontend/src/features/master-data/config.tsx`
- `frontend/src/features/master-data/pages/MasterDataPage.tsx`
- `frontend/src/features/offline/pages/OfflinePage.tsx`
- `frontend/src/features/qualifications/pages/QualificationsPage.tsx`
- `frontend/src/features/reports/api.ts`
- `frontend/src/features/reports/catalog.ts`
- `frontend/src/features/reports/components/ResultView.tsx`
- `frontend/src/features/reports/datasets.ts`
- `frontend/src/features/reports/pages/ManagerDashboard.tsx`
- `frontend/src/features/reports/pages/ReportBuilderPage.tsx`
- `frontend/src/features/reports/pages/ReportViewPage.tsx`
- `frontend/src/features/reports/pages/ReportsPage.tsx`
- `frontend/src/features/rules/api.ts`
- `frontend/src/features/rules/pages/RuleDetailPage.tsx`
- `frontend/src/features/rules/pages/RuleEditorPage.tsx`
- `frontend/src/features/rules/pages/RulesPage.tsx`
- `frontend/src/features/scheduling/components/AssignmentDrawer.tsx`
- `frontend/src/features/scheduling/pages/SchedulingPage.tsx`
- `frontend/src/features/self-service/api.ts`
- `frontend/src/features/self-service/components/MobileBits.tsx`
- `frontend/src/features/self-service/pages/MyDutyRest.tsx`
- `frontend/src/features/self-service/pages/MyHome.tsx`
- `frontend/src/features/self-service/pages/MyLeave.tsx`
- `frontend/src/features/self-service/pages/MySchedule.test.tsx`
- `frontend/src/features/self-service/pages/MySchedule.tsx`
- `frontend/src/features/vacancies/api.ts`
- `frontend/src/features/vacancies/components/EligibleCrewList.tsx`
- `frontend/src/features/vacancies/pages/VacanciesPage.tsx`
- `frontend/src/lib/api/hooks.ts`
- `frontend/src/lib/auth/profile.ts`
- `frontend/src/lib/format.ts`
- `frontend/src/lib/offline/snapshots.ts`
- `frontend/src/mocks/handlers.ts`
- `frontend/src/styles/globals.css`
- `frontend/src/types/domain.ts`
- `frontend/tailwind.config.ts`

### Added

- `frontend/src/features/attendance/components/TimeImportDialog.tsx`
- `frontend/src/features/attendance/timeImport.test.ts`
- `frontend/src/features/attendance/timeImport.ts`
- `frontend/src/features/common/alerts.test.ts`
- `frontend/src/features/common/alerts.ts`
- `frontend/src/features/common/components/AlertSettingsDialog.tsx`
- `frontend/src/features/common/localNotifications.ts`
- `frontend/src/features/dashboards/components/LiveWidgets.tsx`
- `frontend/src/features/dashboards/components/Panel.tsx`
- `frontend/src/features/documentedRecords.test.ts`
- `frontend/src/features/duty-rest/overview.test.ts`
- `frontend/src/features/duty-rest/summary.ts`
- `frontend/src/features/duty-rest/windows.ts`
- `frontend/src/features/employees/names.ts`
- `frontend/src/features/integrations/components/FileInterfaces.tsx`
- `frontend/src/features/offline/components/ContinuityExport.tsx`
- `frontend/src/features/offline/components/OutageLog.tsx`
- `frontend/src/features/offline/components/Procedures.tsx`
- `frontend/src/features/offline/continuity.ts`
- `frontend/src/features/offline/outage.test.ts`
- `frontend/src/features/offline/outage.ts`
- `frontend/src/features/offline/procedures.ts`
- `frontend/src/features/qualifications/components/CodesByEmployee.tsx`
- `frontend/src/features/qualifications/components/EditCodesDialog.tsx`
- `frontend/src/features/reports/liveDatasets.ts`
- `frontend/src/features/reports/liveRunner.test.ts`
- `frontend/src/features/reports/liveRunner.ts`
- `frontend/src/features/scheduling/calendarA11y.ts`
- `frontend/src/lib/api/pool.ts`
- `frontend/src/lib/format.test.ts`
- `frontend/src/stores/alerts.ts`
- `frontend/src/stores/transfers.ts`
