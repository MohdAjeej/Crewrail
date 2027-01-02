# Frontend review

P, B, N and O follow RFP_COMPLIANCE_MATRIX.md. Module paths relative to src/features unless rooted at src. External rows indicate owner.

|Requirement|RFP Page|Module|Previous Status|Fix Applied|Final Status|Backend Dependency|
|---|---|---|---|---|---|---|
|1. Employee profile and dated seniority|77|employees|P|No change|P|Persist changes and expose dated history|
|2. Boards, pools, jobs, trains, yards and terminals|77|boards/master-data|P|No change|P|Add board edits, pool and master lists|
|3. Vacancies, replacements and exceptions|77|vacancies|P|No change|P|Enable cancellation, replacement and escalation|
|4. Multi-position collective bids|77|bidding|O|No change|O|Confirm optional allocation criteria|
|5. Automatic and manual calls in eligibility order|78|calling|P|Recheck manual target against current eligible response and gate unsupported modes|P|Confirm employee targeting and advance contract|
|6. Reasoned overrides, approval and audit|78|calling/approvals|P|No change|P|Verify persisted reason, actor and hard stops|
|7. Email, SMS, app or voice|78|admin|O|No change|O|Confirm providers and receipts|
|8. Configurable 24h, 7d and 28d duty windows|78|duty-rest|P|Clear stale projections and validate unique windows and whole minutes|P|Verify stored shifts and effective limits|
|9. Seniority, eligibility, mileage, overtime, leave and order|78|rules|P|No change|P|Validate configured decisions and reconciliation|
|10. Switchable vacation allocation by terminal and seniority|78|leave|O|No change|O|Confirm scope and settings API|
|11. Certification expiry and assignment exclusion|78|qualifications|P|Filter manual list to explicit eligibility|P|Enforce eligibility atomically|
|12. Effective dates and rule versions|79|rules|P|No change|P|Provide revision history and scheduling|
|13. Worked, order, on/off times, attendance, absence and leave|79|attendance/leave|P|No change|P|Connect attendance history and updates|
|14. Availability, vacancies, assignments and exceptions|79|dashboards|P|No change|P|Reconcile figures against records|
|15. Call logs, compliance, forecasts and historical schedules|79|reports|P|No change|P|Supply non-call datasets|
|16. Ad hoc reporting and scheduled exports|79|reports|P|No change|P|Implement saved queries and export jobs|
|17. Role-based interfaces|79|auth|P|Gate Quick View requests and links by permission|P|Verify caller and dispatcher mapping with ONTC|
|18. Schedules, assignments, notices and acknowledgements|79|self-service|P|No change|P|Provide inbox and assignment acknowledgements|
|19. Mobile and browser support|79|app/shell|P|Responsive grids, wrapped controls and scrollable tabs|P|Validate device matrix beyond Chrome|
|20. Training or sandbox|79|mocks|B|No change|B|Provision isolated environment|
|21. Fallback and continuity|80|offline|P|No change|P|Approve manual process and rehearse recovery|
|22. Entra SSO and roles|80|lib/auth|P|No change|P|Exercise tenant MFA, expiry and revocation|
|23. Secure APIs or managed files|80|lib/api|P|No change|P|Verify HTTPS and response schemas|
|24. HR, attendance, leave and payroll exchange|80|integrations|O|No change|O|Agree source formats and owners|
|25. Monitoring, reconciliation, retries and errors|80|integrations|P|No change|P|Provide transaction state and retry controls|
|26. SaaS environments including DR|80|Infrastructure|B|No change|B|Supply environment evidence|
|27. Availability and maintenance windows|80|Service owner|B|No change|B|Agree SLA and notices|
|28. Backups, RPO, RTO and DR exercise|80|Operations|B|No change|B|Run measured restore|
|29. Canadian residency|80|Privacy owner|B|No change|B|Verify locations and support access|
|30. Encryption, isolation and least privilege|80|lib/auth|P|No change|P|Verify server authorization, isolation and keys|
|31. Audit, vulnerability management, penetration test and incidents|81|admin|P|No change|P|Verify immutable logs and independent assurance|
|32. Retention, correction, deletion, access and breaches|81|admin|P|No change|P|Connect privacy cases and holds|
|33. Portability, return and secure destruction|81|Data owner|N|No change|N|Exercise full export and certify deletion|
|34. WCAG 2.1 AA|81|components|P|Responsive layout fixes only|P|Complete keyboard, contrast and assistive technology review|
|35. Governance, risks and status|81|Delivery|N|Implementation gates documented|P|Approve plan and owners|
|36. Inventory, cleansing, migration and reconciliation|81|employees|P|No change|P|Rehearse controlled import and reconciliation|
|37. System, integration, security, performance and acceptance|81|e2e|P|Add route and projection checks, isolate Vite listener|P|Run live suites and obtain acceptance|
|38. Role training and reusable guides|81|Delivery|N|Initial training walkthrough|P|Deliver training and validate competency|
|39. Support channels, severity, response, restoration and escalation|81|Operations|B|No change|B|Agree targets and run escalation exercise|
|40. Motor coach|82|Expansion|O|No change|O|Await scope|
|41. Other workforce|82|Expansion|O|No change|O|Await scope|
|42. Safety investigations|82|Expansion|O|No change|O|Await scope|
|43. Additional regulatory module|82|Expansion|O|No change|O|Await scope|
|44. Training and competency module|82|Expansion|O|No change|O|Await scope|
|45. Advanced fatigue and forecasting|82|Expansion|O|No change|O|Await scope|

