# CrewRail | Completion and verification

Paths use F = frontend/src/, B = crew-rail backend/crew-rail/crew-rail/, J = B/src/main/java/com/example/crew_rail/. Client references are relative to F and Java references to J. IDs refer to F/lib/api/endpoints.ts. Audit date 2026-12-31. Static findings unless a test is named.

**Not ready for production.** 166 application capabilities, 161 pending end to end and 157 pending on the server. 136 proposed operations lack routes. Another 30 matched operations are placeholders. No live completion percentage can be verified.

| Layer | Full | Partial | Zero | Applicable | Weighted completion |
|---|---|---|---|---|---|
| Frontend | 16 | 149 | 1 | 166 | 54.52% |
| Backend | 9 | 4 | 153 | 166 | 6.63% |
| API integration | 5 | 38 | 123 | 166 | 14.46% |
| Database | 9 | 1 | 153 | 163 | 5.83% |
| End-to-end implementation | 5 | 8 | 153 | 166 | 5.42% |
| Authentication and authorization | 5 | 6 | 1 | 12 | 66.67% |

## Verification

| Check | Result | Evidence and limits |
|---|---|---|
| Frontend unit | 114/114 in 15 files | frontend/package.json npm test (Vitest). Includes client, auth, normalizers, forms and mock report tests. |
| Production build | Passed | tsc -b --force then vite build --configLoader runner with temporary outDir. PWA generated, 148 precache entries. |
| Browser | 37 passed, 1 failed | frontend/scripts/run-e2e.mjs and frontend/playwright.config.ts use MSW. Initial sandbox esbuild run aborted. Chrome rerun failed frontend/e2e/coverage.spec.ts:13 ADMIN protected route layouts. /master overflow 242 at 390, /master/terminals overflow 242 at 390, /boards/BRD-0001 overflow 754 at 390, /seniority overflow 23 at 768, /seniority overflow 393 at 390, /qualifications overflow 372 at 390, /vacation overflow 211 at 390, /admin/users overflow 278 at 390, /admin/privacy overflow 268 at 390 |
| Java build | Package passed with tests skipped | B/pom.xml. Maven using JDK 21 after correcting local Java selection, temporary dependency cache, -DskipTests package. |
| Java test | 1 error in 1 test | B/src/test/java/com/example/crew_rail/CrewRailApplicationTests.java contextLoads. B/target/surefire-reports/com.example.crew_rail.CrewRailApplicationTests.txt shows Hibernate unable to determine dialect without JDBC metadata. Flyway and SQL initialization disabled, DDL validate only, database auto-creation removed for this run. Normal migration startup unverified. |
| MySQL | Access denied (1045) | Local 3306 using B/.env DB_USER and DB_PASSWORD. Read-only schema query could not authenticate. No table contents, applied migrations, writes or restart persistence verified. |
| API | Connection refused | GET /v1/auth/roles and GET /v1/auth/profile on loopback at configured port. No authorized live session. No successful HTTP evidence. No login or /me attempted because AuthController writes audit records. No crew calls, production identity requests or business writes. |

## Why release is blocked

- J/serviceimpl/DutyRestServiceImpl.java returns eligible=true even without records. VacancyServiceImpl.java returns no candidates. Do not rely on either as a dispatch decision.
- J/serviceimpl/CallingServiceImpl.java creates random IDs and returns ASSIGNED on approval without loading an override. The idempotency header does not provide durable retry protection.
- J/serviceimpl/IntegrationServiceImpl.java reports processed rows without persistence. ReportServiceImpl.java returns zero counts and a CSV header. No payroll reconciliation is demonstrated.
- J/serviceimpl/EmployeeServiceImpl.java and OrgServiceImpl.java use system for audit actors. AuditServiceImpl.java uses Map.toString and a raw wrapper. Missing employee and board lookups throw NoSuchElementException. No common exception advice was found to enforce client 404, conflict or validation error shapes.

## Scoring

One unit per distinct action, shared across screens and roles. The ledger joins related browse/detail, settings read/write and permission operations. The same hook used on three dashboards earns one score. Entra sign-in and RBAC are explicit cross-cutting tasks. No extra credit for local screen controls, a Postman example or a success response. Scope is the application backlog including proposed operations, not an estimate of supplier or hosting obligations.

