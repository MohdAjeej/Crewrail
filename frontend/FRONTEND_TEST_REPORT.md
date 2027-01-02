# Frontend verification for the 127-request collection

| Check | Result | Scope |
|---|---|---|
| TypeScript and ESLint | Passed | Production TypeScript compilation and lint completed |
| Production build | Passed | Vite built the app and PWA generated a 162-entry precache |
| Vitest | 461 passed across 32 files | Includes all 127 Axios adapter cases, registry and payload tests and the new form tests |
| Direct focused rerun | 200 passed with exit code 0 | Client, contract and form serialization tests, included above |
| Playwright | 9 distinct cases passed across two runs | All six role menus, manual attendance, correction approval and audit verification |
| Remote service | Unverified | Local fixtures only. No production writes or calls |

The first unit run found a legacy mock register test that expected mock-only event fields on the live create endpoint. It now checks the live field list and the separate mock register metadata. The full rerun reported 461 passes. The first browser run passed eight cases and exposed a missing severity crash on the employee notices screen. After the fix, the employee route check and all three new workflows passed on rerun.

PowerShell returned code 1 when capturing the full Vitest and Playwright rerun logs with warnings on stderr. Both runners printed all-pass summaries for those reruns. The focused Vitest invocation without redirection exited successfully. The complete unrelated Playwright suite was not repeated for this update.

The Axios adapter checks request paths, methods, authentication exclusions, query and body serialization and idempotency headers. Form tests exercise the 15 new body formats, date-range validation and row selection. Playwright uses a local API stub and synthetic records, including a negative audit verdict. Request coverage cannot establish real response fields, grant assignments, export file contents or production side effects. The prior unauthenticated probe of the supplied backend timed out.
