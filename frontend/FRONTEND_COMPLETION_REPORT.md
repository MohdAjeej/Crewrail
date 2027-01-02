# CrewRail frontend completion review

31 December 2026 ? Frontend scope only

## Findings

The client now has a confirmation and receipt flow for employee assignments. Report recipients stay editable while typing. Forms validate railway-local times, scheduling fields and job selection. Scrollable tables stay inside the workspace. No backend files, production data, credentials, endpoint definitions, role permissions or dependencies were changed.

## Score and scope


| Scope | Units | Before full | Partial | Missing | Before % | After full | Partial | After % |
|---|---|---|---|---|---|---|---|---|
| Frontend | 88 | 59 | 24 | 5 | 80.68% | 87 | 1 | 99.43% |

The score is a source-based estimate for the **88 listed client capabilities**. It is not a live success rate, a measure of all possible features, a WCAG certification or a release decision. The baseline is reconstructed from the pre-edit findings and original field and layout behavior. It was not a second test of a saved checkout. The earlier combined audit used different criteria and is not comparable.

Each user action or related workflow gets one point for a complete client implementation, half for incomplete behavior or evidence, and zero for an absent interaction. A disabled field without input handling counts as absent. A working mock interaction with an explicit live gate counts as implemented on the client. Reused screens, API verbs and individual test cases do not earn additional points. Calculate 100 times (full + half of partial) divided by total. Of 24 initially partial items, 23 improved to full. Five previously unavailable interactions gained working client controls. One broad accessibility verification item remains partial.

## Five previously unavailable interactions

- Employee assignment acknowledgement with confirmation, mutation status, retry feedback and timestamp. The local mock database deduplicates receipts by assignment revision. Receipts survive a query refresh within the same mock session. Cancelled and historical assignments do not offer this action. Live submission stays disabled.
- Vacancy priority and vacancy reason are two separate inputs. The mock handler accepts both. Required job and board IDs are trimmed and duration must be an integer from 30 to 1,440 minutes.
- Bid cycle name is trimmed and optional in mock mode.
- Leave requests accept a trimmed supervisor note in mock mode.

## Fourteen non-layout fixes

1. Report recipients preserve trailing commas, spaces and partial input. Users can add or delete addresses directly in the text field.
2. Scheduled reports validate email syntax, case-insensitive duplicates, blank entries, frequency and export format.
3. Leave no longer accepts a start up to 24 hours in the past. End must follow start.
4. Vacancies no longer allow the previous one-hour grace period.
5. Bid windows require two valid ordered timestamps and distinct selected job IDs. The client checks available job options when loaded.
6. Payroll preview requires both dates in order.
7. Shared conversions use the configured railway timezone. The revised forms reject nonexistent local times by round-tripping the input.
8. Employee status respects an explicit active flag while preserving unknown values.
9. Employee import summaries accept processedCount. A count is not independent proof that records were saved.
10. UUID board members retain identity and order without assuming eligibility. The board form uses MILEAGE in live mode and retains ROTATION in mock mode. Mock creation also accepts board type and craft.
11. Audit events display actorId and occurredAt under the existing actor and time fields.
12. Audit and rule views support loading further pages when Spring supplies page metadata. Search and exports operate on loaded rows. The first request is unchanged. Only explicit next-page actions add the supported page query parameter.
13. Award previews accept a job-to-employee map. The client does not compute winners.
14. The portal distinguishes an empty schedule from an unusable list of labels. It rejects incomplete shift data rather than showing a false empty schedule.

These are defect groups, not extra score units. The ledger combines related behavior, including fixes affecting both data and layout.

## Responsive and accessibility checks

The original failures involved /master, /master/terminals, /boards/:id, /seniority, /qualifications, /vacation, /admin/users and /admin/privacy. The expanded sweep identified two more routes, /attendance and /admin/dashboard. The shared table now positions its accessibility-only labels inside the scrolling container. Board and attendance actions wrap. Charts constrain transient width while their parent grid resizes. No global overflow clipping was added.

The protected route sweep in e2e/coverage.spec.ts exercises 52 routes at 320, 360, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 CSS pixels. e2e/responsive.spec.ts checks the original eight paths again after loading. Width checks detect page overflow. They cannot prove that every popover, secondary tab or dialog is free of overlap. The sweep covers the admin and employee route sets. All six roles have separate landing and denial checks in e2e/roles.spec.ts.

