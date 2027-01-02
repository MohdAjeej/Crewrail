# Frontend requirement audit, RFP 2026 094, pages 49 to 52

2 January 2027. Goes with `Frontend_Functionality_Audit_Final.pdf`.

## Result

| | Items |
|---|---|
| Requirements analysed | 159 (129 catalogued on pp. 49-52, plus 30 objectives, hosting, service and contract items) |
| Fully Implemented and Tested | 13 |
| Frontend Complete – Backend Dependency Pending | 126 |
| Non-Frontend Requirement | 20 |
| Pending Frontend Work | 0 |
| **Frontend work complete, share of the 139 frontend items** | **100 %** |

**100 % describes the frontend only.** 126 of the 139 frontend items cannot be used in production until the backend or another party delivers the part named in the last column. Where the endpoint is missing, a live build switches the function off, says so and sends no request. Where the endpoint exists but is a placeholder or leaves out fields, the request is sent and the result may be empty or not saved.

- All tests used simulated data. Nothing was checked against the real backend or a real Microsoft account.
- Eight items counted as complete before (CB-12, CB-15, SC-03, TA-01, TA-03, RP-04, CO-03, IN-02) now show a backend dependency. Their frontend is unchanged, but the project's backend notes call the endpoints behind them placeholders.
- The accessibility checks were automated, plus keyboard checks on dialogs. That is not proof of WCAG 2.1 AA; an audit with screen readers is still needed.
- The optional modules (section 2.2) are off by default. `VITE_OPTIONAL_MODULES` turns on each one separately at build time.
- Status before this work for the 129 items: 20 complete, 85 partial, 17 not implemented, 7 not verifiable. The earlier report did not name those last two groups item by item; they are identified here from its totals and the RFP text.

## Test results

| Check | Before | After |
|---|---|---|
| TypeScript, ESLint, production build | pass | pass |
| Unit and component tests | 163 of 163 (25 files) | 262 of 262 (29 files) |
| Browser tests (simulated data) | 39 of 39 | 64 of 64, counting one new test that failed on a loose lookup in the test itself, was corrected and then passed on its own |
| Accessibility sweep, light and dark | not run in this form | 148 page views on 74 routes, 0 findings |
| Files outside `frontend/`, by hash | 11 recorded | 11 unchanged, including the backend archive |

Test files: unit tests are in `src/`, browser tests (`*.spec.ts`) in `e2e/`, both under `frontend/`. Paths in the tables are relative to `frontend/`.

## Requirement matrix