## Static screen inventory

Counts reflect direct JSX matches only. Nested actions, shared components and runtime permissions need separate testing. A zero count does not establish absence. Contract gaps are detailed in MISSING_BACKEND_APIS.md.

|Source|Buttons|Forms|Dialogs and sheets|Explicit loading/error references|API availability checks|
|---|---|---|---|---|---|
|src/features/admin/pages/AuditLogPage.tsx|0|0|1|1|0|
|src/features/admin/pages/NotificationsAdminPage.tsx|6|0|0|9|0|
|src/features/admin/pages/OrganizationPage.tsx|2|1|0|6|0|
|src/features/admin/pages/PrivacyPage.tsx|4|0|1|9|0|
|src/features/admin/pages/UsersRolesPage.tsx|7|0|1|11|0|
|src/features/approvals/pages/ApprovalsPage.tsx|0|0|0|13|0|
|src/features/approvals/pages/SupervisorDashboard.tsx|1|0|0|17|0|
|src/features/attendance/pages/AttendancePage.tsx|5|0|0|10|0|
|src/features/auth/pages/LoginPage.tsx|1|0|0|0|0|
|src/features/auth/pages/RailwayArt.tsx|0|0|0|0|0|
|src/features/auth/pages/StatusPages.tsx|3|0|0|0|0|
|src/features/bidding/pages/BidCyclePage.tsx|3|0|0|7|2|
|src/features/bidding/pages/BiddingPage.tsx|3|0|1|4|3|
|src/features/boards/pages/BoardDetailPage.tsx|6|0|0|10|2|
|src/features/boards/pages/BoardsPage.tsx|1|0|0|4|2|
|src/features/calling/pages/CallDetailPage.tsx|2|0|0|6|0|
|src/features/calling/pages/CallingPage.tsx|2|1|0|14|2|
|src/features/control-room/pages/ControlRoomPage.tsx|7|0|1|12|3|
|src/features/dashboards/pages/AdminDashboard.tsx|1|0|0|26|0|
|src/features/dashboards/pages/RoleDashboards.tsx|4|0|0|43|0|
|src/features/duty-rest/pages/DutyRestPage.tsx|1|0|0|13|2|
|src/features/duty-rest/pages/EmployeeDutyRestPage.tsx|3|0|0|8|0|
|src/features/employees/pages/EmployeeProfilePage.tsx|5|0|0|10|0|
|src/features/employees/pages/EmployeesPage.tsx|2|0|0|9|0|
|src/features/integrations/pages/IntegrationDetailPage.tsx|9|0|0|15|0|
|src/features/integrations/pages/IntegrationsPage.tsx|1|0|0|5|0|
|src/features/leave/pages/LeavePage.tsx|2|0|0|11|0|
|src/features/leave/pages/VacationAdminPage.tsx|18|1|2|11|2|
|src/features/master-data/pages/MasterDataPage.tsx|2|0|0|1|2|
|src/features/offline/pages/OfflinePage.tsx|5|0|0|0|0|
|src/features/qualifications/pages/QualificationsPage.tsx|6|1|2|12|4|
|src/features/reports/pages/ManagerDashboard.tsx|1|0|0|13|0|
|src/features/reports/pages/ReportBuilderPage.tsx|5|0|0|5|0|
|src/features/reports/pages/ReportsPage.tsx|2|0|0|2|0|
|src/features/reports/pages/ReportViewPage.tsx|4|0|0|7|0|
|src/features/rules/pages/RuleDetailPage.tsx|5|0|0|10|3|
|src/features/rules/pages/RuleEditorPage.tsx|4|1|0|8|2|
|src/features/rules/pages/RulesPage.tsx|1|0|0|12|0|
|src/features/scheduling/pages/SchedulingPage.tsx|6|0|0|8|2|
|src/features/self-service/pages/MyBids.tsx|6|1|0|4|2|
|src/features/self-service/pages/MyBoard.tsx|0|0|0|4|0|
|src/features/self-service/pages/MyCalls.tsx|2|0|0|4|0|
|src/features/self-service/pages/MyDutyRest.tsx|0|0|0|4|0|
|src/features/self-service/pages/MyHome.tsx|2|0|0|10|0|
|src/features/self-service/pages/MyLeave.tsx|3|1|1|5|0|
|src/features/self-service/pages/MyNotices.tsx|2|1|0|4|2|
|src/features/self-service/pages/MyProfile.tsx|2|0|0|4|0|
|src/features/self-service/pages/MySchedule.tsx|1|0|0|4|0|
|src/features/self-service/pages/MyVacation.tsx|5|0|0|4|0|
|src/features/seniority/pages/SeniorityPage.tsx|7|0|0|7|0|
|src/features/vacancies/pages/VacanciesPage.tsx|1|0|0|1|0|
|src/features/vacancies/pages/VacancyDetailPage.tsx|4|0|0|6|0|

## Coverage and disposition

All 45 Appendix E entries are mapped. Of 35 mandatory and core rows, 28 have partial evidence, six rely on external services or commitments and one lacks a complete data return workflow. Zero rows meet the requested end-to-end definition of complete. An actual frontend completion percentage cannot be calculated from these mixed service and product requirements. The 52 protected route patterns and 52 page source files are distinct inventories. See TEST_REPORT.md for observed behavior.

Open frontend work includes full keyboard and screen-reader review, confirmation and validation checks on every action, valid detail records for all dynamic routes and browser coverage outside Chrome. Scheduling, attendance, manual calling, reports and privacy actions still require service contracts. Do not infer acceptance from a visible screen.