A source scan read 197 TS, TSX and CSS files including tests. A JSX scan identified 18 form elements and 261 paired Button or button elements in non-test TSX. This static inventory is not a click count. Existing Field labels and associated errors, Radix dialog controls, a receipt status region and alert feedback support the new interactions. Full assistive technology, focus order, touch target, contrast and WCAG 2.1 AA verification across every state is outstanding. No unsupported claim of full accessibility or exhaustive manual testing is made.

## Backend dependencies and limits

Only synthetic data was exercised. No real calls, messages, payroll runs or identity requests were made. Live assignment receipts need an approved write contract and complete schedule objects. Bid names, vacancy priority and reason, board classification and type, and leave notes remain excluded from unsupported live requests. Real scheduled delivery, attendance writes, assignment management, approval queues, external feeds, dispatch and compliance decisions depend on backend capabilities. See src/lib/api/endpoints.ts for availability and src/mocks/handlers.ts for mock-only paths. No new API path was invented. Static readiness does not establish persistence or correctness of server decisions.

## Verification

| Command | Result | Evidence |
|---|---|---|
| npm run typecheck | Pass | TypeScript project check without emit |
| npm run lint | Pass | ESLint, exit code 0 |
| npm test | 129 of 129 passed | 18 files, including date, recipient, mock assignment, live gate, audit pagination and DTO regressions |
| npm run build | Pass | Vite production bundle and service worker, 149 precache entries |
| npm run e2e -- --reporter=line | 39 of 39 passed | Local Chrome, desktop and phone projects, MSW synthetic data, 5.5 minutes |

The original baseline was 114 unit checks and 37 of 38 Playwright checks. A concurrent verification run encountered two MSAL test failures including a timeout. Subsequent runs passed without modifying authentication code or its assertions. Expanded browser coverage initially reproduced overflow on the attendance and dashboard pages. The fixes passed the complete suite. The coverage test now uses existing seeded call and rule IDs instead of missing-record URLs to exercise actual content. No expected result was relaxed. The final audit pagination edit landed after the administrator sweep of the passing browser run. Its page metadata handling is unit tested. React Router future flag warnings remain in tests. No real Spring, MySQL or Microsoft tenant was used.

## Role breakdown

Based on the UI permission catalogue in src/lib/auth/permissions.ts. Shared items apply to every role. An asterisk denotes a shared item. A gate represents the primary user of a workflow, not every nested button. Role totals overlap.


| Scope | Units | Before full | Partial | Missing | Before % | After full | Partial | After % |
|---|---|---|---|---|---|---|---|---|
| ADMIN | 78 | 53 | 22 | 3 | 82.05% | 77 | 1 | 99.36% |
| DISPATCHER | 39 | 28 | 9 | 2 | 83.33% | 38 | 1 | 98.72% |
| SCHEDULER | 45 | 28 | 14 | 3 | 77.78% | 44 | 1 | 98.89% |
| SUPERVISOR | 48 | 33 | 13 | 2 | 82.29% | 47 | 1 | 98.96% |
| MANAGER | 42 | 28 | 14 | 0 | 83.33% | 41 | 1 | 98.81% |
| EMPLOYEE | 20 | 14 | 4 | 2 | 80.00% | 19 | 1 | 97.50% |

## Modules

