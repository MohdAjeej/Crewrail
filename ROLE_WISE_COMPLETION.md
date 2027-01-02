# CrewRail | Role coverage

Paths use F = frontend/src/, B = crew-rail backend/crew-rail/crew-rail/, J = B/src/main/java/com/example/crew_rail/. Client references are relative to F and Java references to J. IDs refer to F/lib/api/endpoints.ts. Audit date 2026-12-31. Static findings unless a test is named.

Scope follows ROLE_PERMISSIONS in F/lib/auth/permissions.ts plus public and authenticated operations. ADMIN represents System Administrator, DISPATCHER Crew Caller and EMPLOYEE Railway Employee. Compare J/security/Role.java and method guards. This is intended UI scope, not a test of actual menu visibility. Role totals overlap. A missing server grant or ADMIN dev-login mismatch zeros that role member for delivery. A guard conflict on a stub remains a zero. See BACKEND_COMPLETION_REPORT.md for aggregation.

| Role | Required | Backend full | Partial | Zero | Integrated full | Integrated partial | Backend % | UI permits but backend grant absent |
|---|---|---|---|---|---|---|---|---|
| ADMIN | 150 | 9 | 3 | 138 | 5 | 33 | 7.00% | - |
| DISPATCHER | 57 | 2 | 4 | 51 | 1 | 16 | 7.02% | leave.pending |
| SCHEDULER | 87 | 5 | 4 | 78 | 2 | 16 | 8.05% | leave.pending |
| SUPERVISOR | 75 | 1 | 4 | 70 | 0 | 15 | 4.00% | rules.active, rules.simulate, rules.approve, vacation.previewRun, vacation.publishRun, bidding.publish, audit.search |
| MANAGER | 67 | 2 | 4 | 61 | 0 | 10 | 5.97% | vacancies.listOpen, vacancies.eligibleCrew, calls.get, rules.active, rules.approve, leave.pending, payroll.export, bidding.publish |
| EMPLOYEE | 23 | 0 | 3 | 20 | 0 | 7 | 6.52% | - |

## ADMIN

