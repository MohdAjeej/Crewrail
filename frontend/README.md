# CrewRail — Railway Workforce Management System

> **Frontend application for ONTC (Ontario Northland Transportation Commission)**  
> Built by O2i–IRUS Software Corporation

A comprehensive, role-based Progressive Web Application (PWA) for railway crew management, covering scheduling, calling, duty/rest compliance, qualification tracking, vacation allocation, and business rule management.

---

## 🚂 Overview

CrewRail is a modern railway workforce management system designed specifically for ONTC operations. It streamlines crew scheduling, vacancy management, compliance tracking, and self-service capabilities for railway employees.

### Key Features

- **🎯 Control Room & Dispatch**: Real-time vacancy management and crew calling with eligibility tracking
- **📅 Smart Scheduling**: Drag-and-drop assignment management with backend validation
- **👥 Crew Boards**: FIFO, seniority-based, and rotation-based board ordering
- **⏰ Duty & Rest Compliance**: Backend-calculated compliance windows and limits
- **🎓 Qualifications Management**: Track certifications, expiry dates, and evidence
- **🏖️ Vacation Allocation**: Seniority-based vacation run preview and publication
- **⚖️ Business Rules Engine**: Define, simulate, and schedule operational rules
- **📊 Analytics & Reports**: Comprehensive dashboards and custom report builder
- **📱 Mobile-First Self-Service**: Employee portal for schedules, leave requests, and bidding
- **🔒 Enterprise Security**: Microsoft Entra ID integration with MFA support
- **📴 Offline Support**: PWA with service worker and optional snapshots (requires security approval)

---

## 🏗️ Technology Stack

| Concern | Technology |
|---------|-----------|
| **Core** | React 18, TypeScript 5.9, Vite 7 |
| **UI Framework** | Tailwind CSS 3, Radix UI primitives, Lucide icons |
| **State Management** | TanStack Query 5 (server), Zustand (client) |
| **Routing** | React Router 6 (lazy-loaded routes) |
| **Forms** | React Hook Form + Zod validation |
| **Data Tables** | TanStack Table 8 + TanStack Virtual |
| **Charts** | Recharts (with accessible table views) |
| **Calendar** | FullCalendar 6 |
| **Authentication** | Azure MSAL (Auth Code + PKCE) |
| **HTTP Client** | Axios with interceptors |
| **PWA** | vite-plugin-pwa with Workbox |
| **Testing** | Vitest, Testing Library, Playwright |
| **Dev Mocking** | Mock Service Worker 2 |

---

## 📋 Requirements

- **Node.js** ≥ 20 (developed on Node 24)
- **npm** 10+
- **Google Chrome** (for Playwright e2e tests)

---

## 🚀 Quick Start

### Installation

```bash
npm ci
```

### Development

```bash
npm run dev
```

The app runs on `http://localhost:5173` with:
- Hot module replacement
- The backend at `VITE_API_BASE_URL` (functions it lacks are disabled)
- Development sign-in, when `VITE_ENABLE_DEV_LOGIN=true`

### Build

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Output: `dist/` directory with optimized production assets.

### Preview Production Build

```bash
npm run preview
```

### Run E2E Tests

```bash
npm run e2e
```

Runs Playwright tests against the dev server with MSW mocks.

---

## ⚙️ Configuration

All configuration uses `VITE_*` environment variables embedded **at build time**.

### Environment Files

- `.env.development` - Committed defaults for local dev
- `.env.development.local` - Personal overrides (git-ignored)
- `.env.production` - Production settings
- `.env.example` - Template with all available variables

### Key Variables

| Variable | Default | Production | Description |
|----------|---------|------------|-------------|
| `VITE_API_BASE_URL` | *(empty)* | API gateway URL | Backend API endpoint (empty if reverse-proxied) |
| `VITE_API_MODE` | `live` | `live` | `live`, or `mock` for automated tests |
| `VITE_ENABLE_MOCKS` | `false` | *ignored* | Allow mock mode in a built, non-production bundle |
| `VITE_ENABLE_DEV_LOGIN` | `false` | *ignored* | Development sign-in through `/v1/auth/dev-login` |
| `VITE_ENTRA_CLIENT_ID` | — | *required* | Azure AD app registration client ID |
| `VITE_ENTRA_TENANT_ID` | — | *required* | ONTC tenant ID |
| `VITE_ENTRA_REDIRECT_URI` | `http://localhost:5173/auth/callback` | `https://<host>/auth/callback` | OAuth redirect URI |
| `VITE_ENTRA_API_SCOPE` | `api://crewrail-api/.default` | Backend scope | API scope for access tokens |
| `VITE_DEFAULT_TIMEZONE` | `America/Toronto` | `America/Toronto` | Display timezone |
| `VITE_OFFLINE_SNAPSHOTS` | `false` | *policy decision* | Enable IndexedDB snapshots |
| `VITE_EVENTS_URL` | *(empty)* | SSE endpoint | Server-Sent Events URL for real-time updates |

