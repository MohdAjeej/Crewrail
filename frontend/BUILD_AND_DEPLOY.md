# CrewRail — Build & Deploy

## Requirements

- Node.js ≥ 20 (doc generators use Node ≥ 22.6 for built-in TypeScript stripping; developed on Node 24)
- npm 10+
- For e2e tests: Google Chrome installed (Playwright uses `channel: 'chrome'`)

## Configuration

All configuration is through `VITE_*` variables, embedded **at build time**. They are public by nature, so **never put secrets in them**. See [.env.example](.env.example).

| Variable | Default | Production value |
|---|---|---|
| `VITE_API_BASE_URL` | *(empty → same origin)* | URL of the CrewRail API gateway, or empty if reverse-proxied under the same origin |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:8082` | dev only |
| `VITE_API_MODE` | `live` | always `live` |
| `VITE_ENABLE_MOCKS` | `false` | ignored. Allows mock mode only in builds with another `--mode`. |
| `VITE_ENABLE_DEV_LOGIN` | `false` | ignored; development sign-in is not in production builds |
| `VITE_ENTRA_CLIENT_ID` | — | SPA app registration client id (public identifier, not a secret) |
| `VITE_ENTRA_TENANT_ID` | — | ONTC tenant id |
| `VITE_ENTRA_REDIRECT_URI` | `http://localhost:5173/auth/callback` | `https://<host>/auth/callback` (must be registered as an SPA redirect URI) |
| `VITE_ENTRA_API_SCOPE` | `api://crewrail-api/.default` | scope exposed by the backend API registration |
| `VITE_DEFAULT_TIMEZONE` | `America/Toronto` | `America/Toronto` |
| `VITE_OFFLINE_SNAPSHOTS` | `false` | `true` only if approved by ONTC security policy |
| `VITE_EVENTS_URL` | *(empty → polling)* | SSE endpoint when the backend provides it |

Files: `.env.development` (committed defaults for dev), `.env.development.local` (personal, git-ignored), `.env.production` / CI variables for builds.

## Build

```bash
npm ci
npm run typecheck && npm run lint && npm test
npm run build            # → dist/
npm run preview          # serve dist/ on :4173 for a smoke test
```

The build:
- Code-splits every route; heavy libraries (FullCalendar, Recharts, jsPDF, MSAL) load on demand.
- Produces a Workbox service worker and manifest (precaches ~147 files, ~3.5 MB).
- Strips Mock Service Worker. With `VITE_ENABLE_MOCKS` not `true`, no mock code is bundled and `mockServiceWorker.js` is removed from `dist/` (Vite plugin `crewrail-strip-mock-worker`).

## Entra ID setup (done by ONTC identity team)

1. **Register the SPA.** Create an app registration of platform type **Single-page application**, with redirect URIs `https://<host>/auth/callback` and `http://localhost:5173/auth/callback` for dev.
2. **No client secret.** The SPA uses Auth Code + PKCE.
3. **Expose the API scope.** The backend API registration exposes the scope used in `VITE_ENTRA_API_SCOPE`. Grant the SPA delegated permission to it.
4. **Define app roles** on the API (or SPA) registration and assign them to users or groups. The backend turns them into the roles returned by `GET /v1/auth/me`: ADMIN, DISPATCHER, SCHEDULER, SUPERVISOR, MANAGER, EMPLOYEE. The UI does not read token claims.
5. **Enforce MFA and conditional access** through Entra ID policies. CrewRail does not implement MFA.

## Hosting

Any static host or CDN works, e.g. Azure Static Web Apps, Azure Storage + Front Door, nginx or IIS.

- **SPA fallback.** Serve `index.html` for unknown paths, except `/api/*` and `/v1/*`.
- **Caching.**
  - `assets/*`: `Cache-Control: public, max-age=31536000, immutable` (hashed names).
  - `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest`: `Cache-Control: no-cache`.
- **HTTPS is required**, for the site and the API. Service workers and MSAL need it, browsers block HTTP APIs on HTTPS pages, and Microsoft tokens are never sent over plain HTTP.
- **Reverse proxy (recommended).** Route `/api` and `/v1` to the backend under the same origin. This avoids CORS. Otherwise the backend must allow the SPA origin and the headers `Authorization, X-Request-Id, Idempotency-Key, Content-Type`.

### Recommended security headers

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://login.microsoftonline.com <API origin> <SSE origin>; frame-src https://login.microsoftonline.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

### nginx example

```nginx
location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; }
location ~ ^/(api|v1)/ { proxy_pass http://crewrail-api:8082; proxy_set_header Host $host; }
location / { add_header Cache-Control "no-cache"; try_files $uri /index.html; }
```

## Releases

- New deployments are picked up by the service worker. Users see **"Update available → Reload"**. No forced reload interrupts a dispatcher mid-call.
- Rollback: redeploy the previous `dist/`. The service worker updates on the next visit.

## CI suggestion

```yaml
- run: npm ci
- run: npm run typecheck
- run: npm run lint
- run: npm test
- run: npx playwright install chrome && npm run e2e   # runs against the dev server with MSW
- run: npm run build
- run: test ! -f dist/mockServiceWorker.js           # guard: no mocks in production artefacts
```