| Functionality IDs | Backend | Integration |
|---|---|---|
| auth.devLogin | 0 | 0 |
| auth.me + auth.roles + rbac | 0.5 | 0.5 |
| search.global | 0 | 0 |
| notifications.list | 0 | 0 |
| notifications.markRead | 0 | 0 |
| activity.list | 0 | 0 |
| events.stream | 0 | 0 |
| employees.list + employees.get | 1 | 0.5 |
| employees.create | 1 | 1 |
| employees.update | 0 | 0 |
| employees.updateSeniority | 1 | 1 |
| employees.updateQualifications | 1 | 1 |
| employees.history | 0 | 0 |
| employees.assignments | 0 | 0 |
| employees.attendance | 0 | 0 |
| employees.leave | 0 | 0 |
| employees.boards | 0 | 0 |
| terminals.list | 1 | 1 |
| terminals.create | 1 | 1 |
| terminals.update | 0 | 0 |
| yards.list | 0 | 0 |
| yards.create | 0 | 0 |
| yards.update | 0 | 0 |
| trains.list | 0 | 0 |
| trains.create | 0 | 0 |
| trains.update | 0 | 0 |
| jobs.list | 0 | 0 |
| jobs.create | 0 | 0 |
| jobs.update | 0 | 0 |
| positions.list | 0 | 0 |
| positions.create | 0 | 0 |
| positions.update | 0 | 0 |
| assignmentTypes.list | 0 | 0 |
| assignmentTypes.create | 0 | 0 |
| assignmentTypes.update | 0 | 0 |
| boards.list + boards.get | 0.5 | 0.5 |
| boards.create | 1 | 0.5 |
| boards.update | 0 | 0 |
| boards.addMember | 1 | 0.5 |
| boards.removeMember | 0 | 0 |
| boards.history | 0 | 0 |
| boards.snapshot | 0 | 0 |
| seniority.roster | 0 | 0 |
| seniority.districts | 0 | 0 |
| seniority.tieBreakers + seniority.updateTieBreakers | 0 | 0 |
| qualifications.catalogue | 0 | 0 |
| qualifications.createDef | 0 | 0 |
| qualifications.records | 0 | 0 |
| qualifications.uploadEvidence | 0 | 0 |
| qualifications.verify | 0 | 0 |
| schedule.list | 0 | 0 |
| schedule.create | 0 | 0 |
| schedule.update | 0 | 0 |
| schedule.cancel | 0 | 0 |
| schedule.validate | 0 | 0 |
| schedule.replacement | 0 | 0 |
| schedule.templates | 0 | 0 |
| schedule.createTemplate | 0 | 0 |
| schedule.applyTemplate | 0 | 0 |
| vacancies.listOpen | 0 | 0.5 |
| vacancies.create | 0 | 0.5 |
| vacancies.eligibleCrew | 0 | 0.5 |
| vacancies.all + vacancies.get | 0 | 0 |
| vacancies.history | 0 | 0 |
| vacancies.cancel | 0 | 0 |
| vacancies.escalate | 0 | 0 |
| calls.start | 0 | 0.5 |
| calls.get + calls.list | 0 | 0.5 |
| calls.recordOutcome | 0 | 0.5 |
| calls.requestOverride | 0 | 0.5 |
| calls.approveOverride | 0 | 0.5 |
| calls.cancel | 0 | 0 |
| calls.overrides | 0 | 0 |
| calls.advance | 0 | 0 |
| dutyRest.recordTime | 0 | 0.5 |
| dutyRest.status | 0 | 0.5 |
| dutyRest.projection | 0 | 0.5 |
| dutyRest.overview | 0 | 0 |
| rules.active | 0 | 0.5 |
| rules.draft | 0 | 0.5 |
| rules.simulate | 0 | 0.5 |
| rules.approve | 0 | 0.5 |
| rules.all + rules.get | 0 | 0 |
| rules.update | 0 | 0 |
| rules.versions | 0 | 0 |
| rules.schedule | 0 | 0 |
| rules.schema | 0 | 0 |
| leave.pending | 0 | 0.5 |
| leave.decide | 0 | 0.5 |
| leave.history | 0 | 0 |
| leave.calendar | 0 | 0 |
| leave.availability | 0 | 0 |
| vacation.previewRun | 0 | 0.5 |
| vacation.publishRun | 0 | 0.5 |
| vacation.runs | 0 | 0 |
| vacation.reverse | 0 | 0 |
| vacation.allocate | 0 | 0 |
| vacation.settings + vacation.updateSettings | 0 | 0 |
| vacation.preferences | 0 | 0 |
| attendance.list | 0 | 0 |
| attendance.manual | 0 | 0 |
| attendance.corrections | 0 | 0 |
| attendance.requestCorrection | 0 | 0 |
| attendance.decide | 0 | 0 |
| mileage.list | 0 | 0 |
| overtime.list | 0 | 0 |
| equalization.summary | 0 | 0 |
| payroll.export | 0 | 0.5 |
| payroll.batches | 0 | 0 |
| bidding.open | 0 | 0.5 |
| bidding.preview | 0 | 0.5 |
| bidding.publish | 0 | 0.5 |
| bidding.cycles + bidding.get | 0 | 0 |
| bidding.bids | 0 | 0 |
| bidding.awards | 0 | 0 |
| approvals.list | 0 | 0 |
| approvals.decide | 0 | 0 |
| reports.dashboard | 0 | 0.5 |
| reports.callLogCsv | 0 | 0.5 |
| reports.analytics | 0 | 0 |
| reports.run | 0 | 0 |
| reports.saved + reports.save | 0 | 0 |
| reports.export | 0 | 0 |
| audit.search | 1 | 0.5 |
| admin.users | 0 | 0 |
| admin.updateUser | 0 | 0 |
| admin.inviteUser | 0 | 0 |
| admin.roles + admin.permissions | 0 | 0 |
| admin.updateRole | 0 | 0 |
| admin.settings + admin.updateSettings | 0 | 0 |
| admin.templates | 0 | 0 |
| admin.updateTemplate | 0 | 0 |
| admin.previewTemplate | 0 | 0 |
| admin.notificationLog | 0 | 0 |
| admin.retryNotification | 0 | 0 |
| privacy.retention | 0 | 0 |
| privacy.holds | 0 | 0 |
| privacy.createHold | 0 | 0 |
| privacy.requests | 0 | 0 |
| privacy.updateRequest | 0 | 0 |
| offline.outageReport | 0 | 0 |
| integration.bulkEmployees | 0 | 0.5 |
| integrations.list + integrations.runs | 0 | 0 |
| integrations.updateConfig | 0 | 0 |
| integrations.mappings + integrations.updateMappings | 0 | 0 |
| integrations.test | 0 | 0 |
| integrations.failed | 0 | 0 |
| integrations.retry | 0 | 0 |
| integrations.reconciliation | 0 | 0 |
| entra | 0.5 | 0.5 |