---

## 👥 User Roles & Access

### Staff Roles

| Role | Description | Landing Page | Access Level |
|------|-------------|--------------|--------------|
| **System Administrator** | Full system configuration, integrations, audit logs | `/admin/dashboard` | Complete access |
| **Crew Caller / Dispatcher** | Live vacancy management and crew calling | `/dispatcher/dashboard` | Operations focus |
| **Scheduler** | Assignment planning, templates, vacation management | `/scheduler/dashboard` | Planning focus |
| **Supervisor** | Approvals, overrides, exception handling | `/supervisor/dashboard` | Decision authority |
| **Manager** | Analytics, reports, performance metrics | `/manager/dashboard` | Insight focus |

### Employee Self-Service

**Railway Employee** role has access to:
- Personal schedule and upcoming assignments
- Call-out responses (accept/refuse)
- Board position tracking
- Leave and vacation requests
- Job bidding
- Profile and contact preferences

Landing page: `/me`

For complete permission matrix, see [ROLE_PERMISSIONS.md](ROLE_PERMISSIONS.md)

---

## 📁 Project Structure

```
src/
├── app/                    # Application core
│   ├── App.tsx            # Root component
│   ├── routes.tsx         # Route configuration (lazy-loaded)
│   ├── guards.tsx         # Permission guards
│   ├── nav.ts             # Navigation structure
│   └── shell/             # App shell components
│       ├── AppShell.tsx   # Main layout
│       ├── Sidebar.tsx    # Navigation sidebar
│       ├── Topbar.tsx     # Header with search
│       ├── CommandPalette.tsx
│       └── NotificationCenter.tsx
│
├── components/
│   ├── ui/                # Base UI primitives (shadcn-style)
│   ├── common/            # Shared components
│   │   ├── DataTable.tsx  # TanStack Table wrapper
│   │   ├── PageHeader.tsx
│   │   ├── StatusBadge.tsx
│   │   └── Form.tsx       # React Hook Form components
│   └── charts/            # Chart components with table views
│
├── features/              # Feature modules
│   ├── auth/              # Authentication pages
│   ├── employees/         # Employee management
│   ├── boards/            # Crew boards
│   ├── vacancies/         # Vacancy management
│   ├── calling/           # Crew calling
│   ├── scheduling/        # Assignment scheduling
│   ├── duty-rest/         # Compliance tracking
│   ├── rules/             # Business rules engine
│   ├── bidding/           # Job bidding
│   ├── leave/             # Leave & vacation
│   ├── attendance/        # Time & attendance
│   ├── reports/           # Analytics & reports
│   ├── self-service/      # Employee portal
│   └── admin/             # System administration
│
├── lib/
│   ├── api/               # API client
│   │   ├── endpoints.ts   # Endpoint registry (source of truth)
│   │   ├── client.ts      # Axios wrapper
│   │   └── hooks.ts       # TanStack Query hooks
│   ├── auth/              # Authentication & permissions
│   │   ├── permissions.ts # Permission definitions
│   │   ├── store.ts       # Auth state (Zustand)
│   │   └── msal.ts        # Azure MSAL integration
│   ├── offline/           # IndexedDB snapshots
│   ├── realtime/          # SSE with polling fallback
│   ├── format.ts          # Timezone-aware formatting
│   └── export.ts          # CSV/XLSX/PDF export
│
├── mocks/                 # Mock Service Worker handlers (dev only)
├── stores/                # Zustand stores
├── types/                 # TypeScript definitions
└── styles/                # Global CSS

public/
├── icons/                 # PWA icons
└── mockServiceWorker.js   # MSW worker (stripped in production)

scripts/
├── gen-api-requirements.mjs  # Generate API_REQUIREMENTS.md
├── gen-role-permissions.mjs  # Generate ROLE_PERMISSIONS.md
└── run-e2e.mjs              # E2E test runner
```

