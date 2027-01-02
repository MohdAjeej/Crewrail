# CrewRail — API Requirements

> **Generated** from `src/lib/api/endpoints.ts` by `npm run docs:api`. Do not edit by hand.

The frontend calls the backend **only** through the endpoint registry. An endpoint is either:

- **Available** (122): in the backend's Postman collection, saved as `docs/crewrail.postman_collection.json`. See [API_ENDPOINT_MAPPING.md](API_ENDPOINT_MAPPING.md).
- **Missing** (195): needed by a screen, but not in the collection. The frontend never calls these. The screen says "Not available yet" and its actions are disabled. See [MISSING_BACKEND_APIS.md](MISSING_BACKEND_APIS.md).

## Cross-cutting contract

| Concern | Requirement |
|---|---|
| Identity | `Authorization: Bearer <access token>` on every request except `POST /v1/auth/dev-login` and `GET /v1/auth/roles`. `X-Actor-Id` is no longer sent. Microsoft ID tokens are never sent. |
| Roles | SYSTEM_ADMIN maps to ADMIN in the UI. Other roles are DISPATCHER, SCHEDULER, SUPERVISOR, MANAGER and EMPLOYEE. An unknown role grants no workspace. |
| Authorization | The backend is authoritative. The permission columns only describe what the UI shows or disables. |
| Transport | HTTPS in production. A Microsoft access token is never sent over plain HTTP to another host. |
| CORS | Unless the API is on the same origin, allow the site origin and the headers `Authorization, Content-Type, Idempotency-Key, X-Request-Id`. Expose `Retry-After` and `x-request-id`. |
| Idempotency | Endpoints marked ⟳ receive an `Idempotency-Key` (UUID). The key is reused only when the same operation is retried after an unknown outcome. |
| Errors | `{ message }` or RFC 7807, with optional `errors` as a field map or `[{ field, message }]`. 5xx messages are never shown to users. |
| Lists | `T[]`, `{ items }` or a Spring `Page` (`content`). |
| Time | ISO 8601 in UTC or with an offset. |
| Compliance | Eligibility, duty/rest limits, rule outcomes and awards are computed **only** by the backend. A missing value is shown as "Not provided", never as compliant, eligible or zero. |
