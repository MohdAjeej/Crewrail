# Frontend architecture and trust boundaries

React Router loads feature pages inside AppShell. RequireAuth checks the session and RequirePermission gates routes. The UI reads roles from /v1/auth/me. Caller and dispatcher share DISPATCHER. A separate caller role requires an approved permission map.

React components - TanStack Query - src/lib/api/client.ts - configured service. Master records, versioned rules, eligibility, conflicts, approvals, delivery receipts and audit events belong to the service. Never infer eligibility from missing fields. The frontend cannot enforce database isolation or prevent competing assignments.

MSW fixtures are for non-production demonstrations. Check [frontend architecture](FRONTEND_ARCHITECTURE.md) and [role matrix](ROLE_PERMISSIONS.md) before changing a screen.