---

## 🔐 Authentication & Security

### Development sign-in (`VITE_ENABLE_DEV_LOGIN=true`)
- Exchanges a synthetic account for an access token through `POST /v1/auth/dev-login`
- Only for approved development or test backends; always off in production builds

### Microsoft sign-in
- **Microsoft Entra ID** (Azure Active Directory) integration
- **OAuth 2.0 Authorization Code Flow** with PKCE
- MFA enforced via Entra ID conditional access policies
- Roles come from the backend (`GET /v1/auth/me`), never from token claims
- Access tokens are never sent over plain HTTP; ID tokens are never sent at all
- Access tokens stored in session storage (managed by MSAL)
- Idle timeout with session expiry screen

### Security Headers (Recommended)

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://login.microsoftonline.com <API>
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```

---

## 🌐 Deployment

### Hosting Requirements

- **Static hosting** (Azure Static Web Apps, Azure Storage + Front Door, nginx, IIS)
- **HTTPS required** (for service worker and MSAL)
- **SPA fallback**: Serve `index.html` for unknown paths (except `/api/*` and `/v1/*`)

### Reverse Proxy (Recommended)

Route `/api` and `/v1` to backend under same origin to avoid CORS:

```nginx
location /assets/ { 
  add_header Cache-Control "public, max-age=31536000, immutable"; 
  try_files $uri =404; 
}

location ~ ^/(api|v1)/ { 
  proxy_pass http://crewrail-api:8082; 
  proxy_set_header Host $host; 
}

location / { 
  add_header Cache-Control "no-cache"; 
  try_files $uri /index.html; 
}
```

### Caching Strategy

- **Assets** (`/assets/*`): `max-age=31536000, immutable` (hashed filenames)
- **App shell** (`index.html`, `sw.js`): `no-cache`
- **Service worker**: Precaches ~147 files (~3.5 MB)

### CI/CD Pipeline Example

```yaml
- run: npm ci
- run: npm run typecheck
- run: npm run lint
- run: npm test
- run: npx playwright install chrome && npm run e2e
- run: npm run build
- run: test ! -f dist/mockServiceWorker.js  # Verify no mocks in production
```

---

## 🛠️ Development Guide

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with HMR |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview production build locally |
| `npm run typecheck` | Run TypeScript compiler (no emit) |
| `npm run lint` | ESLint check |
| `npm test` | Run unit tests once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run e2e` | Run Playwright e2e tests |
| `npm run format` | Format code with Prettier |
| `npm run docs` | Generate API and permission docs |

### API Development Workflow

1. **API endpoint registry** (`src/lib/api/endpoints.ts`)
   - All endpoints defined with status: `available` (in the Postman collection) or `proposed` (missing, so never called)
   - Generates [API_ENDPOINT_MAPPING.md](API_ENDPOINT_MAPPING.md), [MISSING_BACKEND_APIS.md](MISSING_BACKEND_APIS.md) and [API_REQUIREMENTS.md](API_REQUIREMENTS.md)

2. **Mock Service Worker** (automated tests only)
   - Used with `VITE_API_MODE=mock`
   - Screens using mocks show a **MOCK** badge
   - Production builds strip all mock code

3. **When the backend adds an endpoint**
   - Correct its path and fields in the registry and mark it `available`
   - The screen turns itself on; run `npm run docs:api`

### Code Style

- **TypeScript strict mode** enabled
- **ESLint** with React hooks rules
- **Prettier** for formatting
- **Conventional file structure** (feature-based)
- **Co-located tests** (`.test.ts` next to implementation)

### Accessibility

- Semantic HTML landmarks
- ARIA labels and descriptions
- Keyboard navigation (including control room hotkeys)
- Focus management in modals
- Chart table views for screen readers
- Color + text/icon for status (never color alone)

---

## 📊 Key Modules

### Control Room & Dispatch
Real-time vacancy and crew calling interface with:
- Live vacancy queue
- Eligible crew ranking
- Call attempt tracking
- Override request workflow

### Scheduling
Timeline-based assignment management:
- Drag-and-drop with validation
- Template application
- Conflict detection
- Qualification checks

### Crew Boards
Ordered board management:
- FIFO / seniority / rotation ordering
- Member add/remove
- Historical snapshots
- Audit trail

### Duty & Rest Compliance
Backend-calculated compliance:
- Current status display
- Projection for new assignments
- Rule version tracking
- Explanation rendering

### Business Rules Engine
Visual rule builder:
- Condition/outcome definition
- Historical simulation
- Approval workflow
- Version history

### Self-Service Portal
Mobile-first employee interface:
- Schedule view
- Call-out responses
- Leave requests
- Vacation preferences
- Job bidding

---

## 📄 Documentation

- [BUILD_AND_DEPLOY.md](BUILD_AND_DEPLOY.md) - Build configuration and deployment guide
- [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) - Architecture decisions and patterns
- [API_REQUIREMENTS.md](API_REQUIREMENTS.md) - Complete API endpoint registry (auto-generated)
- [ROLE_PERMISSIONS.md](ROLE_PERMISSIONS.md) - Role-based access control matrix (auto-generated)
- [COMPONENT_GUIDE.md](COMPONENT_GUIDE.md) - UI component usage guide
- [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md) - Feature implementation status

---

## 🧪 Testing

### Unit Tests (Vitest)
```bash
npm test
```

- Component tests with Testing Library
- Logic and utility tests
- Coverage for critical paths

### E2E Tests (Playwright)
```bash
npm run e2e
```

- Full user flows
- Role-based scenarios
- Mobile viewport tests
- Runs against dev server with MSW

---

## 🌍 Internationalization

Currently English-only. Time zone handling:
- All times displayed in `America/Toronto` (configurable)
- Backend sends ISO 8601 with offset
- Calendar uses wall-clock conversion
- Input fields use timezone-aware conversion

---

## 📱 Progressive Web App

- **Service Worker**: Precaches app shell, network-first for API
- **Offline indicator**: Banner when disconnected
- **Update prompt**: "Update available → Reload" (non-intrusive)
- **Offline snapshots**: Optional IndexedDB caching (requires policy approval)
- **Install prompt**: Add to home screen on mobile
- **Manifest**: PWA metadata with icons

---

## 🤝 Contributing

### Development Workflow
1. Create feature branch from `master`
2. Implement with tests
3. Run `npm run typecheck && npm run lint && npm test`
4. Update documentation if needed
5. Submit pull request

### Code Review Checklist
- [ ] TypeScript strict compliance
- [ ] Component accessibility
- [ ] Permission guards on protected routes
- [ ] Error state handling
- [ ] Mobile responsiveness
- [ ] Tests for new features

---

## 📞 Support & Contact

**Client**: Ontario Northland Transportation Commission (ONTC)  
**Developer**: O2i–IRUS Software Corporation

For technical support or questions about this codebase, refer to project documentation or contact the development team.

---

## 📜 License

Proprietary software developed for ONTC by O2i–IRUS Software Corporation.  
All rights reserved.

---

## 🎯 Project Status

The frontend is integrated with the backend's Postman collection but has **not been verified against a running backend**. See [API_INTEGRATION_REPORT.md](API_INTEGRATION_REPORT.md).

### Current State
- ✅ 216 source files
- ✅ All UI screens implemented
- ✅ All 44 endpoints in the collection integrated
- ⏳ Other functions disabled until the backend provides them ([MISSING_BACKEND_APIS.md](MISSING_BACKEND_APIS.md))
- ✅ Full role-based access control
- ✅ PWA with offline support
- ✅ E2E test coverage

See [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md) for detailed feature status.

---

**Built with ❤️ for railway operations**

## ONTC review, 28 December 2026

Start with [project audit](PROJECT_AUDIT.md), [Appendix E matrix](RFP_COMPLIANCE_MATRIX.md) and [frontend evidence](FRONTEND_AUDIT.md). Feature descriptions above include design scope and synthetic demonstrations. Confirm live availability against [API coverage](API_INTEGRATION_REPORT.md).

[Architecture](ARCHITECTURE.md) | [API handoff](API_DOCUMENTATION.md) | [Security](SECURITY_AND_PRIVACY.md) | [Delivery plan](IMPLEMENTATION_PLAN.md) | [Deployment](DEPLOYMENT_GUIDE.md) | [Training](USER_GUIDE.md) | [Recovery](SUPPORT_AND_DR_RUNBOOK.md)