| Scope | Units | Before full | Partial | Missing | Before % | After full | Partial | After % |
|---|---|---|---|---|---|---|---|---|
| Auth | 3 | 3 | 0 | 0 | 100.00% | 3 | 0 | 100.00% |
| Shell | 3 | 3 | 0 | 0 | 100.00% | 3 | 0 | 100.00% |
| Dashboards | 3 | 2 | 1 | 0 | 83.33% | 3 | 0 | 100.00% |
| Employees | 5 | 3 | 2 | 0 | 80.00% | 5 | 0 | 100.00% |
| Master data | 2 | 1 | 1 | 0 | 75.00% | 2 | 0 | 100.00% |
| Boards | 4 | 2 | 2 | 0 | 75.00% | 4 | 0 | 100.00% |
| Seniority | 2 | 1 | 1 | 0 | 75.00% | 2 | 0 | 100.00% |
| Qualifications | 2 | 1 | 1 | 0 | 75.00% | 2 | 0 | 100.00% |
| Scheduling | 3 | 3 | 0 | 0 | 100.00% | 3 | 0 | 100.00% |
| Control room | 1 | 1 | 0 | 0 | 100.00% | 1 | 0 | 100.00% |
| Vacancies | 5 | 2 | 1 | 2 | 50.00% | 5 | 0 | 100.00% |
| Calling | 4 | 4 | 0 | 0 | 100.00% | 4 | 0 | 100.00% |
| Duty and rest | 3 | 3 | 0 | 0 | 100.00% | 3 | 0 | 100.00% |
| Attendance | 2 | 1 | 1 | 0 | 75.00% | 2 | 0 | 100.00% |
| Payroll | 1 | 0 | 1 | 0 | 50.00% | 1 | 0 | 100.00% |
| Leave | 2 | 2 | 0 | 0 | 100.00% | 2 | 0 | 100.00% |
| Vacation | 2 | 1 | 1 | 0 | 75.00% | 2 | 0 | 100.00% |
| Approvals | 2 | 2 | 0 | 0 | 100.00% | 2 | 0 | 100.00% |
| Rules | 4 | 4 | 0 | 0 | 100.00% | 4 | 0 | 100.00% |
| Bidding | 4 | 1 | 2 | 1 | 50.00% | 4 | 0 | 100.00% |
| Reports | 5 | 3 | 2 | 0 | 80.00% | 5 | 0 | 100.00% |
| User administration | 1 | 0 | 1 | 0 | 50.00% | 1 | 0 | 100.00% |
| Organization | 1 | 1 | 0 | 0 | 100.00% | 1 | 0 | 100.00% |
| Notifications | 2 | 2 | 0 | 0 | 100.00% | 2 | 0 | 100.00% |
| Privacy | 1 | 0 | 1 | 0 | 50.00% | 1 | 0 | 100.00% |
| Audit | 2 | 0 | 2 | 0 | 50.00% | 2 | 0 | 100.00% |
| Integrations | 3 | 3 | 0 | 0 | 100.00% | 3 | 0 | 100.00% |
| Offline | 2 | 2 | 0 | 0 | 100.00% | 2 | 0 | 100.00% |
| Self-service | 10 | 6 | 2 | 2 | 70.00% | 10 | 0 | 100.00% |
| Shared controls | 4 | 2 | 2 | 0 | 75.00% | 3 | 1 | 87.50% |

## Scoring ledger

Evidence paths relative to src/. A directory denotes the related pages, components and hooks.

