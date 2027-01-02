# CrewRail frontend integration

## Updated collection

The supplied Postman collection contains 127 requests in 15 modules. Six development login examples share one method and path, giving 122 distinct operations. The previous fixture had 76. All 76 are retained. Vacation publication was already supported separately and is now part of the supplied collection. This leaves 45 newly enabled or added operations.

| Scope | Count |
|---|---:|
| Current contract mapped to frontend references | 122/122 |
| Production-facing operations | 121 |
| Development sign-in | 1 |
| Current operations missing from the registry | 0 |
| Remote operations verified in this update | 0 |
| Retained earlier contracts outside this collection | 2 |
| Proposed operations outside this collection | 195 |

The 100% figure measures method, path and frontend reference coverage. [Endpoint mapping](API_ENDPOINT_MAPPING.md) lists the screens, request fields and adapter checks. [Test report](FRONTEND_TEST_REPORT.md) separates static checks, stub tests and live verification. The backend supplies no response examples. Live response compatibility remains unconfirmed across the collection.

## Where the additions appear

- Bidding and vacation use server lists, cycle detail and per-run allocations. The existing vacation publication action remains in place.
- Integrations shows batches and offers HR reconciliation.
- Attendance includes automatic and manual entries, correction decisions, mileage and equalization. Recording duty time remains a separate workflow.
- Operational events support creation and resolution. Scheduling templates generate vacancies for a selected period.
- Notification administration includes templates, sending and delivery retries. Employee notices and board position use self-service endpoints. Personal alerts still use existing live sources because the delivery log does not include a per-user mark-read contract.
- Offline exports includes server snapshots. Privacy administration supports retention, legal holds, employee requests and export.
- Reports includes a standalone dataset query, attendance CSV and staffing forecast. The existing grouped report builder continues to use browser aggregation because the new query accepts only dataset, status and limit. The audit log can request a chain verification result.

## Limitations

The frontend uses existing role permissions and component conventions. New forms require the fields shown in the supplied examples. The backend needs to confirm optionality, accepted enum values, response fields, file formats and role grants. Date-time inputs use the device time zone and submit UTC. Date-only ranges and template clock times remain local strings. Tables restrict display to expected fields and can show an unavailable format. Employee data export requires privacy administration and PII access. No real notifications, personnel updates, exports or publications were triggered in testing.

Personal bid submission and notice acknowledgement remain supported from the earlier contract. The [remaining proposals](MISSING_BACKEND_APIS.md) are outside the collection.

## Files in this update

New files include src/features/common/ContractPanel.tsx, its form tests and src/lib/api/operationBody.ts. Updated files include the Postman fixture, endpoint registry, contract and register tests, e2e/live-contract.spec.ts, the API documentation generator, generated reports, notification handling and the relevant pages and hooks under attendance, scheduling, operations, leave, integrations, self-service, reports, offline and administration. Existing bidding hooks now resolve to available endpoints. No backend or deployment files were changed.