## DISPATCHER

| Functionality IDs | Backend | Integration |
|---|---|---|
| auth.devLogin | 0.5 | 0.5 |
| auth.me + auth.roles + rbac | 0.5 | 0.5 |
| search.global | 0 | 0 |
| notifications.list | 0 | 0 |
| notifications.markRead | 0 | 0 |
| activity.list | 0 | 0 |
| events.stream | 0 | 0 |
| employees.list + employees.get | 1 | 0.5 |
| employees.history | 0 | 0 |
| employees.assignments | 0 | 0 |
| employees.leave | 0 | 0 |
| employees.boards | 0 | 0 |
| terminals.list | 1 | 1 |
| yards.list | 0 | 0 |
| trains.list | 0 | 0 |
| jobs.list | 0 | 0 |
| positions.list | 0 | 0 |
| assignmentTypes.list | 0 | 0 |
| boards.list + boards.get | 0.5 | 0.5 |
| boards.history | 0 | 0 |
| boards.snapshot | 0 | 0 |
| seniority.roster | 0 | 0 |
| seniority.districts | 0 | 0 |
| seniority.tieBreakers | 0 | 0 |
| qualifications.catalogue | 0 | 0 |
| qualifications.records | 0 | 0 |
| schedule.list | 0 | 0 |
| schedule.validate | 0 | 0 |
| schedule.templates | 0 | 0 |
| vacancies.listOpen | 0 | 0.5 |
| vacancies.create | 0 | 0.5 |
| vacancies.eligibleCrew | 0 | 0.5 |
| vacancies.all + vacancies.get | 0 | 0 |
| vacancies.history | 0 | 0 |
| vacancies.cancel | 0 | 0 |
| vacancies.escalate | 0 | 0 |
| calls.start | 0 | 0.5 |
| calls.get + calls.list | 0 | 0.5 |
| calls.recordOutcome | 0 | 0.5 |
| calls.requestOverride | 0 | 0.5 |
| calls.cancel | 0 | 0 |
| calls.overrides | 0 | 0 |
| calls.advance | 0 | 0 |
| dutyRest.recordTime | 0 | 0.5 |
| dutyRest.status | 0 | 0.5 |
| dutyRest.projection | 0 | 0.5 |
| dutyRest.overview | 0 | 0 |
| leave.pending | 0 | 0 |
| leave.history | 0 | 0 |
| leave.calendar | 0 | 0 |
| leave.availability | 0 | 0 |
| reports.dashboard | 0 | 0.5 |
| reports.analytics | 0 | 0 |
| reports.run | 0 | 0 |
| reports.saved | 0 | 0 |
| offline.outageReport | 0 | 0 |
| entra | 0.5 | 0.5 |

## SCHEDULER