1 = implemented, 0.5 = partial, 0 = missing or placeholder. Client scores assess a source implementation with a live path and no identified client gap, partial for a referenced but gated or mismatched action, zero for no direct consumer. A reference may be a hook only. Backend scores assess the narrow business operation. An actual repository operation earns full credit even if the UI misreads it. Auth flow gaps earn partial credit. Fixed, echo and no-op services earn zero. Database scores require mapped persistence or a query over durable records. Auth uses external identity or token metadata and is excluded from DB. Integration scores full for a matching usable client and implemented handler, half for a wired but incomplete path and zero for an absent side. Combined units earn full only when every member is complete, half for mixed evidence and zero for none. Overall uses the minimum applicable layer per unit. Percent = 100 x (full + partial / 2) / applicable units. Authentication uses the separate control checklist below. These are source estimates, not measured live success rates.

| Auth control | Score | Evidence |
|---|---|---|
| MSAL access token flow | 1 | F/lib/auth/msal.ts and session.ts |
| Issuer validation | 1 | security/SecurityConfig.java ENTRA issuer |
| Audience validation | 0.5 | Conditional on client ID |
| MFA enforcement capability | 0.5 | Optional amr validator. Tenant policy unverified |
| Role and group conversion | 1 | security/EntraJwtAuthenticationConverter.java |
| Protected route guard | 1 | F/app/guards.tsx and routes.tsx |
| Controller authority checks | 1 | controller annotations and authenticated fallback |
| Client and server permission parity | 0.5 | profile.ts and Role.java disagree |
| DEV role contract | 0.5 | ADMIN enum mismatch |
| Employee identity and resource scope | 0.5 | SelfServiceController uses actor. No persisted employee binding verified |
| Independent override approval | 0 | CallingServiceImpl.approve has no prior state check |
| Production mode safeguards | 0.5 | application.yml defaults to dev. Entra explicitly selectable |

## Deduplicated ledger