| ID | RFP Page | Section | Requirement | Previous Status | Implementation Details | Frontend File Path | Test Evidence | Final Frontend Status | Backend Dependency |
|---|---|---|---|---|---|---|---|---|---|
| WF-01 | 49 | 2.1 Workforce and qualification records | employee profiles | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | flows.spec.ts (edit needs a reason), schema.test.ts | Frontend Complete – Backend Dependency Pending | `PUT /api/employees/:id` |
| WF-02 | 49 | 2.1 Workforce and qualification records | home terminal | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `PUT /api/employees/:id` |
| WF-03 | 49 | 2.1 Workforce and qualification records | craft/classification | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `PUT /api/employees/:id` |
| WF-04 | 49 | 2.1 Workforce and qualification records | seniority | Complete | Date and rank created, edited, saved (PUT /seniority), shown in list and profile | `src/features/seniority/pages/SeniorityPage.tsx` | contract.test.ts, coverage.spec.ts | Fully Implemented and Tested | None |
| WF-05 | 49 | 2.1 Workforce and qualification records | qualifications | Complete | Codes listed, filtered, edited and saved live from the employee and qualification pages | `src/features/qualifications/pages/QualificationsPage.tsx` | contract.test.ts, coverage.spec.ts | Fully Implemented and Tested | None |
| WF-06 | 49 | 2.1 Workforce and qualification records | restrictions | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `PUT /api/employees/:id` |
| WF-07 | 49 | 2.1 Workforce and qualification records | status | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `PUT /api/employees/:id` |
| WF-08 | 49 | 2.1 Workforce and qualification records | contact preferences | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `PUT /api/employees/:id` |
| WF-09 | 49 | 2.1 Workforce and qualification records | effective-dated history | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/employees/pages/EmployeesPage.tsx`<br>`src/features/employees/pages/EmployeeProfilePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /api/employees/:id/history` |
| CB-01 | 49 | 2.1 Crew boards and assignments | pools | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/boards/pages/BoardDetailPage.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/boards`, `PUT /v1/boards/:id`, `DELETE /v1/boards/:id/members/:employeeId` |
| CB-02 | 49 | 2.1 Crew boards and assignments | spare boards | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/boards/pages/BoardDetailPage.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/boards`, `PUT /v1/boards/:id`, `DELETE /v1/boards/:id/members/:employeeId` |
| CB-03 | 49 | 2.1 Crew boards and assignments | jobs | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/boards/pages/BoardDetailPage.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/jobs`, `POST /v1/jobs`, `PUT /v1/jobs/:id` |
| CB-04 | 49 | 2.1 Crew boards and assignments | trains | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/boards/pages/BoardDetailPage.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/trains`, `POST /v1/trains`, `PUT /v1/trains/:id` |
| CB-05 | 49 | 2.1 Crew boards and assignments | yards | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/boards/pages/BoardDetailPage.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/yards`, `POST /v1/yards`, `PUT /v1/yards/:id` |
| CB-06 | 49 | 2.1 Crew boards and assignments | terminals | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/boards/pages/BoardDetailPage.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `PUT /v1/terminals/:id` |
| CB-07 | 49 | 2.1 Crew boards and assignments | vacancies | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/vacancies/pages/VacanciesPage.tsx`<br>`src/features/vacancies/pages/VacancyDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/vacancies/search`, `GET /v1/vacancies/:id`, `POST /v1/vacancies/:id/cancel`, `POST /v1/vacancies/:id/escalate` |
| CB-08 | 49 | 2.1 Crew boards and assignments | temporary assignments | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/scheduling/components/AssignmentDrawer.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/validate` |
| CB-09 | 49 | 2.1 Crew boards and assignments | relief | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/scheduling/components/AssignmentDrawer.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/validate` |
| CB-10 | 49 | 2.1 Crew boards and assignments | deadheading | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/scheduling/components/AssignmentDrawer.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/validate` |
| CB-11 | 49 | 2.1 Crew boards and assignments | other ONTC-defined assignment types | Partial | Assignments can now carry an organization-defined type from master data | `src/features/scheduling/components/AssignmentDrawer.tsx`<br>`src/features/master-data/config.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/assignment-types`; `assignmentTypeId` on assignments; `GET /v1/assignment-types`, `POST /v1/assignment-types`, `PUT /v1/assignment-types/:id` |
| CB-12 | 49 | 2.1 Crew boards and assignments | opening multiple positions for bid | Complete | Cycle with 3 jobs opened live | `src/features/bidding/pages/BiddingPage.tsx` | contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/bid-cycles` exists, but the backend notes describe it as a placeholder without working logic |
| CB-13 | 49 | 2.1 Crew boards and assignments | receiving employee bids | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/bidding/pages/BidCyclePage.tsx`<br>`src/features/self-service/pages/MyBids.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/bid-cycles`, `GET /v1/bid-cycles/:id/bids`, `GET /v1/me/bids` |
| CB-14 | 49 | 2.1 Crew boards and assignments | validating eligibility based on qualifications and seniority | Not verifiable from the frontend | Eligibility and reasons are shown as the backend returns them, never computed here | `src/features/bidding/pages/BidCyclePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | The backend must check qualifications and seniority |
| CB-15 | 49-50 | 2.1 Crew boards and assignments | assigning positions through a batch or collective assignment process | Complete | Batch award preview with names and seniority, then publish, live (continues on the next page) | `src/features/bidding/pages/BidCyclePage.tsx` | contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/bid-cycles/:id/award-preview, .../publish` exists, but the backend notes describe it as a placeholder without working logic |
| SC-01 | 50 | 2.1 Scheduling and calling | Generate | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/scheduling/pages/SchedulingPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/schedule-templates`, `POST /v1/schedule-templates`, `POST /v1/schedule-templates/:id/apply` |
| SC-02 | 50 | 2.1 Scheduling and calling | modify schedules | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/scheduling/pages/SchedulingPage.tsx`<br>`src/features/scheduling/components/AssignmentDrawer.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/assignments`, `POST /v1/assignments`, `PUT /v1/assignments/:id`, `POST /v1/assignments/:id/cancel`, `POST /v1/assignments/validate` |
| SC-03 | 50 | 2.1 Scheduling and calling | identify eligible employees | Complete | Ranked list with eligibility, reason and seniority live | `src/features/vacancies/pages/VacancyDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/vacancies/:id/eligible-crew` exists, but the backend notes describe it as a placeholder without working logic |
| SC-04 | 50 | 2.1 Scheduling and calling | sequence calls using configurable business rules | Not verifiable from the frontend | Calling order, mode and progress are shown and steered; the sequence comes from the backend | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | The backend must sequence calls by the configured rules |
| SC-05 | 50 | 2.1 Scheduling and calling | offers | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-06 | 50 | 2.1 Scheduling and calling | responses | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-07 | 50 | 2.1 Scheduling and calling | refusals | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-08 | 50 | 2.1 Scheduling and calling | no-answers | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-09 | 50 | 2.1 Scheduling and calling | call times | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-10 | 50 | 2.1 Scheduling and calling | outcomes | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/calls/{id}`: `attempts` list (id, employee, channel, sent and response times, delivery, outcome) |
| SC-11 | 50 | 2.1 Scheduling and calling | support manual override with reason | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/calling/pages/CallDetailPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/calls/{id}/override`: the override request's own ID, which the approval call needs |
| SC-12 | 50 | 2.1 Scheduling and calling | audit trail | Not verifiable from the frontend | Every override and decision sends its reason; the audit log is read-only | `src/features/calling/pages/CallDetailPage.tsx`<br>`src/features/admin/pages/AuditLogPage.tsx` | documentedRecords.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | The backend must write an immutable audit trail |
| DR-01 | 50 | 2.1 Duty and rest compliance | monitor cumulative duty and rest over configurable periods | Partial | New panel lists the periods and limits in force, read from active rules | `src/features/duty-rest/pages/DutyRestPage.tsx`<br>`src/features/duty-rest/components/ConfiguredLimits.tsx` | overview.test.ts, newScreens.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/employees/{id}/duty-rest`: `windows` (period, minutes used, limit) and a compliance `state` |
| DR-02 | 50 | 2.1 Duty and rest compliance | 24-hour, 7-day and 28-day windows | Partial | New duty and rest history per employee with the decision made at the time | `src/features/duty-rest/pages/EmployeeDutyRestPage.tsx`<br>`src/features/duty-rest/components/DutyHistory.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/employees/:id/duty-rest/history`; `GET /v1/employees/{id}/duty-rest`: `windows` (period, minutes used, limit) and a compliance `state` |
| DR-03 | 50 | 2.1 Duty and rest compliance | apply required rest | Not verifiable from the frontend | Required and completed rest are shown; nobody is shown as rested without a backend answer | `src/features/duty-rest/pages/DutyRestPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | The backend must apply required rest |
| DR-04 | 50 | 2.1 Duty and rest compliance | warnings | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/duty-rest/pages/DutyRestPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/employees/{id}/duty-rest`: warning `state`, `timeToLimitMinutes`, `explanation` |
| DR-05 | 50 | 2.1 Duty and rest compliance | blocks | Not verifiable from the frontend | Hard stops disable approval and assignment when the backend reports them | `src/features/duty-rest/pages/DutyRestPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | The backend must enforce blocks |
| DR-06 | 50 | 2.1 Duty and rest compliance | exception workflows | Partial | New exceptions register: request, approve, deny, withdraw and revoke, each with a reason | `src/features/duty-rest/pages/DutyExceptionsPage.tsx`<br>`src/features/duty-rest/exceptions.ts` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/duty-rest/exceptions`; `GET /v1/calls/overrides`, `GET /v1/approvals`, `POST /v1/approvals/:id/decision` |
| DR-07 | 50 | 2.1 Duty and rest compliance | configurable alerts before limits are exceeded | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/duty-rest/pages/DutyRestPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/employees/{id}/duty-rest`: `windows` with limits, `timeToLimitMinutes` |
| AG-01 | 50 | 2.1 Agreement rules | seniority | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-02 | 50 | 2.1 Agreement rules | availability | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-03 | 50 | 2.1 Agreement rules | mileage | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-04 | 50 | 2.1 Agreement rules | maximum hours | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-05 | 50 | 2.1 Agreement rules | rest | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-06 | 50 | 2.1 Agreement rules | leave | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-07 | 50 | 2.1 Agreement rules | overtime | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| AG-08 | 50 | 2.1 Agreement rules | other collective or enterprise agreement rules | Partial | Rules can be disabled and enabled with a reason; drafts can be checked for conflicts with other rules | `src/features/rules/pages/RuleEditorPage.tsx`<br>`src/features/rules/pages/RuleDetailPage.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/rules/:id/enabled`, `POST /v1/rules/validate`; `POST /v1/rules/:id/schedule`, `PUT /v1/rules/:id`, `GET /v1/rules/schema`, `GET /v1/rules/catalog` |
| TA-01 | 50 | 2.1 Time, attendance and leave | time worked | Complete | Record one or import a checked CSV; hours per employee for a period; live | `src/features/attendance/pages/AttendancePage.tsx` | timeImport.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/time-records` exists, but the backend notes describe it as a placeholder without working logic |
| TA-02 | 50 | 2.1 Time, attendance and leave | order time | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/attendance/pages/AttendancePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/attendance`, `POST /v1/attendance/manual` |
| TA-03 | 50 | 2.1 Time, attendance and leave | on-duty/off-duty time | Complete | Validated and sent live | `src/features/attendance/pages/AttendancePage.tsx` | timeImport.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/time-records` exists, but the backend notes describe it as a placeholder without working logic |
| TA-04 | 50 | 2.1 Time, attendance and leave | attendance | Partial | New attendance and timesheet report | `src/features/attendance/pages/AttendancePage.tsx` | modules.spec.ts (report), coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/attendance`, `POST /v1/attendance/manual` |
| TA-05 | 50 | 2.1 Time, attendance and leave | absence | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/attendance/pages/AttendancePage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/attendance`, `POST /v1/attendance/manual` |
| TA-06 | 50 | 2.1 Time, attendance and leave | vacation | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/leave/pages/LeavePage.tsx`<br>`src/features/leave/components/RecordLeaveDialog.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/leave-requests/history`, `GET /v1/leave-calendar`, `GET /v1/me/leave-requests` |
| TA-07 | 50 | 2.1 Time, attendance and leave | leave | Partial | Staff can now record leave for an employee | `src/features/leave/pages/LeavePage.tsx`<br>`src/features/leave/components/RecordLeaveDialog.tsx` | modules.spec.ts, newScreens.test.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/leave-requests`; `GET /v1/leave-requests/history`, `GET /v1/leave-calendar`, `GET /v1/me/leave-requests` |
| TA-08 | 50 | 2.1 Time, attendance and leave | sick time | Partial | Staff can now record sick time, including past times | `src/features/leave/pages/LeavePage.tsx`<br>`src/features/leave/components/RecordLeaveDialog.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/leave-requests`; `GET /v1/leave-requests/history`, `GET /v1/leave-calendar`, `GET /v1/me/leave-requests` |
| TA-09 | 50 | 2.1 Time, attendance and leave | related approvals | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/approvals/pages/ApprovalsPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/time-approvals/:id/decision`, `GET /v1/time-corrections`, `GET /v1/approvals` |
| TA-10 | 50 | 2.1 Time, attendance and leave | configurable vacation administration | Partial | Criteria and order added to entitlements, periods and limits | `src/features/leave/pages/VacationAdminPage.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `criteria` in vacation settings; `GET /v1/vacation/settings`, `PUT /v1/vacation/settings` |
| TA-11 | 50 | 2.1 Time, attendance and leave | automatically allocate or grant vacation | Partial | Allocation criteria (seniority, terminal, classification, preference, submission) can be chosen and ordered | `src/features/leave/pages/VacationAdminPage.tsx`<br>`src/features/leave/allocation.ts` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `criteria` in vacation settings; `POST /v1/vacation-runs`: `allocations` (employee, seniority, weeks) and `conflicts` |
| TA-12 | 50 | 2.1 Time, attendance and leave | enable or disable automated vacation allocation | Partial | Separate switch to allow or stop automatic allocation runs | `src/features/leave/pages/VacationAdminPage.tsx`<br>`src/features/leave/allocation.ts` | modules.spec.ts, newScreens.test.ts | Frontend Complete – Backend Dependency Pending | `allocationEnabled` in vacation settings; `GET /v1/vacation/settings`, `PUT /v1/vacation/settings` |
| OU-01 | 50 | 2.1 Operational updates | train | Partial | New Operational updates page; events are recorded against a train | `src/features/operations/OperationsPage.tsx`<br>`src/features/operations/config.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/operational-events`, `GET /v1/operational-events/:id/impact`; `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-02 | 50 | 2.1 Operational updates | job changes | Partial | Job change and assignment change events | `src/features/operations/OperationsPage.tsx`<br>`src/features/operations/config.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/operational-events`, `GET /v1/operational-events/:id/impact`; `GET /v1/jobs`, `PUT /v1/jobs/:id`, `GET /v1/events` |
| OU-03 | 50 | 2.1 Operational updates | arrivals | Partial | Arrival recorded from the train status tab | `src/features/operations/OperationsPage.tsx`<br>`src/features/operations/config.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/operational-events`, `GET /v1/operational-events/:id/impact`; `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-04 | 50 | 2.1 Operational updates | delays | Partial | Delay recorded with its length; the effect on crew is shown | `src/features/operations/OperationsPage.tsx`<br>`src/features/operations/config.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/operational-events`, `GET /v1/operational-events/:id/impact`; `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-05 | 50 | 2.1 Operational updates | cancellations | Partial | Cancellation recorded from the train status tab | `src/features/operations/OperationsPage.tsx`<br>`src/features/operations/config.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/operational-events`, `GET /v1/operational-events/:id/impact`; `GET /v1/trains`, `PUT /v1/trains/:id`, `GET /v1/events` |
| OU-06 | 50 | 2.1 Operational updates | other events that affect crew availability or assignments | Not implemented | Track block, equipment failure, weather and other events, with affected assignments, crew availability, status steps and history | `src/features/operations/OperationsPage.tsx`<br>`src/features/operations/config.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/operational-events`, `GET /v1/operational-events/:id/impact` |
| ES-01 | 50 | 2.1 Employee self-service | schedules | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/self-service/pages/MySchedule.tsx` | MySchedule.test.tsx, documentedRecords.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/me/schedule`: items with start, end, kind, train, position, terminal and status instead of names only |
| ES-02 | 50 | 2.1 Employee self-service | assignments | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/self-service/pages/MySchedule.tsx` | MySchedule.test.tsx, documentedRecords.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/me/schedule`: items with start, end, kind, train, position, terminal and status instead of names only |
| ES-03 | 50 | 2.1 Employee self-service | notices | Partial | Staff can now write, publish and withdraw notices and see acknowledgements | `src/features/self-service/pages/MyNotices.tsx`<br>`src/features/admin/notificationConfigs.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/notices`; `GET /v1/me/notices` |
| ES-04 | 50 | 2.1 Employee self-service | availability | Partial | New My availability page | `src/features/self-service/pages/MyRecords.tsx`<br>`src/features/self-service/registers.ts` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/me/availability`; `GET /v1/me/board-position`, `GET /v1/me/duty-rest` |
| ES-05 | 50 | 2.1 Employee self-service | leave or rest requests | Partial | New Rest requests page beside leave requests | `src/features/self-service/pages/MyLeave.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/me/leave-requests`, `POST /v1/me/leave-requests/:id/cancel`, `GET /v1/me/leave-balances` |
| ES-06 | 50 | 2.1 Employee self-service | acknowledgements | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/self-service/pages/MyNotices.tsx`<br>`src/features/self-service/pages/MySchedule.tsx` | MySchedule.test.tsx, documentedRecords.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/me/notices`, `GET /v1/me/calls`, `POST /v1/me/calls/:attemptId/response` |
| ES-07 | 50 | 2.1 Employee self-service | permitted profile information | Partial | New My qualifications and My information pages | `src/features/self-service/pages/MyProfile.tsx`<br>`src/features/self-service/pages/MyRecords.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/me/qualifications`, `/v1/me/privacy-requests`; `GET /v1/me/profile`, `PUT /v1/me/contact-preferences` |
| NT-01 | 50 | 2.1 Notifications | email | Partial | Channel settings: sender, retries, quiet hours, on or off | `src/features/admin/pages/NotificationsAdminPage.tsx`<br>`src/features/admin/components/ChannelSettings.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/admin/notification-channels`; `GET /v1/admin/notification-templates`, `PUT /v1/admin/notification-templates/:id`, `POST /v1/admin/notification-templates/:id/preview` |
| NT-02 | 50 | 2.1 Notifications | SMS | Partial | Channel settings: sender, retries, quiet hours, on or off | `src/features/admin/pages/NotificationsAdminPage.tsx`<br>`src/features/admin/components/ChannelSettings.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/admin/notification-channels`; `GET /v1/admin/notification-templates`, `PUT /v1/admin/notification-templates/:id`, `POST /v1/admin/notification-templates/:id/preview` |
| NT-03 | 50 | 2.1 Notifications | in-application | Complete | Notification centre built from live data with settings per user, read state and pop-ups | `src/app/shell/NotificationCenter.tsx` | alerts.test.ts, coverage.spec.ts | Fully Implemented and Tested | None |
| NT-04 | 50 | 2.1 Notifications | voice | Partial | Channel settings: sender, retries, quiet hours, on or off | `src/features/admin/pages/NotificationsAdminPage.tsx`<br>`src/features/admin/components/ChannelSettings.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `/v1/admin/notification-channels`; `GET /v1/admin/notification-templates`, `PUT /v1/admin/notification-templates/:id`, `POST /v1/admin/notification-templates/:id/preview` |
| NT-05 | 50 | 2.1 Notifications | escalation | Partial | Escalation rules: trigger, delay, channel, recipient, repeat | `src/features/admin/notificationConfigs.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/admin/escalation-rules`; `POST /v1/vacancies/:id/escalate` |
| NT-06 | 50 | 2.1 Notifications | delivery status | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/admin/pages/NotificationsAdminPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/admin/notifications`, `POST /v1/admin/notifications/:id/retry` |
| RP-01 | 50 | 2.1 Reporting and audit | operational dashboards | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/reports/pages/ManagerDashboard.tsx`<br>`src/features/dashboards/pages/RoleDashboards.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/reports/dashboard`: crew availability, duty, rest and compliance figures, and daily series |
| RP-02 | 50 | 2.1 Reporting and audit | compliance reports | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/reports/pages/ReportViewPage.tsx` | liveRunner.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/employees/{id}/duty-rest`: compliance `state` and limits |
| RP-03 | 50 | 2.1 Reporting and audit | staffing forecasts | Partial | New Staffing forecast page with filters, chart, table and export | `src/features/reports/pages/StaffingForecastPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/reports/staffing-forecast`; `GET /v1/reports/analytics`, `GET /v1/assignments` |
| RP-04 | 50 | 2.1 Reporting and audit | call logs | Complete | CSV by date range live | `src/features/reports/pages/ReportsPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/reports/call-log.csv` exists, but the backend notes describe it as a placeholder without working logic |
| RP-05 | 50 | 2.1 Reporting and audit | exception reports | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/reports/pages/ReportViewPage.tsx` | liveRunner.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/employees/{id}/duty-rest`: compliance `state` and limits |
| RP-06 | 50 | 2.1 Reporting and audit | historical schedules | Partial | Screens, forms, checks and error states were already in place; kept and re-tested | `src/features/reports/pages/ReportViewPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `GET /v1/assignments`, `POST /v1/reports/query` |
| RP-07 | 50 | 2.1 Reporting and audit | ad hoc exports | Complete | Any table as shown, to CSV, Excel, PDF | `src/components/common/DataTable.tsx` | coverage.spec.ts (page loads, 10 widths) | Fully Implemented and Tested | None |
| RP-08 | 50 | 2.1 Reporting and audit | audit history | Complete | Page text no longer calls the log immutable; only the backend can guarantee that | `src/features/admin/pages/AuditLogPage.tsx` | coverage.spec.ts (page loads, 10 widths) | Fully Implemented and Tested | None |
| CO-01 | 50 | 2.1 Continuity | fallback procedures | Complete | Step-by-step procedures, printable, progress kept; outage log works offline | `src/features/offline/components/Procedures.tsx` | outage.test.ts, flows.spec.ts (offline), coverage.spec.ts | Fully Implemented and Tested | None |
| CO-02 | 50 | 2.1 Continuity | data exports | Complete | Workbook, CSV or printed lists of all permitted data sets, live | `src/features/offline/components/ContinuityExport.tsx` | outage.test.ts, flows.spec.ts (offline), coverage.spec.ts | Fully Implemented and Tested | None |
| CO-03 | 50 | 2.1 Continuity | recovery capabilities | Complete | Duty times logged offline are checked and sent after reconnect; calls tracked; outage closed with a PDF | `src/features/offline/components/OutageLog.tsx` | outage.test.ts, flows.spec.ts (offline), coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/time-records` exists, but the backend notes describe it as a placeholder without working logic |
| OP-01 | 51 | 2.2 Optional modules and expansion | motor coach crew/driver scheduling | Not implemented | Trips with driver, coach and times | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/coach/trips` |
| OP-02 | 51 | 2.2 Optional modules and expansion | calling (motor coach) | Not implemented | Driver calls with answers | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/coach/calls` |
| OP-03 | 51 | 2.2 Optional modules and expansion | route-based operations | Not implemented | Routes with required qualifications | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/coach/routes` |
| OP-04 | 51 | 2.2 Optional modules and expansion | driver-specific qualifications | Not implemented | Driver licences, medicals and qualifications with expiry | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/coach/drivers` |
| OP-05 | 51 | 2.2 Optional modules and expansion | rail safety occurrence | Not implemented | Occurrences reported, reviewed, escalated and closed | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/safety/occurrences` |
| OP-06 | 51 | 2.2 Optional modules and expansion | incident and investigation management | Not implemented | Incidents, investigations and corrective actions | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/safety/incidents`, `/v1/safety/investigations`, `/v1/safety/corrective-actions` |
| OP-07 | 51 | 2.2 Optional modules and expansion | regulatory compliance | Partial | Regulatory module: certificates of employees and the organization | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/regulatory/certificates`; `GET /v1/duty-rest`, `GET /v1/qualification-records` |
| OP-08 | 51 | 2.2 Optional modules and expansion | certification | Partial | Certificates verified, renewed, suspended | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/regulatory/certificates`; `GET /v1/qualification-records`, `GET /v1/qualifications`, `POST /v1/qualification-records/:id/verify` |
| OP-09 | 51 | 2.2 Optional modules and expansion | qualification and expiry tracking | Partial | Expiry highlighting and renewal reminder rules | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/regulatory/certificates`, `/v1/regulatory/reminders`; `GET /v1/qualification-records`, `GET /v1/qualifications`, `POST /v1/qualification-records/:id/verify` |
| OP-10 | 51 | 2.2 Optional modules and expansion | training management: course | Not implemented | Course catalogue and session schedule | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/training/courses`, `/v1/training/sessions` |
| OP-11 | 51 | 2.2 Optional modules and expansion | competency | Not implemented | Competencies per employee; completions and results | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/training/competencies`, `/v1/training/completions` |
| OP-12 | 51 | 2.2 Optional modules and expansion | recurring qualification records | Partial | Recurring requirements by classification | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/training/requirements`; `GET /v1/qualification-records`, `GET /v1/qualifications`, `POST /v1/qualification-records/:id/verify` |
| OP-13 | 51 | 2.2 Optional modules and expansion | scheduling for On-Board Services | Not implemented | Groups and shifts for On-Board Services | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/workforce-groups`, `/v1/workforce-groups/shifts` |
| OP-14 | 51 | 2.2 Optional modules and expansion | Stations | Not implemented | Groups and shifts for Stations | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/workforce-groups`, `/v1/workforce-groups/shifts` |
| OP-15 | 51 | 2.2 Optional modules and expansion | Call Centre | Not implemented | Groups and shifts for the Call Centre | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/workforce-groups`, `/v1/workforce-groups/shifts` |
| OP-16 | 51 | 2.2 Optional modules and expansion | other ONTC workforce groups | Not implemented | Any other group can be added | `src/features/optional/configs.ts`<br>`src/features/optional/pages.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/workforce-groups`, `/v1/workforce-groups/shifts` |
| OP-17 | 51 | 2.2 Optional modules and expansion | advanced workforce planning | Not implemented | Planning scenarios calculated by the backend | `src/features/optional/AnalyticsPage.tsx`<br>`src/features/optional/configs.ts` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/analytics/scenarios` |
| OP-18 | 51 | 2.2 Optional modules and expansion | demand forecasting | Partial | Demand forecast with range | `src/features/optional/AnalyticsPage.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/analytics/demand`; `GET /v1/reports/analytics` |
| OP-19 | 51 | 2.2 Optional modules and expansion | fatigue risk management | Not implemented | Fatigue risk as scored by the backend | `src/features/optional/AnalyticsPage.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/analytics/fatigue` and a fatigue model |
| OP-20 | 51 | 2.2 Optional modules and expansion | analytics | Partial | Expected shortages by terminal and week | `src/features/optional/AnalyticsPage.tsx`<br>`src/features/reports/pages/ManagerDashboard.tsx` | modules.spec.ts, registers.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/analytics/shortages`; `GET /v1/reports/analytics` |
| ID-01 | 51 | 2.3 Identity | Integration with Microsoft Entra ID (Azure AD) for single sign-on | Complete | Real MSAL flow, 14 of 14 tests with a simulated Microsoft | `src/lib/auth/msal.ts`<br>`src/features/auth/pages/LoginPage.tsx` | entra.spec.ts (Microsoft simulated) | Fully Implemented and Tested | None |
| ID-02 | 51 | 2.3 Identity | role-based access | Complete | Six roles: own home page, menus, page and action refusal | `src/app/guards.tsx`<br>`src/lib/auth/permissions.ts` | roles.spec.ts (6 roles), permissions.test.ts | Fully Implemented and Tested | None |
| ID-03 | 51 | 2.3 Identity | Multi-factor authentication must be supported | Not verifiable from the frontend | Sign-in goes through Microsoft, which asks for the second factor; an interaction-required answer restarts sign-in | `src/lib/auth/msal.ts` | entra.spec.ts (Microsoft simulated) | Frontend Complete – Backend Dependency Pending | MFA policy in the ONTC Entra tenant, and a test with a real account |
| IN-01 | 51 | 2.3 Integration | HR | Complete | Managed file interface: employee CSV with checks and exchange history, live | `src/features/integrations/components/FileInterfaces.tsx` | coverage.spec.ts (page loads, 10 widths) | Fully Implemented and Tested | None |
| IN-02 | 51 | 2.3 Integration | time | Complete | Managed file interface: time CSV with checks, retry and problem file, live | `src/features/integrations/components/FileInterfaces.tsx` | timeImport.test.ts, contract.test.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/time-records` exists, but the backend notes describe it as a placeholder without working logic |
| IN-03 | 51 | 2.3 Integration | payroll | Complete | Managed file interface: payroll events previewed, CSV and Excel, live | `src/features/integrations/components/FileInterfaces.tsx` | coverage.spec.ts (page loads, 10 widths) | Fully Implemented and Tested | None |
| IN-04 | 51 | 2.3 Integration | future ERP systems | Not implemented | ERP connector in the hub; sync schedule and manual sync for every connector | `src/features/integrations/pages/IntegrationDetailPage.tsx`<br>`src/features/integrations/components/SyncSchedule.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | ERP connector, `PUT /v1/integrations/:key/schedule`, `POST /v1/integrations/:key/sync` |
| PR-01 | 51 | 2.3 Privacy | configurable retention | Partial | Retention periods can be changed with a reason | `src/features/admin/pages/PrivacyPage.tsx`<br>`src/features/admin/components/PrivacyDialogs.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `PUT /v1/privacy/retention-policies/:id`; `GET /v1/privacy/retention-policies` |
| PR-02 | 51 | 2.3 Privacy | legal hold | Partial | Holds can be released with a reason | `src/features/admin/pages/PrivacyPage.tsx`<br>`src/features/admin/components/PrivacyDialogs.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/privacy/legal-holds/:id/release`; `GET /v1/privacy/legal-holds`, `POST /v1/privacy/legal-holds` |
| PR-03 | 51 | 2.3 Privacy | export | Partial | Requests can be logged by staff and made by employees | `src/features/admin/pages/PrivacyPage.tsx`<br>`src/features/self-service/pages/MyRecords.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/privacy/requests`; `GET /v1/privacy/requests`, `POST /v1/privacy/requests/:id/status` |
| PR-04 | 51 | 2.3 Privacy | access | Partial | Requests can be logged by staff and made by employees | `src/features/admin/pages/PrivacyPage.tsx`<br>`src/features/self-service/pages/MyRecords.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/privacy/requests`; `GET /v1/privacy/requests`, `POST /v1/privacy/requests/:id/status` |
| PR-05 | 51 | 2.3 Privacy | correction | Partial | Requests can be logged by staff and made by employees | `src/features/admin/pages/PrivacyPage.tsx`<br>`src/features/self-service/pages/MyRecords.tsx` | coverage.spec.ts (page loads, 10 widths) | Frontend Complete – Backend Dependency Pending | `POST /v1/privacy/requests`; `GET /v1/privacy/requests`, `POST /v1/privacy/requests/:id/status` |
| PR-06 | 51 | 2.3 Privacy | deletion workflows | Not implemented | Deletion request type for staff and employees | `src/features/admin/components/PrivacyDialogs.tsx`<br>`src/features/self-service/pages/MyRecords.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `POST /v1/privacy/requests`, `/v1/me/privacy-requests`; the deletion itself |
| DV-01 | 51 | 2.3 Accessibility and devices | Responsive browser access and supported mobile options | Complete | 320 to 1920 px and phone tests pass; installable app | `src/app/shell/AppShell.tsx` | coverage.spec.ts (10 widths), mobile.spec.ts, responsive.spec.ts | Fully Implemented and Tested | None |
| DV-02 | 51 | 2.3 Accessibility and devices | User-facing components should conform to WCAG 2.1 Level AA and applicable Ontario accessibility requirements | Not verifiable from the frontend | Contrast faults in the calendar and control room fixed; headings added to full-page errors. All routes scanned for names, duplicate IDs, headings and contrast in light and dark, plus keyboard checks on dialogs | `src/components/common/States.tsx`<br>`src/styles/globals.css` | Accessibility sweep: 148 page views, 0 findings | Frontend Complete – Backend Dependency Pending | Independent WCAG 2.1 AA audit with screen readers |
| DO-01 | 52 | 2.3 Data ownership | complete, usable exports during the term and at termination without proprietary lock-in | Partial | New Data exports page: full export by data set, format and period, with status and download | `src/features/service/DataExportsPage.tsx`<br>`src/features/service/exports.tsx` | modules.spec.ts, coverage.spec.ts | Frontend Complete – Backend Dependency Pending | `/v1/data-exports`; `POST /v1/reports/export`, `GET /v1/assignments`, `GET /v1/attendance` |
| OB-01 | 49 | 1 Background and objectives | automate crew planning, scheduling, calling, assignment and exception management | Partial | Covered by SC, CB and DR items | See the items named | See the items named | Frontend Complete – Backend Dependency Pending | Automation runs in the backend |
| OB-02 | 49 | 1 Background and objectives | monitor cumulative duty and rest limits and provide configurable alerts before limits are exceeded | Partial | Covered by DR-01 to DR-07 | See the items named | See the items named | Frontend Complete – Backend Dependency Pending | Duty and rest limits in the backend answer |
| OB-03 | 49 | 1 Background and objectives | apply configurable calling rules, seniority, qualifications, availability and collective agreement requirements | Partial | Covered by AG-01 to AG-08 | See the items named | See the items named | Frontend Complete – Backend Dependency Pending | Rule engine in the backend |
| OB-04 | 49 | 1 Background and objectives | provide accurate, auditable records and operational reporting | Partial | Covered by RP-01 to RP-08 | See the items named | See the items named | Frontend Complete – Backend Dependency Pending | Audit storage and report data |
| OB-05 | 49 | 1 Background and objectives | integrate with ONTC identity, HR, time, payroll and future ERP environments | Partial | Covered by ID-01 and IN-01 to IN-04 | See the items named | See the items named | Frontend Complete – Backend Dependency Pending | ERP connector; time records stored by the backend |
| OB-06 | 49 | 1 Background and objectives | enable secure access for dispatchers, supervisors, administrators and employees | Complete | Covered by ID-01 and ID-02 | `src/app/guards.tsx` | See the items named | Fully Implemented and Tested | None |
| OB-07 | 49 | 1 Background and objectives | provide a scalable platform that may later support Motor Coach and other ONTC workforce groups | Partial | Optional modules, each with its own switch (OP items) | See the items named | See the items named | Frontend Complete – Backend Dependency Pending | Module endpoints; capacity is a hosting matter |
| AR-01 | 51 | 2.3 Architecture | documented environments, release management, availability commitments (display) | Not implemented | Service information page shows environment, release and availability as the service reports them | `src/features/service/ServiceInfoPage.tsx` | modules.spec.ts, newScreens.test.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/service-info`; the commitments themselves |
| AR-02 | 51 | 2.3 Architecture | Cloud-based software-as-a-service solution; capacity to scale | Not applicable | Hosting | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| DL-01 | 51 | 2.3 Data location | locations where ONTC data, backups and support-access data are stored or processed (display) | Not implemented | Data location table on the Service information page | `src/features/service/ServiceInfoPage.tsx` | modules.spec.ts, newScreens.test.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/service-info`; the disclosure itself |
| DL-02 | 51 | 2.3 Data location | Canadian data residency | Not applicable | Hosting | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| SE-01 | 51 | 2.3 Security | Encryption, vulnerability management, incident response, secure development, tenant segregation, independent assurance | Not applicable | Infrastructure and process; the frontend cannot prove these | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| PR-07 | 51 | 2.3 Privacy | privacy-by-design; completion of ONTC privacy and security assessments | Not applicable | Assessment by ONTC and the vendor | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| DV-03 | 51 | 2.3 Devices | identify required devices, kiosks, telephony, agents, browser versions or local software | Not applicable | Proposal content | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| DO-02 | 52 | 2.3 Data ownership | ONTC will retain ownership of ONTC data | Not applicable | Contract | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| PF-01 | 52 | 2.3 Performance and DR | service availability, support hours, severity levels, response/restoration targets, backup frequency, RPO and RTO (display) | Not implemented | Shown on the Service information page; a missing value reads "Not provided" | `src/features/service/ServiceInfoPage.tsx` | modules.spec.ts, newScreens.test.ts | Frontend Complete – Backend Dependency Pending | `GET /v1/service-info`; the targets themselves |
| PF-02 | 52 | 2.3 Performance and DR | meeting the availability, backup and recovery targets | Not applicable | Hosting | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-01 | 52 | 2.4 Implementation services | project initiation, governance, work plan, risk and status reporting | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-02 | 52 | 2.4 Implementation services | current-state review, requirements validation, fit-gap analysis and solution design | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-03 | 52 | 2.4 Implementation services | data inventory, cleansing, mapping, migration and reconciliation | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-04 | 52 | 2.4 Implementation services | configuration of business rules, boards, assignments, permissions, notifications and reports | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-05 | 52 | 2.4 Implementation services | integration design, development, testing, monitoring and documentation | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-06 | 52 | 2.4 Implementation services | privacy, security and architecture assessment support | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-07 | 52 | 2.4 Implementation services | unit, system, integration, performance, security, user acceptance and production-readiness testing | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-08 | 52 | 2.4 Implementation services | role-based training with reusable materials | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-09 | 52 | 2.4 Implementation services | cutover planning, go-live support, stabilization and knowledge transfer | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-10 | 52 | 2.4 Implementation services | formal acceptance against milestones and criteria | Not applicable | Project service | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| IM-11 | 52 | 2.4 Implementation services | operational by March 31, 2027 | Not applicable | Project schedule | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| SZ-01 | 52 | 2.5 Indicative scale | about 73 crew members, 15 trains and 7 yards | Not applicable | Load is a backend matter. The employee table is unit tested with 73 synthetic crew, 15 trains and 7 yards (DataTable.test.tsx) | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |
| CT-01 | 52 | 3 Contract term and commercial model | five-year term and pricing | Not applicable | Contract | None | None | Non-Frontend Requirement | Evidence from the vendor, hosting or project team |

## Endpoints this work adds to the backend list

They are documented, with fields, in `frontend/MISSING_BACKEND_APIS.md`. A register path stands for four calls: list, create, `PUT /:id` and `POST /:id/status`.

- `/v1/admin/escalation-rules`
- `/v1/admin/notification-channels`
- `/v1/analytics/scenarios`
- `/v1/coach/calls`
- `/v1/coach/drivers`
- `/v1/coach/routes`
- `/v1/coach/trips`
- `/v1/data-exports`
- `/v1/duty-rest/exceptions`
- `/v1/me/availability`
- `/v1/me/privacy-requests`
- `/v1/notices`
- `/v1/operational-events`
- `/v1/regulatory/certificates`
- `/v1/regulatory/reminders`
- `/v1/safety/corrective-actions`
- `/v1/safety/incidents`
- `/v1/safety/investigations`
- `/v1/safety/occurrences`
- `/v1/training/competencies`
- `/v1/training/completions`
- `/v1/training/courses`
- `/v1/training/requirements`
- `/v1/training/sessions`
- `/v1/workforce-groups/shifts`
- `/v1/workforce-groups`
- `GET /v1/analytics/demand`
- `GET /v1/analytics/fatigue`
- `GET /v1/analytics/shortages`
- `GET /v1/assignment-types`
- `GET /v1/employees/:id/duty-rest/history`
- `GET /v1/me/qualifications`
- `GET /v1/operational-events/:id/impact`
- `GET /v1/reports/staffing-forecast`
- `GET /v1/service-info`
- `POST /v1/integrations/:key/sync`
- `POST /v1/leave-requests`
- `POST /v1/privacy/legal-holds/:id/release`
- `POST /v1/privacy/requests`
- `POST /v1/rules/:id/enabled`
- `POST /v1/rules/validate`
- `PUT /v1/integrations/:key/schedule`
- `PUT /v1/privacy/retention-policies/:id`

## Files

All paths are under `frontend/`. Nothing else in the project changed except this file and the final PDF.

### Changed (51)

- `.env.example`
- `.env.example`
- `API_REQUIREMENTS.md`
- `MISSING_BACKEND_APIS.md`
- `ROLE_PERMISSIONS.md`
- `e2e/coverage.spec.ts`
- `e2e/entra.spec.ts`
- `e2e/roles.spec.ts`
- `playwright.config.ts`
- `scripts/run-e2e.mjs`
- `src/app/nav.ts`
- `src/app/routes.tsx`
- `src/app/shell/Breadcrumbs.tsx`
- `src/components/common/States.tsx`
- `src/components/common/StatusBadge.tsx`
- `src/features/admin/api.ts`
- `src/features/admin/pages/AuditLogPage.tsx`
- `src/features/admin/pages/NotificationsAdminPage.tsx`
- `src/features/admin/pages/OrganizationPage.tsx`
- `src/features/admin/pages/PrivacyPage.tsx`
- `src/features/admin/pages/UsersRolesPage.tsx`
- `src/features/bidding/pages/BidCyclePage.tsx`
- `src/features/boards/pages/BoardDetailPage.tsx`
- `src/features/calling/pages/CallDetailPage.tsx`
- `src/features/control-room/pages/ControlRoomPage.tsx`
- `src/features/duty-rest/pages/DutyRestPage.tsx`
- `src/features/duty-rest/pages/EmployeeDutyRestPage.tsx`
- `src/features/employees/pages/EmployeeProfilePage.tsx`
- `src/features/integrations/pages/IntegrationDetailPage.tsx`
- `src/features/leave/api.ts`
- `src/features/leave/pages/LeavePage.tsx`
- `src/features/leave/pages/VacationAdminPage.tsx`
- `src/features/reports/catalog.ts`
- `src/features/reports/pages/ReportViewPage.tsx`
- `src/features/reports/pages/ReportsPage.tsx`
- `src/features/rules/components/Lifecycle.tsx`
- `src/features/rules/pages/RuleDetailPage.tsx`
- `src/features/rules/pages/RuleEditorPage.tsx`
- `src/features/rules/pages/RulesPage.tsx`
- `src/features/scheduling/components/AssignmentDrawer.tsx`
- `src/features/self-service/pages/MyLeave.tsx`
- `src/features/vacancies/pages/VacancyDetailPage.tsx`
- `src/lib/api/endpoints.ts`
- `src/lib/auth/permissions.ts`
- `src/lib/env.ts`
- `src/lib/realtime/index.ts`
- `src/mocks/db.ts`
- `src/mocks/handlers.ts`
- `src/styles/globals.css`
- `src/types/domain.ts`
- `src/vite-env.d.ts`

### Added (41)

- `e2e/modules.spec.ts`
- `src/app/optionalModules.test.tsx`
- `src/features/admin/channels.ts`
- `src/features/admin/components/ChannelSettings.tsx`
- `src/features/admin/components/PrivacyDialogs.tsx`
- `src/features/admin/notificationConfigs.tsx`
- `src/features/duty-rest/components/ConfiguredLimits.tsx`
- `src/features/duty-rest/components/DutyHistory.tsx`
- `src/features/duty-rest/exceptions.ts`
- `src/features/duty-rest/pages/DutyExceptionsPage.tsx`
- `src/features/integrations/components/SyncSchedule.tsx`
- `src/features/leave/allocation.ts`
- `src/features/leave/components/RecordLeaveDialog.tsx`
- `src/features/newScreens.test.ts`
- `src/features/operations/EventImpact.tsx`
- `src/features/operations/OperationsPage.tsx`
- `src/features/operations/config.ts`
- `src/features/optional/AnalyticsPage.tsx`
- `src/features/optional/configs.ts`
- `src/features/optional/pages.tsx`
- `src/features/register/Register.tsx`
- `src/features/register/RegisterForm.tsx`
- `src/features/register/RegisterTabs.tsx`
- `src/features/register/api.ts`
- `src/features/register/model.test.ts`
- `src/features/register/model.ts`
- `src/features/register/registers.test.ts`
- `src/features/register/sources.ts`
- `src/features/register/types.ts`
- `src/features/reports/pages/StaffingForecastPage.tsx`
- `src/features/rules/components/ConflictCheck.tsx`
- `src/features/rules/components/RuleSwitch.tsx`
- `src/features/rules/validation.ts`
- `src/features/self-service/pages/MyRecords.tsx`
- `src/features/self-service/registers.ts`
- `src/features/service/DataExportsPage.tsx`
- `src/features/service/ServiceInfoPage.tsx`
- `src/features/service/downloadUrl.ts`
- `src/features/service/exports.tsx`
- `src/features/service/model.ts`
- `src/mocks/registers.ts`