| Functionality IDs | Backend | Integration |
|---|---|---|
| auth.devLogin | 0.5 | 0.5 |
| auth.me + auth.roles + rbac | 0.5 | 0.5 |
| search.global | 0 | 0 |
| notifications.list | 0 | 0 |
| notifications.markRead | 0 | 0 |
| activity.list | 0 | 0 |
| events.stream | 0 | 0 |
| employees.list + employees.get | 1 | 0.5 |
| employees.history | 0 | 0 |
| employees.assignments | 0 | 0 |
| employees.attendance | 0 | 0 |
| employees.leave | 0 | 0 |
| employees.boards | 0 | 0 |
| terminals.list | 1 | 1 |
| terminals.create | 1 | 1 |
| terminals.update | 0 | 0 |
| yards.list | 0 | 0 |
| yards.create | 0 | 0 |
| yards.update | 0 | 0 |
| trains.list | 0 | 0 |
| trains.create | 0 | 0 |
| trains.update | 0 | 0 |
| jobs.list | 0 | 0 |
| jobs.create | 0 | 0 |
| jobs.update | 0 | 0 |
| positions.list | 0 | 0 |
| positions.create | 0 | 0 |
| positions.update | 0 | 0 |
| assignmentTypes.list | 0 | 0 |
| assignmentTypes.create | 0 | 0 |
| assignmentTypes.update | 0 | 0 |
| boards.list + boards.get | 0.5 | 0.5 |
| boards.create | 1 | 0.5 |
| boards.update | 0 | 0 |
| boards.addMember | 1 | 0.5 |
| boards.removeMember | 0 | 0 |
| boards.history | 0 | 0 |
| boards.snapshot | 0 | 0 |
| seniority.roster | 0 | 0 |
| seniority.districts | 0 | 0 |
| seniority.tieBreakers | 0 | 0 |
| qualifications.catalogue | 0 | 0 |
| qualifications.records | 0 | 0 |
| schedule.list | 0 | 0 |
| schedule.create | 0 | 0 |
| schedule.update | 0 | 0 |
| schedule.cancel | 0 | 0 |
| schedule.validate | 0 | 0 |
| schedule.replacement | 0 | 0 |
| schedule.templates | 0 | 0 |
| schedule.createTemplate | 0 | 0 |
| schedule.applyTemplate | 0 | 0 |
| vacancies.listOpen | 0 | 0.5 |
| vacancies.create | 0 | 0.5 |
| vacancies.eligibleCrew | 0 | 0.5 |
| vacancies.all + vacancies.get | 0 | 0 |
| vacancies.history | 0 | 0 |
| vacancies.cancel | 0 | 0 |
| vacancies.escalate | 0 | 0 |
| dutyRest.status | 0 | 0.5 |
| dutyRest.projection | 0 | 0.5 |
| dutyRest.overview | 0 | 0 |
| leave.pending | 0 | 0 |
| leave.history | 0 | 0 |
| leave.calendar | 0 | 0 |
| leave.availability | 0 | 0 |
| vacation.previewRun | 0 | 0.5 |
| vacation.runs | 0 | 0 |
| vacation.allocate | 0 | 0 |
| vacation.settings + vacation.updateSettings | 0 | 0 |
| vacation.preferences | 0 | 0 |
| attendance.list | 0 | 0 |
| attendance.corrections | 0 | 0 |
| mileage.list | 0 | 0 |
| overtime.list | 0 | 0 |
| equalization.summary | 0 | 0 |
| bidding.open | 0 | 0.5 |
| bidding.preview | 0 | 0.5 |
| bidding.cycles + bidding.get | 0 | 0 |
| bidding.bids | 0 | 0 |
| bidding.awards | 0 | 0 |
| reports.dashboard | 0 | 0.5 |
| reports.analytics | 0 | 0 |
| reports.run | 0 | 0 |
| reports.saved | 0 | 0 |
| offline.outageReport | 0 | 0 |
| entra | 0.5 | 0.5 |

