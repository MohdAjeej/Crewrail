# CrewRail — Frontend Architecture

## Stack

| Concern | Choice |
|---|---|
| Build / dev | Vite 7, TypeScript 5.9 (strict) |
| UI | React 18, Tailwind CSS 3, Radix UI primitives (shadcn-style components in `src/components/ui`), lucide icons |
| Routing | React Router 6, every page lazy-loaded |
| Server state | TanStack Query 5 (retry only retryable errors; mutations never retried) |
| Client state | Zustand (session, UI preferences, saved filters, terminal scope) |
| HTTP | Axios with interceptors (auth headers, request id, error normalisation) |
| Forms | React Hook Form + Zod |
| Tables | TanStack Table 8 + TanStack Virtual for large lists |
| Charts | Recharts (wrapped in `components/charts`, colours via CSS variables, table view for accessibility) |
| Calendar | FullCalendar 6 (day/week/month/list). Timelines are custom, because FullCalendar's timeline is a premium licence. |
| Time | date-fns + date-fns-tz. The operating zone is explicit (`America/Toronto`) and never the browser's zone. |
| Auth | `@azure/msal-browser` (Auth Code + PKCE, lazy-loaded) or a dev role picker |
| PWA | vite-plugin-pwa (Workbox generateSW) |
| Mocks | Mock Service Worker 2 (development only) |
| Tests | Vitest + Testing Library, Playwright |

## Source layout

```
src/
  app/            App, router (routes.tsx), guards, nav, error boundary, shell (sidebar, topbar, command palette, banners)
  components/
    ui/           primitives (button, dialog, sheet, tabs, table, input…)
    common/       DataTable, KpiCard, StatusBadge, PageHeader, states, ConfirmDialog, Field/FormGrid, filters, MockBadge, Can…
    charts/       LineViz, AreaViz, BarViz, DonutViz, VizCard (chart + table toggle + export)
  features/<module>/
    api.ts        typed hooks over the endpoint registry + response normalisers
    components/   module components
    pages/        routed pages
  lib/
    api/          endpoints.ts (registry), client.ts, hooks.ts, errors.ts, query.ts
    auth/         permissions.ts, store.ts, session.ts, msal.ts
    offline/      IndexedDB snapshots + outage drafts
    realtime/     SSE adapter with polling fallback
    format.ts     time-zone-aware formatting
    export.ts     CSV / XLSX / PDF export of on-screen data
  mocks/          MSW handlers + synthetic fixtures (dev only)
  stores/         Zustand UI store
  types/domain.ts domain models (fields from Postman are annotated)
```

Modules: auth, dashboards, employees, master-data, boards, seniority, qualifications, scheduling, control-room, vacancies, calling, duty-rest, rules, leave (+ vacation), attendance, bidding, self-service, approvals, reports, admin, integrations, offline.

## Data flow

```
Page ─► feature hook (features/x/api.ts) ─► useApiList / useApiItem / useApiMutation (lib/api/hooks.ts)
     ─► request(endpointId, {params, query, body}) (lib/api/client.ts)
     ─► Axios ─► [MSW in dev, if endpoint mocked] ─► backend
```

- **Endpoint registry** (`lib/api/endpoints.ts`). Every call goes through a typed id such as `'calls.start'`. Each entry holds the method, path, status (`available` from Postman or `proposed`), the permission, request/response notes and an `idempotent` flag. `API_REQUIREMENTS.md` is generated from it.
- **API modes.**
  - `live`: everything goes to the backend.
  - `hybrid`: proposed endpoints are mocked.
  - `mock`: everything is mocked.
  
  Mocks exist only in development, or in builds with `VITE_ENABLE_MOCKS=true`. The mode check is a build-time constant, so production bundles contain no mock code. `MockBadge` renders next to any data that came from a mocked endpoint.
- **Headers.**
  - `X-Actor-Id` (current backend contract).
  - `Authorization: Bearer` (MSAL).
  - `X-Request-Id`.
  - `Idempotency-Key` on idempotent endpoints (calls, imports, overrides…). Dialogs keep one key per session so double-submits de-duplicate.
- **Normalisers.** The Postman collection documents requests only. Each `api.ts` normalises responses (alternate field names, `T[]` / `{items}` / Spring `Page`) so a shape mismatch degrades gracefully instead of crashing.
- **Errors.**
  - `toApiError` maps HTTP errors to typed kinds: network, timeout, unauthorized, forbidden, not_found, conflict, validation, server, not_implemented.
  - 401 → session-expired flow.
  - 403 → *Access denied*.
  - 409/422 → backend message shown verbatim, with field errors on forms.
  - 5xx messages are never shown raw.