| Module | Capability | Gate | Before | After | Evidence |
|---|---|---|---|---|---|
| Auth | Sign-in and recovery | * | 1 | 1 | lib/auth/msal.ts, app/guards.tsx, lib/auth/session.ts |
| Auth | Role permissions and protected navigation | * | 1 | 1 | lib/auth/msal.ts, app/guards.tsx, lib/auth/session.ts |
| Auth | Logout and session restoration | * | 1 | 1 | lib/auth/msal.ts, app/guards.tsx, lib/auth/session.ts |
| Shell | Navigation, search and shortcuts | * | 1 | 1 | app/shell/ |
| Shell | Notification feed and read actions | * | 1 | 1 | app/shell/ |
| Shell | Online and offline indicators | * | 1 | 1 | app/shell/ |
| Dashboards | Role landing and navigation | dashboard:view | 1 | 1 | features/dashboards/, features/reports/pages/ManagerDashboard.tsx, features/approvals/pages/SupervisorDashboard.tsx |
| Dashboards | Responsive chart and KPI display | dashboard:view | 0.5 | 1 | features/dashboards/, features/reports/pages/ManagerDashboard.tsx, features/approvals/pages/SupervisorDashboard.tsx |
| Dashboards | Dashboard filters and refresh | dashboard:view | 1 | 1 | features/dashboards/, features/reports/pages/ManagerDashboard.tsx, features/approvals/pages/SupervisorDashboard.tsx |
| Employees | Directory and employment status | employees:read | 0.5 | 1 | features/employees/ |
| Employees | Profile and assignment history | employees:read | 1 | 1 | features/employees/ |
| Employees | Employee editor and change reasons | employees:write | 1 | 1 | features/employees/ |
| Employees | Seniority and qualification changes | employees:write | 1 | 1 | features/employees/ |
| Employees | Bulk upload and result counts | employees:import | 0.5 | 1 | features/employees/components/ImportDialog.tsx, features/employees/api.ts |
| Master data | Browse terminal, yard, job, train, position and type tabs | masterdata:read | 0.5 | 1 | features/master-data/ |
| Master data | Create and edit configured entities | masterdata:write | 1 | 1 | features/master-data/components/EntityForm.tsx |
| Boards | Membership identity and board detail layout | boards:read | 0.5 | 1 | features/boards/ |
| Boards | History and snapshot view | boards:read | 1 | 1 | features/boards/ |
| Boards | Board type, ordering and classification | boards:write | 0.5 | 1 | features/boards/components/ |
| Boards | Add and remove members | boards:write | 1 | 1 | features/boards/components/ |
| Seniority | Roster, district and tie-breaker display | seniority:read | 0.5 | 1 | features/seniority/ |
| Seniority | Seniority edit and ordering settings | seniority:write | 1 | 1 | features/seniority/pages/SeniorityPage.tsx |
| Qualifications | Credential catalogue and expiry records | qualifications:read | 0.5 | 1 | features/qualifications/ |
| Qualifications | Evidence verification | qualifications:verify | 1 | 1 | features/qualifications/pages/QualificationsPage.tsx |
| Scheduling | Schedule timeline and assignment details | schedule:read | 1 | 1 | features/scheduling/ |
| Scheduling | Assignment changes and validation feedback | schedule:write | 1 | 1 | features/scheduling/components/ |
| Scheduling | Template management | schedule:write | 1 | 1 | features/scheduling/components/ |
| Control room | Dispatch monitoring and quick view | controlroom:access | 1 | 1 | features/control-room/ |
| Vacancies | Vacancy search and detail | vacancies:read | 1 | 1 | features/vacancies/ |
| Vacancies | Candidate eligibility and exclusions | vacancies:read | 1 | 1 | features/vacancies/ |
| Vacancies | Vacancy creation time and duration | vacancies:write | 0.5 | 1 | features/vacancies/components/VacancyForm.tsx |
| Vacancies | Priority selection | vacancies:write | 0 | 1 | features/vacancies/components/VacancyForm.tsx |
| Vacancies | Reason entry | vacancies:write | 0 | 1 | features/vacancies/components/VacancyForm.tsx |
| Calling | Call queue, details and history | calls:read | 1 | 1 | features/calling/ |
| Calling | Mode and employee selection | calls:initiate | 1 | 1 | features/calling/components/StartCallDialog.tsx |
| Calling | Attempt outcome entry | calls:record | 1 | 1 | features/calling/components/CallPanel.tsx |
| Calling | Override request | calls:override:request | 1 | 1 | features/calling/components/CallPanel.tsx |
| Duty and rest | Duty windows and unknown states | dutyrest:read | 1 | 1 | features/duty-rest/ |
| Duty and rest | Projection editing and invalidation | dutyrest:read | 1 | 1 | features/duty-rest/ |
| Duty and rest | Time record form | time:write | 1 | 1 | features/duty-rest/components/RecordTimeDialog.tsx |
| Attendance | Time, mileage, overtime and correction views | attendance:read | 0.5 | 1 | features/attendance/ |
| Attendance | Manual entries and correction requests | attendance:write | 1 | 1 | features/attendance/components/AttendanceForms.tsx |
| Payroll | Payroll period validation and preview | payroll:export | 0.5 | 1 | features/attendance/pages/AttendancePage.tsx |
| Leave | Leave queue, filters and calendar | leave:read | 1 | 1 | features/leave/pages/LeavePage.tsx |
| Leave | Decision form | leave:approve | 1 | 1 | features/leave/components/DecisionDialog.tsx |
| Vacation | Vacation tabs and run management | vacation:admin | 0.5 | 1 | features/leave/pages/VacationAdminPage.tsx |
| Vacation | Preferences and allocation settings | vacation:admin | 1 | 1 | features/leave/pages/VacationAdminPage.tsx |
| Approvals | Approval inbox and details | approvals:read | 1 | 1 | features/approvals/ |
| Approvals | Decision and hard-stop handling | approvals:decide | 1 | 1 | features/approvals/components/ApprovalDrawer.tsx |
| Rules | Rule list, details and version history | rules:read | 1 | 1 | features/rules/ |
| Rules | Rule authoring and validation | rules:write | 1 | 1 | features/rules/pages/RuleEditorPage.tsx |
| Rules | Simulation controls | rules:simulate | 1 | 1 | features/rules/components/Lifecycle.tsx |
| Rules | Approval and scheduling | rules:approve | 1 | 1 | features/rules/components/Lifecycle.tsx |
| Bidding | Cycle list, bids and detail | bidding:read | 1 | 1 | features/bidding/ |
| Bidding | Award preview mapping | bidding:read | 0.5 | 1 | features/bidding/ |
| Bidding | Job and opening window validation | bidding:admin | 0.5 | 1 | features/bidding/pages/BiddingPage.tsx |
| Bidding | Named bid cycles | bidding:admin | 0 | 1 | features/bidding/pages/BiddingPage.tsx |
| Reports | Report catalogue and results | reports:read | 1 | 1 | features/reports/, lib/export.ts |
| Reports | Local export controls | reports:read | 1 | 1 | features/reports/, lib/export.ts |
| Reports | Ad hoc filters, grouping and preview | reports:write | 1 | 1 | features/reports/pages/ReportBuilderPage.tsx |
| Reports | Editable multiple recipients | reports:write | 0.5 | 1 | features/reports/pages/ReportBuilderPage.tsx |
| Reports | Recipient validation and schedule format | reports:write | 0.5 | 1 | features/reports/pages/ReportBuilderPage.tsx |
| User administration | Users, invitations and role matrix layout | admin:users | 0.5 | 1 | features/admin/pages/UsersRolesPage.tsx |
| Organization | Organization defaults and contact validation | admin:settings | 1 | 1 | features/admin/pages/OrganizationPage.tsx |
| Notifications | Template editing and preview | admin:notifications | 1 | 1 | features/admin/pages/NotificationsAdminPage.tsx |
| Notifications | Delivery log and retry | admin:notifications | 1 | 1 | features/admin/pages/NotificationsAdminPage.tsx |
| Privacy | Requests, retention and legal holds | privacy:admin | 0.5 | 1 | features/admin/pages/PrivacyPage.tsx |
| Audit | Event actor, time and detail display | audit:read | 0.5 | 1 | features/admin/ |
| Audit | Search across server pages | audit:read | 0.5 | 1 | features/admin/ |
| Integrations | Connection status, history and reconciliation | integrations:read | 1 | 1 | features/integrations/ |
| Integrations | Configuration and mapping controls | integrations:admin | 1 | 1 | features/integrations/ |
| Integrations | Test and retry actions | integrations:admin | 1 | 1 | features/integrations/ |
| Offline | Snapshots and freshness | offline:access | 1 | 1 | features/offline/, lib/offline/snapshots.ts |
| Offline | Outage log and recovery | offline:access | 1 | 1 | features/offline/, lib/offline/snapshots.ts |
| Self-service | Home and profile | self:read | 1 | 1 | features/self-service/pages/ |
| Self-service | Upcoming and past schedules | self:read | 0.5 | 1 | features/self-service/pages/ |
| Self-service | Personal calls and board position | self:read | 1 | 1 | features/self-service/pages/ |
| Self-service | Duty view | self:read | 1 | 1 | features/self-service/pages/ |
| Self-service | Notices and balances | self:read | 1 | 1 | features/self-service/pages/ |
| Self-service | Assignment acknowledgement | self:write | 0 | 1 | features/self-service/ |
| Self-service | Leave date validation | self:write | 0.5 | 1 | features/self-service/ |
| Self-service | Supervisor note | self:write | 0 | 1 | features/self-service/ |
| Self-service | Bid ranking and vacation preferences | self:write | 1 | 1 | features/self-service/ |
| Self-service | Notice acknowledgement and call responses | self:write | 1 | 1 | features/self-service/ |
| Shared controls | Table search, sorting and client paging | * | 1 | 1 | components/common/, components/ui/, lib/format.ts |
| Shared controls | Loading, error and empty states | * | 1 | 1 | components/common/, components/ui/, lib/format.ts |
| Shared controls | Railway timezone conversion | * | 0.5 | 1 | components/common/, components/ui/, lib/format.ts |
| Shared controls | Keyboard and assistive technology coverage | * | 0.5 | 0.5 | components/common/, components/ui/, lib/format.ts |