## SUPERVISOR

| Functionality IDs | Backend | Integration |
|---|---|---|
| auth.devLogin | 0.5 | 0.5 |
| auth.me + auth.roles + rbac | 0.5 | 0.5 |
| search.global | 0 | 0 |
| notifications.list | 0 | 0 |
| notifications.markRead | 0 | 0 |
| activity.list | 0 | 0 |
| events.stream | 0 | 0 |
| employees.list + employees.get | 1 | 0.5 |
| employees.history | 0 | 0 |
| employees.assignments | 0 | 0 |
| employees.attendance | 0 | 0 |
| employees.leave | 0 | 0 |
| employees.boards | 0 | 0 |
| boards.list + boards.get | 0.5 | 0.5 |
| boards.history | 0 | 0 |
| boards.snapshot | 0 | 0 |
| seniority.roster | 0 | 0 |
| seniority.districts | 0 | 0 |
| seniority.tieBreakers | 0 | 0 |
| qualifications.catalogue | 0 | 0 |
| qualifications.records | 0 | 0 |
| qualifications.verify | 0 | 0 |
| schedule.list | 0 | 0 |
| schedule.validate | 0 | 0 |
| schedule.templates | 0 | 0 |
| vacancies.listOpen | 0 | 0.5 |
| vacancies.create | 0 | 0.5 |
| vacancies.eligibleCrew | 0 | 0.5 |
| vacancies.all + vacancies.get | 0 | 0 |
| vacancies.history | 0 | 0 |
| vacancies.cancel | 0 | 0 |
| vacancies.escalate | 0 | 0 |
| calls.get + calls.list | 0 | 0.5 |
| calls.approveOverride | 0 | 0.5 |
| calls.overrides | 0 | 0 |
| dutyRest.status | 0 | 0.5 |
| dutyRest.projection | 0 | 0.5 |
| dutyRest.overview | 0 | 0 |
| rules.active | 0 | 0 |
| rules.simulate | 0 | 0 |
| rules.approve | 0 | 0 |
| rules.all + rules.get | 0 | 0 |
| rules.versions | 0 | 0 |
| rules.schedule | 0 | 0 |
| rules.schema | 0 | 0 |
| leave.pending | 0 | 0.5 |
| leave.decide | 0 | 0.5 |
| leave.history | 0 | 0 |
| leave.calendar | 0 | 0 |
| leave.availability | 0 | 0 |
| vacation.previewRun | 0 | 0 |
| vacation.publishRun | 0 | 0 |
| vacation.runs | 0 | 0 |
| vacation.reverse | 0 | 0 |
| vacation.allocate | 0 | 0 |
| vacation.settings + vacation.updateSettings | 0 | 0 |
| vacation.preferences | 0 | 0 |
| attendance.list | 0 | 0 |
| attendance.corrections | 0 | 0 |
| attendance.decide | 0 | 0 |
| mileage.list | 0 | 0 |
| overtime.list | 0 | 0 |
| equalization.summary | 0 | 0 |
| bidding.publish | 0 | 0 |
| bidding.cycles + bidding.get | 0 | 0 |
| bidding.awards | 0 | 0 |
| approvals.list | 0 | 0 |
| approvals.decide | 0 | 0 |
| reports.dashboard | 0 | 0.5 |
| reports.analytics | 0 | 0 |
| reports.run | 0 | 0 |
| reports.saved | 0 | 0 |
| audit.search | 0 | 0 |
| offline.outageReport | 0 | 0 |
| entra | 0.5 | 0.5 |

## MANAGER