| Module | Action IDs | Frontend | Backend | Integration | DB | End to end |
|---|---|---|---|---|---|---|
| Auth | auth.devLogin | 0.5 | 0.5 | 0.5 | - | 0.5 |
| Auth | auth.me + auth.roles + rbac | 0.5 | 0.5 | 0.5 | - | 0.5 |
| Session | search.global | 0.5 | 0 | 0 | 0 | 0 |
| Session | notifications.list | 0.5 | 0 | 0 | 0 | 0 |
| Session | notifications.markRead | 0.5 | 0 | 0 | 0 | 0 |
| Session | activity.list | 0.5 | 0 | 0 | 0 | 0 |
| Session | events.stream | 0.5 | 0 | 0 | 0 | 0 |
| Employees | employees.list + employees.get | 0.5 | 1 | 0.5 | 1 | 0.5 |
| Employees | employees.create | 1 | 1 | 1 | 1 | 1 |
| Employees | employees.update | 0.5 | 0 | 0 | 0 | 0 |
| Employees | employees.updateSeniority | 1 | 1 | 1 | 1 | 1 |
| Employees | employees.updateQualifications | 1 | 1 | 1 | 1 | 1 |
| Employees | employees.history | 0.5 | 0 | 0 | 0 | 0 |
| Employees | employees.assignments | 0.5 | 0 | 0 | 0 | 0 |
| Employees | employees.attendance | 0.5 | 0 | 0 | 0 | 0 |
| Employees | employees.leave | 0.5 | 0 | 0 | 0 | 0 |
| Employees | employees.boards | 0.5 | 0 | 0 | 0 | 0 |
| Master data | terminals.list | 1 | 1 | 1 | 1 | 1 |
| Master data | terminals.create | 1 | 1 | 1 | 1 | 1 |
| Master data | terminals.update | 0.5 | 0 | 0 | 0 | 0 |
| Master data | yards.list | 0.5 | 0 | 0 | 0 | 0 |
| Master data | yards.create | 0.5 | 0 | 0 | 0 | 0 |
| Master data | yards.update | 0.5 | 0 | 0 | 0 | 0 |
| Master data | trains.list | 0.5 | 0 | 0 | 0 | 0 |
| Master data | trains.create | 0.5 | 0 | 0 | 0 | 0 |
| Master data | trains.update | 0.5 | 0 | 0 | 0 | 0 |
| Master data | jobs.list | 0.5 | 0 | 0 | 0 | 0 |
| Master data | jobs.create | 0.5 | 0 | 0 | 0 | 0 |
| Master data | jobs.update | 0.5 | 0 | 0 | 0 | 0 |
| Master data | positions.list | 0.5 | 0 | 0 | 0 | 0 |
| Master data | positions.create | 0.5 | 0 | 0 | 0 | 0 |
| Master data | positions.update | 0.5 | 0 | 0 | 0 | 0 |
| Master data | assignmentTypes.list | 0.5 | 0 | 0 | 0 | 0 |
| Master data | assignmentTypes.create | 0.5 | 0 | 0 | 0 | 0 |
| Master data | assignmentTypes.update | 0.5 | 0 | 0 | 0 | 0 |
| Crew boards | boards.list + boards.get | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| Crew boards | boards.create | 0.5 | 1 | 0.5 | 1 | 0.5 |
| Crew boards | boards.update | 0.5 | 0 | 0 | 0 | 0 |
| Crew boards | boards.addMember | 0.5 | 1 | 0.5 | 1 | 0.5 |
| Crew boards | boards.removeMember | 0.5 | 0 | 0 | 0 | 0 |
| Crew boards | boards.history | 0.5 | 0 | 0 | 0 | 0 |
| Crew boards | boards.snapshot | 0.5 | 0 | 0 | 0 | 0 |
| Seniority | seniority.roster | 0.5 | 0 | 0 | 0 | 0 |
| Seniority | seniority.districts | 0.5 | 0 | 0 | 0 | 0 |
| Seniority | seniority.tieBreakers + seniority.updateTieBreakers | 0.5 | 0 | 0 | 0 | 0 |
| Qualifications | qualifications.catalogue | 0.5 | 0 | 0 | 0 | 0 |
| Qualifications | qualifications.createDef | 0.5 | 0 | 0 | 0 | 0 |
| Qualifications | qualifications.records | 0.5 | 0 | 0 | 0 | 0 |
| Qualifications | qualifications.uploadEvidence | 0.5 | 0 | 0 | 0 | 0 |
| Qualifications | qualifications.verify | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.list | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.create | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.update | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.cancel | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.validate | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.replacement | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.templates | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.createTemplate | 0.5 | 0 | 0 | 0 | 0 |
| Scheduling | schedule.applyTemplate | 0.5 | 0 | 0 | 0 | 0 |
| Vacancies | vacancies.listOpen | 1 | 0 | 0.5 | 0 | 0 |
| Vacancies | vacancies.create | 1 | 0 | 0.5 | 0 | 0 |
| Vacancies | vacancies.eligibleCrew | 0.5 | 0 | 0.5 | 0 | 0 |
| Vacancies | vacancies.all + vacancies.get | 0.5 | 0 | 0 | 0 | 0 |
| Vacancies | vacancies.history | 0.5 | 0 | 0 | 0 | 0 |
| Vacancies | vacancies.cancel | 0.5 | 0 | 0 | 0 | 0 |
| Vacancies | vacancies.escalate | 0.5 | 0 | 0 | 0 | 0 |
| Calling | calls.start | 0.5 | 0 | 0.5 | 0 | 0 |
| Calling | calls.get + calls.list | 0.5 | 0 | 0.5 | 0 | 0 |
| Calling | calls.recordOutcome | 1 | 0 | 0.5 | 0 | 0 |
| Calling | calls.requestOverride | 0.5 | 0 | 0.5 | 0 | 0 |
| Calling | calls.approveOverride | 0.5 | 0 | 0.5 | 0 | 0 |
| Calling | calls.cancel | 0.5 | 0 | 0 | 0 | 0 |
| Calling | calls.overrides | 0.5 | 0 | 0 | 0 | 0 |
| Calling | calls.advance | 0.5 | 0 | 0 | 0 | 0 |
| Duty & rest | dutyRest.recordTime | 0.5 | 0 | 0.5 | 0 | 0 |
| Duty & rest | dutyRest.status | 0.5 | 0 | 0.5 | 0 | 0 |
| Duty & rest | dutyRest.projection | 0.5 | 0 | 0.5 | 0 | 0 |
| Duty & rest | dutyRest.overview | 0.5 | 0 | 0 | 0 | 0 |
| Rules | rules.active | 1 | 0 | 0.5 | 0 | 0 |
| Rules | rules.draft | 1 | 0 | 0.5 | 0 | 0 |
| Rules | rules.simulate | 1 | 0 | 0.5 | 0 | 0 |
| Rules | rules.approve | 0.5 | 0 | 0.5 | 0 | 0 |
| Rules | rules.all + rules.get | 0.5 | 0 | 0 | 0 | 0 |
| Rules | rules.update | 0.5 | 0 | 0 | 0 | 0 |
| Rules | rules.versions | 0.5 | 0 | 0 | 0 | 0 |
| Rules | rules.schedule | 0.5 | 0 | 0 | 0 | 0 |
| Rules | rules.schema | 0.5 | 0 | 0 | 0 | 0 |
| Leave | leave.pending | 1 | 0 | 0.5 | 0 | 0 |
| Leave | leave.decide | 0.5 | 0 | 0.5 | 0 | 0 |
| Leave | leave.history | 0.5 | 0 | 0 | 0 | 0 |
| Leave | leave.calendar | 0.5 | 0 | 0 | 0 | 0 |
| Leave | leave.availability | 0.5 | 0 | 0 | 0 | 0 |
| Vacation | vacation.previewRun | 1 | 0 | 0.5 | 0 | 0 |
| Vacation | vacation.publishRun | 0.5 | 0 | 0.5 | 0 | 0 |
| Vacation | vacation.runs | 0.5 | 0 | 0 | 0 | 0 |
| Vacation | vacation.reverse | 0.5 | 0 | 0 | 0 | 0 |
| Vacation | vacation.allocate | 0.5 | 0 | 0 | 0 | 0 |
| Vacation | vacation.settings + vacation.updateSettings | 0.5 | 0 | 0 | 0 | 0 |
| Vacation | vacation.preferences | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | attendance.list | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | attendance.manual | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | attendance.corrections | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | attendance.requestCorrection | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | attendance.decide | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | mileage.list | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | overtime.list | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | equalization.summary | 0.5 | 0 | 0 | 0 | 0 |
| Attendance | payroll.export | 0.5 | 0 | 0.5 | 0 | 0 |
| Attendance | payroll.batches | 0.5 | 0 | 0 | 0 | 0 |
| Bidding | bidding.open | 1 | 0 | 0.5 | 0 | 0 |
| Bidding | bidding.preview | 0.5 | 0 | 0.5 | 0 | 0 |
| Bidding | bidding.publish | 0.5 | 0 | 0.5 | 0 | 0 |
| Bidding | bidding.cycles + bidding.get | 0.5 | 0 | 0 | 0 | 0 |
| Bidding | bidding.bids | 0.5 | 0 | 0 | 0 | 0 |
| Bidding | bidding.awards | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.schedule | 0.5 | 0 | 0.5 | 0 | 0 |
| Self-service | me.requestLeave | 1 | 0 | 0.5 | 0 | 0 |
| Self-service | me.submitBid | 0.5 | 0 | 0.5 | 0 | 0 |
| Self-service | me.ackNotice | 0.5 | 0 | 0.5 | 0 | 0 |
| Self-service | me.leaveRequests | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.cancelLeave | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.balances | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.notices | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.profile | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.updateContact | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.dutyRest | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.board | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.calls | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.respondCall | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.bids | 0.5 | 0 | 0 | 0 | 0 |
| Self-service | me.vacationPrefs + me.updateVacationPrefs | 0.5 | 0 | 0 | 0 | 0 |
| Approvals | approvals.list | 0.5 | 0 | 0 | 0 | 0 |
| Approvals | approvals.decide | 0.5 | 0 | 0 | 0 | 0 |
| Reports | reports.dashboard | 0.5 | 0 | 0.5 | 0 | 0 |
| Reports | reports.callLogCsv | 0.5 | 0 | 0.5 | 0 | 0 |
| Reports | reports.analytics | 0.5 | 0 | 0 | 0 | 0 |
| Reports | reports.run | 0.5 | 0 | 0 | 0 | 0 |
| Reports | reports.saved + reports.save | 0.5 | 0 | 0 | 0 | 0 |
| Reports | reports.export | 0 | 0 | 0 | 0 | 0 |
| Audit | audit.search | 0.5 | 1 | 0.5 | 1 | 0.5 |
| Administration | admin.users | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.updateUser | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.inviteUser | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.roles + admin.permissions | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.updateRole | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.settings + admin.updateSettings | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.templates | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.updateTemplate | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.previewTemplate | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.notificationLog | 0.5 | 0 | 0 | 0 | 0 |
| Administration | admin.retryNotification | 0.5 | 0 | 0 | 0 | 0 |
| Privacy | privacy.retention | 0.5 | 0 | 0 | 0 | 0 |
| Privacy | privacy.holds | 0.5 | 0 | 0 | 0 | 0 |
| Privacy | privacy.createHold | 0.5 | 0 | 0 | 0 | 0 |
| Privacy | privacy.requests | 0.5 | 0 | 0 | 0 | 0 |
| Privacy | privacy.updateRequest | 0.5 | 0 | 0 | 0 | 0 |
| Offline | offline.outageReport | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integration.bulkEmployees | 0.5 | 0 | 0.5 | 0 | 0 |
| Integrations | integrations.list + integrations.runs | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integrations.updateConfig | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integrations.mappings + integrations.updateMappings | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integrations.test | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integrations.failed | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integrations.retry | 0.5 | 0 | 0 | 0 | 0 |
| Integrations | integrations.reconciliation | 0.5 | 0 | 0 | 0 | 0 |
| Auth | entra | 1 | 0.5 | 0.5 | - | 0.5 |