## Modified source and test files

- e2e/coverage.spec.ts
- src/components/common/DataTable.tsx
- src/features/admin/api.ts
- src/features/admin/pages/AuditLogPage.tsx
- src/features/attendance/pages/AttendancePage.tsx
- src/features/bidding/api.ts
- src/features/bidding/pages/BiddingPage.tsx
- src/features/boards/api.ts
- src/features/boards/components/BoardForm.tsx
- src/features/boards/pages/BoardDetailPage.tsx
- src/features/employees/api.ts
- src/features/reports/pages/ReportBuilderPage.tsx
- src/features/rules/pages/RuleDetailPage.tsx
- src/features/self-service/api.ts
- src/features/self-service/pages/MyHome.tsx
- src/features/self-service/pages/MyLeave.tsx
- src/features/self-service/pages/MySchedule.tsx
- src/features/vacancies/components/VacancyForm.tsx
- src/lib/format.ts
- src/mocks/db.ts
- src/mocks/handlers.ts
- src/styles/globals.css
- src/types/domain.ts

## New files

- src/features/frontendContracts.test.ts
- src/features/self-service/pages/MySchedule.test.tsx
- src/lib/formValidation.test.ts
- src/lib/formValidation.ts
- e2e/responsive.spec.ts
- FRONTEND_COMPLETION_REPORT.md

Generated build, test and cache outputs are excluded from the file inventory.
