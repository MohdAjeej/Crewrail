# CrewRail — Implementation Checklist

Legend: ✅ done in frontend · 🔌 depends on a **proposed** backend endpoint (works against labelled mocks in dev; needs backend to go live) · ⚠️ not verifiable here

After each task: `typecheck` ✅ · `lint` ✅ · `test` ✅. Final state: tsc 0 errors, ESLint 0 problems, Vitest 60/60, Playwright 21/21, production build OK.

### Audit outcome

All 23 specified frontend modules are present with their primary screens and workflows implemented; the audit found no missing in-scope module. Modules marked with a backend plug use labelled development fixtures for proposed endpoints and show API errors in live mode until the backend supports them. The Postman collection maps to 41 configured endpoints; 137 additional requirements remain proposed. Railway eligibility, duty limits, rule evaluation and other safety-sensitive decisions stay with the backend.

| # | Task | Status | Notes |
|---|---|---|---|
| 01 | Foundation | ✅ | Vite + React 18 + TS strict, Tailwind, Radix, Router (lazy), Query, Zustand, Axios, RHF+Zod, endpoint registry, API modes, MSW (dev only), theming, a11y base |
| 02 | Authentication (Entra ID) | ✅ ⚠️ | MSAL Auth Code + PKCE wired (lazy), roles from `GET /v1/auth/me`, development sign-in (`/v1/auth/dev-login`), loading / access denied / session expired / sign-out screens, idle timeout. Real tenant sign-in not verified. Production defaults to MSAL. |
| 03 | App shell | ✅ | Role-filtered sidebar, breadcrumbs, Ctrl+K search 🔌, notification centre 🔌, terminal scope, theme, profile menu, mobile drawer, employee bottom nav, offline/mock banners, error boundary, 404, PWA update prompt |
| 04 | Admin dashboard | ✅ | 12 KPIs (`/v1/reports/dashboard`), 6 charts with table view 🔌, activity, assignments, alerts, approvals, integration health, filters |
| 05 | Employees | ✅ | Directory (filters, virtualised, export), add/edit with reason + effective date, **10-tab profile**, CSV import preview → bulk endpoint (idempotent), effective-dated history 🔌, PII masking |
| 06 | Master data | ✅ | 6 entities: terminals (real), yards, trains, jobs, positions, assignment types 🔌, via one config-driven CRUD page |
| 07 | Crew boards | ✅ | 6 board types, board detail + create (real), board list 🔌, members, add member (real), ordering history 🔌, historical snapshot 🔌, config |
| 08 | Seniority & qualifications | ✅ | Rosters, rank update (real), tie-breakers 🔌, catalogue, evidence upload 🔌, **30/60/90-day** expiry buckets, sensitive field masking |
| 09 | Scheduling | ✅ 🔌 | **All assignment/template endpoints are proposed.** FullCalendar day/week/month/list, explicit America/Toronto, drag-drop → backend validate → commit/revert 🔌, employee/train/job timelines, templates, assignment variants, warnings panel |
| 10 | Dispatcher control room | ✅ | 4-panel layout, backend-ranked eligible crew (real) with exclusion reasons verbatim, start call (real, idempotent), hotkeys, saved filters, quick employee drawer. **No UI eligibility logic.** |
| 11 | Vacancies | ✅ | List, create (real), detail, replacement finder, exclusions, calling sequence, escalation 🔌, history |
| 12 | Calling | ✅ | AUTO / SUPERVISED / MANUAL, channels, live queue (polling; SSE-ready), attempts timeline, record outcome (real), override request (real) |
| 13 | Duty & rest | ✅ | Compliance overview, employee detail and projection (real), backend windows/limits/rule version/explanation, record time (real). **No hard-coded limits.** |
| 14 | Rules workbench | ✅ | Schema-driven builder, Draft → Simulate → Approve → Scheduled → Active (draft/simulate/approve real; schedule 🔌), segregation of duties, versions + diff, simulation dashboard, audit |
| 15 | Leave & vacation | ✅ | Pending decisions (real; denial note required), calendar, availability, history, vacation runs: preview-run + publish (real), run list / manual allocation 🔌, preferences, settings 🔌 |
| 16 | Attendance, mileage, overtime | ✅ | Attendance records 🔌 (time recording itself is real `/v1/time-records`), manual entry 🔌, corrections, approvals, equalization 🔌, payroll export preview (real). **No pay calculation.** |
| 17 | Job bidding | ✅ | Cycles (real), postings, bids, award preview + publish (real), explanations |
| 18 | Employee self-service | ✅ | Mobile-first: home, schedule (real), call-outs + accept/decline 🔌 (idempotent), board 🔌, duty/rest 🔌, leave request (real; list/balances/cancel 🔌), vacation 🔌, bid submit (real), notice acknowledge (real; list 🔌), profile 🔌 |
| 19 | Supervisor dashboard & approvals | ✅ | Unified queue 🔌 + override approve (real), diff/history, mandatory reason + explanation, escalate, multi-level, **hard stops can never be approved** |
| 20 | Manager & reports | ✅ | Analytics dashboard (6 charts), **11 standard reports**, report builder (dataset / columns / filters / group / aggregate / chart / save / schedule) 🔌, CSV (real call-log), XLSX, PDF |
| 21 | Administration | ✅ | Users (provision/enable/disable with reason), roles, permission matrix, organisation, notification templates + preview + delivery log/retry, **read-only** audit (real), privacy (requests, retention, legal holds) 🔌 |
| 22 | Integration hub | ✅ | Cards, config with **secrets withheld**, field mapping, test connection, sync runs, reconciliation, failed queue + retry 🔌. Nothing claims real connectivity. |
| 23 | PWA & offline | ✅ | Manifest + icons, update prompt, API `NetworkOnly`, writes blocked offline, opt-in IndexedDB snapshots (actor-scoped, 24 h, no contact data, wiped on sign-out), printable views, outage log → submit on reconnect 🔌 |

## Documentation

| Document | Status |
|---|---|
| README.md | ✅ |
| FRONTEND_ARCHITECTURE.md | ✅ |
| API_REQUIREMENTS.md | ✅ generated (`npm run docs:api`): 41 available, 137 proposed |
| ROLE_PERMISSIONS.md | ✅ generated (`npm run docs:roles`): 6 roles, 58 permissions, 52 routes |
| COMPONENT_GUIDE.md | ✅ |
| TEST_REPORT.md | ✅ |
| BUILD_AND_DEPLOY.md | ✅ |
| .env.example | ✅ |
| IMPLEMENTATION_CHECKLIST.md | ✅ (this file) |

## Final verification

| Item | Status |
|---|---|
| All 6 roles (landing, nav, forbidden route) | ✅ e2e |
| Responsive (desktop + Pixel 7) | ✅ e2e (mobile) + manual desktop |
| Forms validation | ✅ unit + e2e |
| Auth flows (dev) | ✅ · Entra ⚠️ |
| API failure states | ✅ e2e + production preview without backend |
| Offline mode | ✅ e2e + manual |
| Production build | ✅ no mock code or worker in `dist/` |