## Persistence evidence

B/src/main/resources/db/migration/V1__employee.sql defines employees. V2__org.sql adds terminals, boards and ordered members with foreign keys and uniqueness. V3__employee_details.sql adds current seniority, active flag and qualification codes. V4__audit.sql adds the audit table and indexes. No dated roster, qualification expiry, duty, calling, award or leave history appears in these migrations.

| Java file | Declaration and mapping evidence |
|---|---|
| entity/AuditEventEntity.java | @Table(name = "audit_event") public class AuditEventEntity { @Column(name = "occurred_at", nullable = false) @Column(name = "actor_id", nullable = false) @Column(name = "employee_id") @Column(name = "event_type", nullable = false) @Column(name = "details_json", columnDefinition = "TEXT") |
| entity/BoardEntity.java | @Table(name = "board") public class BoardEntity { @Column(nullable = false) @Column(name = "terminal_id", nullable = false) @Column(nullable = false) @Version @Column(nullable = false) @CollectionTable(name = "board_member", joinColumns = @JoinColumn(name = "board_id")) @OrderColumn(name = "position") @Column(name = "employee_id", nullable = false) |
| entity/EmployeeEntity.java | @Table(name = "employee") public class EmployeeEntity { @Column(nullable = false, unique = true) @Column(nullable = false) @Column(nullable = false) @Column(name = "seniority_date") @Column(name = "seniority_rank") @Column(nullable = false) @CollectionTable( @Column(name = "code", nullable = false) |
| entity/Ordering.java | public enum Ordering { |
| entity/TerminalEntity.java | @Table(name = "terminal") public class TerminalEntity { @Column(nullable = false, unique = true) @Column(nullable = false) |
| repository/AuditEventRepository.java | public interface AuditEventRepository extends JpaRepository<AuditEventEntity, UUID> { @Query( |
| repository/BoardRepository.java | public interface BoardRepository extends JpaRepository<BoardEntity, UUID> {} |
| repository/EmployeeRepository.java | public interface EmployeeRepository extends JpaRepository<EmployeeEntity, UUID> {} |
| repository/TerminalRepository.java | public interface TerminalRepository extends JpaRepository<TerminalEntity, UUID> {} |