| Functionality IDs | Backend | Integration |
|---|---|---|
| auth.devLogin | 0.5 | 0.5 |
| auth.me + auth.roles + rbac | 0.5 | 0.5 |
| search.global | 0 | 0 |
| notifications.list | 0 | 0 |
| notifications.markRead | 0 | 0 |
| activity.list | 0 | 0 |
| events.stream | 0 | 0 |
| employees.list + employees.get | 1 | 0.5 |
| employees.history | 0 | 0 |
| employees.assignments | 0 | 0 |
| employees.attendance | 0 | 0 |
| employees.leave | 0 | 0 |
| employees.boards | 0 | 0 |
| boards.list + boards.get | 0.5 | 0.5 |
| boards.history | 0 | 0 |
| boards.snapshot | 0 | 0 |
| seniority.roster | 0 | 0 |
| seniority.districts | 0 | 0 |
| seniority.tieBreakers | 0 | 0 |
| qualifications.catalogue | 0 | 0 |
| qualifications.records | 0 | 0 |
| schedule.list | 0 | 0 |
| schedule.validate | 0 | 0 |
| schedule.templates | 0 | 0 |
| vacancies.listOpen | 0 | 0 |
| vacancies.eligibleCrew | 0 | 0 |
| vacancies.all + vacancies.get | 0 | 0 |
| vacancies.history | 0 | 0 |
| calls.get + calls.list | 0 | 0 |
| calls.overrides | 0 | 0 |
| dutyRest.status | 0 | 0.5 |
| dutyRest.projection | 0 | 0.5 |
| dutyRest.overview | 0 | 0 |
| rules.active | 0 | 0 |
| rules.approve | 0 | 0 |
| rules.all + rules.get | 0 | 0 |
| rules.versions | 0 | 0 |
| rules.schedule | 0 | 0 |
| rules.schema | 0 | 0 |
| leave.pending | 0 | 0 |
| leave.history | 0 | 0 |
| leave.calendar | 0 | 0 |
| leave.availability | 0 | 0 |
| attendance.list | 0 | 0 |
| attendance.corrections | 0 | 0 |
| mileage.list | 0 | 0 |
| overtime.list | 0 | 0 |
| equalization.summary | 0 | 0 |
| payroll.export | 0 | 0 |
| payroll.batches | 0 | 0 |
| bidding.publish | 0 | 0 |
| bidding.cycles + bidding.get | 0 | 0 |
| bidding.awards | 0 | 0 |
| approvals.list | 0 | 0 |
| approvals.decide | 0 | 0 |
| reports.dashboard | 0 | 0.5 |
| reports.callLogCsv | 0 | 0.5 |
| reports.analytics | 0 | 0 |
| reports.run | 0 | 0 |
| reports.saved + reports.save | 0 | 0 |
| reports.export | 0 | 0 |
| audit.search | 1 | 0.5 |
| integrations.list + integrations.runs | 0 | 0 |
| integrations.mappings | 0 | 0 |
| integrations.failed | 0 | 0 |
| integrations.reconciliation | 0 | 0 |
| entra | 0.5 | 0.5 |

## EMPLOYEE

| Functionality IDs | Backend | Integration |
|---|---|---|
| auth.devLogin | 0.5 | 0.5 |
| auth.me + auth.roles + rbac | 0.5 | 0.5 |
| search.global | 0 | 0 |
| notifications.list | 0 | 0 |
| notifications.markRead | 0 | 0 |
| events.stream | 0 | 0 |
| me.schedule | 0 | 0.5 |
| me.requestLeave | 0 | 0.5 |
| me.submitBid | 0 | 0.5 |
| me.ackNotice | 0 | 0.5 |
| me.leaveRequests | 0 | 0 |
| me.cancelLeave | 0 | 0 |
| me.balances | 0 | 0 |
| me.notices | 0 | 0 |
| me.profile | 0 | 0 |
| me.updateContact | 0 | 0 |
| me.dutyRest | 0 | 0 |
| me.board | 0 | 0 |
| me.calls | 0 | 0 |
| me.respondCall | 0 | 0 |
| me.bids | 0 | 0 |
| me.vacationPrefs + me.updateVacationPrefs | 0 | 0 |
| entra | 0.5 | 0.5 |

