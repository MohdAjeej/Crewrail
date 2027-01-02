# CrewRail frontend API integration

## Coverage on 2 January 2027

The supplied 12 modules contain 81 requests. The six development sign-ins use one route. Comparing the requests after parsing their JSON bodies confirmed that the repository fixture matches the attachment. Neither provides response examples.

| Measure | Result |
|---|---|
| Previously registered and referenced in frontend code | 76 of 76 |
| Newly added routes | 0 |
| Current production-facing operations | 75 |
| Development-only operations | 1 |
| Missing operations within this collection | 0 identified |
| Confirmed on the remote backend in this run | 0 |
| Additional proposals outside the collection | 221 |

The 76/76 (100%) figure measures static frontend mapping only. An endpoint reference cannot establish that every user can complete the workflow. See [the endpoint map](API_ENDPOINT_MAPPING.md) and [test results](FRONTEND_TEST_REPORT.md) for the evidence and limitations.

## Changes

The previous report counted 44 routes. The existing implementation had already moved to the current collection. No additional endpoint or payload change was necessary based on the supplied requests.

- Restricted development sign-in to an explicitly enabled Vite development runtime, including when a production build uses a custom mode.
- Fixed retry handling for starting calls and importing employees. When a session ends, the next session cannot join a previous write. A late completion cannot discard the new session’s retry key.
- Expanded cache invalidation for employee saves, qualifications, bulk imports, duty records, assignment creation and cancellation, and four crew calling operations. Related views refresh through existing TanStack Query keys.
- Added isolated Axios adapter checks for all 81 examples and regression tests for pending operations across sessions. Updated the documentation generator to check endpoint references and separate earlier contracts.

Existing workflows cover identity and permissions, employee and board maintenance, master data, scheduling and validation, duty history and projections, rule lifecycle, vacancies, calls and overrides, leave, self-service, audit, CSV reporting, bidding, vacation runs, imports and payroll. Production continues to use same-origin paths with Entra authentication. Development sign-in remains separately gated.

## Verification limits

The unauthenticated GET /v1/auth/me probe on the supplied HTTP host timed out after eight seconds. No credentials were sent. Authenticated production responses, tenant sign-in, authorization decisions, export formats and real mutations require confirmation in an authorized test environment. All automated writes used local fixtures. No production records were changed.

Retained earlier operations are personal bid submission, notice acknowledgement and vacation publication. They are outside the denominator. The [backend requirements](MISSING_BACKEND_APIS.md) distinguish proposed capabilities from current contracts.

## Files changed

- Session and request handling — src/lib/auth/session.ts, src/lib/api/hooks.ts, src/lib/api/idempotency.ts, src/lib/env.ts
- Cache refresh — src/features/attendance/api.ts, src/features/calling/api.ts, src/features/employees/api.ts, src/features/scheduling/api.ts
- Tests — src/lib/api/client.test.ts, src/lib/api/idempotency.test.ts, src/lib/env.test.ts
- Documentation — scripts/gen-api-requirements.mjs, API_REQUIREMENTS.md, API_ENDPOINT_MAPPING.md, MISSING_BACKEND_APIS.md and API_INTEGRATION_REPORT.md
- New file — FRONTEND_TEST_REPORT.md
