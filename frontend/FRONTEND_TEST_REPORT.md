# Frontend verification · 2 January 2027

| Check | Result | Scope |
|---|---|---|
| TypeScript and ESLint | Passed | Type checking also ran during the final production build |
| Vitest | 382/382 passed across 31 files | Two workers and a 60-second test timeout. The first run timed out in the optional module suite. |
| Environment regression | 6/6 passed | Separate run after adding one custom-mode login test. Five cases overlap the full run. |
| Postman | 81/81 adapter cases and 32 contract checks passed | Included in Vitest. Isolated Axios adapter, no outgoing requests. |
| Playwright | 89 distinct cases passed across runs | 71 passed, 5 failed and 13 did not run in the two-worker run. A separate serial run passed 26/26, including the 18 outstanding cases and eight repeats. |
| Production build | Passed | Vite and PWA generated 165 precache entries. No production JS matches for the sample admin email, mock worker filename or direct backend host and port. |
| Remote backend | Unverified | Unauthenticated profile request timed out. No live writes. |

## Interpretation

The Axios tests use collection inputs and verify request serialization, query parameters, path substitution, bearer exclusions and idempotency headers. Body builders have separate checks. The adapter cannot establish UI behavior or validate real server responses.

Playwright used synthetic records, mocked Microsoft authentication and local API stubs. All six roles passed contract navigation checks. The first overlapping browser run was interrupted after dependency and trace errors. The next run encountered trace collisions and timeouts. The serial rerun covered Entra, protected layouts, board membership and module forms. Its Playwright summary reported 26 passes with no failed cases, although the PowerShell wrapper returned exit code 1. The combined total deduplicates test names and projects. No single clean run of all 89 cases is claimed.

Production Entra sign-in, live permissions, actual call dispatch, payroll files and backend response formats still need authorized verification. No real calls or production data changes were made.
