# Frontend verification | 28 December 2026

|Check|Observed evidence|
|---|---|
|Baseline Chrome|21/21 passed before edits|
|Vitest|108/108 passed in 14 files in 72.54 s, including contract checks, missing/duplicate periods and table search|
|Playwright|24/24 passed in 4.5 min with synthetic MSW data, including desktop Chrome and Pixel 7 emulation|
|ESLint|Clean rerun after trace cleanup|
|TypeScript|npm run typecheck passed|
|Build|Vite and Workbox generated dist and 147 precache entries|

The first layout sweep reported 12 overflow combinations on 10 routes. The follow-up passed both role sweeps. Coverage reads 52 protected path patterns from routes.tsx, drives history navigation and checks main visibility and document width at 768 and 390 CSS pixels. Dynamic call and rule paths use missing-record scenarios. Console responses for these deliberately absent records included 404s. Route checks cannot prove the correct record loaded, every tab works or a screen reader can operate it.

A concurrent run lost its mock listener when port 5174 was occupied. The new runner awaits its own Vite instance. The successful rerun used npm run e2e -- --reporter=list with a separate temporary output directory. Initial ESLint scanning of transient trace files encountered a removed file. Temporary extraction and trace files were cleaned before the final checks.

The 73-person, 15-train, 7-yard test checks a synthetic table search through pagination. Browser fixtures use their existing dataset. Neither exercise measures production throughput. Other tests cover mandatory stops, role denial, offline controls, error states, projection edits, report preview and the employee leave form.

No live Entra tenant, backend response, database round trip, provider delivery, concurrency control, regulatory calculations, backup recovery, penetration test, full WCAG audit or exhaustive manual action walkthrough was verified. The earlier API report records a local stub run. The stub was not part of this run.

---

# CrewRail — Test Report

> Results from before the backend integration. For the current results see [API_INTEGRATION_REPORT.md](API_INTEGRATION_REPORT.md).

**Date:** 2026-12-24 · **Build:** working tree (uncommitted) · **Environment:** Windows 11, Node 24.14, Chrome (Playwright channel `chrome`)

## Summary

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | ✅ 0 errors |
| Lint | `npm run lint` | ✅ 0 problems |
| Unit / component | `npm test` | ✅ 8 files, **60 / 60** passed |
| End-to-end (desktop + Pixel 7) | `npm run e2e` | ✅ **21 / 21** passed (1.6 min; managed server stopped on exit) |
| Production build | `npm run build` | ✅ built; 147 precache entries (3.5 MB); no `mockServiceWorker.js` and no MSW/fixture code in `dist/` |
| Production preview (live mode, no backend) | `npm run preview` | ✅ manual: see below |

## Unit & component tests (Vitest)

| File | Covers |
|---|---|
| `lib/api/client.test.ts` | `X-Actor-Id`, `X-Request-Id`, Bearer token, `Idempotency-Key` only on idempotent endpoints, path params, **writes blocked offline** |
| `lib/api/errors.test.ts` | Network/timeout/cancel mapping, backend business messages and field errors (incl. Spring error maps), 5xx messages never leaked |
| `lib/auth/permissions.test.ts` | Six roles, employees self-service only, dispatcher cannot approve/administer, override approval limited to supervisor/admin, multi-role union, any-of checks, Entra app-role mapping |
| `app/shell/connectionStatus.test.ts` | Offline, mock, hybrid polling and connected SSE use honest transport labels |
| `features/employees/schema.test.ts` | Employee form validation (primary contact channel, rank ≥ 1, email, effective date + reason for audited edits, import rows) |
| `features/integrations/secrets.test.ts` | Secret-looking config keys are always withheld |
| `mocks/reports.test.ts` | Report filters/grouping in the mock dataset (dev tooling correctness) |
| `components/common/Gating.test.tsx` | `<Can>` gating, `WindowBar` uses backend limits, **`KpiCard` never shows a value when its query failed** |