- **Unknown is never zero.** When a query fails, KPI cards render "—" / *Unavailable* (`KpiCard error`). Lists render an error state with *Try again*, never "No vacancies". This matters for dispatch safety.
- **Real-time.** `useLiveEvent(topic)` subscribes to an SSE stream (`VITE_EVENTS_URL`, proposed `GET /v1/events`). Until it exists, queries poll (calls 20–30 s, vacancies 30–60 s). In mock mode a ticker simulates call progression.

## Authentication & authorisation

- `VITE_AUTH_MODE=msal` uses Entra ID with Auth Code + PKCE through `@azure/msal-browser`.
  - Tokens stay in session storage, managed by MSAL.
  - MFA and conditional access are Entra ID policies; CrewRail implements no authentication server or secrets.
  - App-role claims map to CrewRail roles.
- `VITE_AUTH_MODE=dev` is a role picker that only sets `X-Actor-Id`. It is the default in development; production builds default to `msal`.
- Permissions only gate the UI (nav, routes, buttons), via `RequirePermission`, `<Can>` and `usePermission`. The backend re-authorises every request. Effective permissions should come from the proposed `GET /v1/me/session`; until then a role → permission fallback table is used.
- After the idle timeout, the session moves to a "session expired" screen (tokens still expire server-side). Explicit sign-out wipes the query cache and offline snapshots.

## Compliance boundaries (by design)

| Area | The UI does | The UI never does |
|---|---|---|
| Eligibility / call order | Renders the backend's ranked list, exclusions and reasons verbatim | Filter, re-rank or decide eligibility |
| Duty & rest | Shows backend windows, limits, state, rule version, explanation and projection | Hard-code limits or compute compliance |
| Business rules | Builds rule definitions from the backend schema, then requests simulate, approve and schedule | Execute rules |
| Overrides | Requests override with reason; supervisors approve | Approve hard-stop overrides (button disabled; backend also rejects) |
| Scheduling drag-and-drop | Asks the backend to validate, then confirms or reverts | Commit moves on client checks |
| Bidding / vacation | Displays backend award and allocation previews with explanations | Allocate |
| Payroll | Previews exported time events | Calculate pay |
| Audit | Read-only search and detail | Edit or delete |
| Integrations | Non-secret settings, mappings, test, retry | Display or transmit credentials (secret-looking keys are withheld) |

## Time zones

All times are displayed in `VITE_DEFAULT_TIMEZONE` (default `America/Toronto`), labelled on screen.
- FullCalendar runs in UTC with "wall-clock" conversion (`features/scheduling/tz.ts`), so calendar cells match Toronto time whatever the browser's zone.
- Inputs (`datetime-local`) are converted with `localInputToIso` / `isoToLocalInput`.

## PWA & offline

- **Service worker.**
  - The app shell is precached.
  - API routes are `NetworkOnly`: protected data is never cached by the service worker.
  - Updates use a prompt ("Update available → Reload").
- **Offline.**
  - A banner appears, and all writes are blocked centrally in `request()`: non-GET calls throw while `navigator.onLine === false`.
  - Calling, assignment and request buttons are also disabled.
  - Nothing is queued silently.
- **Snapshots** (`VITE_OFFLINE_SNAPSHOTS=true`, users with `offline:access`).
  - Boards and open vacancies are stored in IndexedDB, scoped to the actor, for 24 h max, without contact details, and wiped on sign-out.
  - They are shown read-only with staleness warnings, and printable.
- **Outage log.** Manual calls made during an outage are drafted locally. They are submitted for supervisor review when back online (`POST /v1/outage-reports`, proposed, idempotent).

## Accessibility & responsiveness

- **Keyboard and screen readers.**
  - Semantic landmarks and a skip link.
  - Visible focus rings.
  - Radix primitives for dialogs, menus and tabs.
  - Table captions.
  - Charts have a table view.
  - Status is shown with icon and text, never colour alone.
- **Control room hotkeys:** J/K, Enter, C, /, ?, F.
- **Layout.**
  - Light and dark themes.
  - Sidebar collapses into a drawer below `lg`.
  - The employee portal is mobile-first with bottom navigation.
  - Print styles for schedules, reports and snapshots.