## End-to-end tests (Playwright, MSW mock mode)

| Spec | Scenario | Desktop | Mobile |
|---|---|:-:|:-:|
| `roles.spec.ts` | Each of the 6 roles lands on its dashboard with role-filtered navigation | ✅ ×6 | — |
| | Each role is denied a forbidden route (Access denied) | ✅ ×6 | — |
| | Mock environment banner is shown | ✅ | — |
| `flows.spec.ts` | Employee edit: validation errors and mandatory reason | ✅ | — |
| | Hard-stop override: Approve disabled, explanation shown | ✅ | — |
| | API 500 → error state with *Try again* | ✅ | — |
| | Offline → banner, operational actions disabled | ✅ | — |
| | Report builder previews a grouped report | ✅ | — |
| | Failing backend → dispatcher sees *Unavailable*, not "0 vacancies" | ✅ | — |
| `mobile.spec.ts` | Employee portal: bottom nav, call-outs, no horizontal overflow | — | ✅ |
| | Leave request sheet validation | — | ✅ |

API failures are injected with the dev-only `localStorage['crewrail.mockFail'] = '<path regex>'`. `page.route` cannot intercept requests answered by the MSW service worker.

## Manual verification (Chrome)

| Area | Result |
|---|---|
| All routes as System Administrator | Every route rendered an `h1`, with no console errors and no stuck skeletons |
| Dispatcher control room | Vacancy → backend-ranked eligible crew → start call (idempotent) → attempts timeline |
| Scheduling | FullCalendar day/week/month in America/Toronto; drag-drop asks the backend to validate before committing |
| Approvals | Drawer with diff and history; reason plus explanation required; hard stop blocks approval |
| Leave | Calendar events render; denial requires a note |
| Offline | Snapshot capture of boards and vacancies (contact fields stripped); outage log autosaves locally |
| Employee portal | Home, schedule, calls, leave (mobile layout verified through the Playwright Pixel 7 project; the desktop browser window could not be resized narrow enough) |
| Production preview, live mode, no backend on :8082 | Login shows *Sign in with Microsoft* disabled (Entra not configured); no MOCK banner. After signing in, every panel shows **Could not load data / Try again** and every KPI shows **— Unavailable**. The PWA **Update available → Reload** prompt worked after a rebuild. |

| Hybrid connection status | Hybrid mode is labelled as polling; backend availability is not implied. Synthetic event invalidations keep periodic API polling active. |

### Defects found and fixed during verification

With no backend, the production dispatcher dashboard showed "Open vacancies **0**" and "No open vacancies". That is unsafe: it implies there is no work when the data is actually unknown. **Fix:**
- `KpiCard` now has an `error` prop and renders "—" / *Unavailable*. It is applied to all 70 KPI cards bound to a query.
- Dashboard lists render an error state instead of an empty state.
- Covered by a unit test and an e2e test.

Hybrid mode also showed a green *Live (mock)* indicator and treated synthetic mock events as a connected live transport, which stopped polling. The indicator now distinguishes mock, polling, offline and connected SSE states, and synthetic events keep polling active. The hybrid banner explains that configured endpoints do not prove the backend is available.

## Not verified (requires environments not available)

- Real Microsoft Entra ID sign-in, MFA and app-role claims (needs ONTC tenant/app registration).
- Real backend response shapes. The Postman collection documents requests only; responses are normalised defensively (see API_REQUIREMENTS.md).
- The 137 proposed endpoints: they exist only as MSW mocks.
- Live SMS/voice/email delivery, SSE real-time stream, integration connectivity (Workday/payroll/etc.).
- Screen-reader walkthrough with NVDA/JAWS (semantic structure and keyboard access were built in; no assistive-technology audit performed).
- Safari / iOS PWA install, Firefox.
- Performance at production data volumes (the mock dataset has 120 employees and 120 audit entries; virtualisation has not been load-tested).
