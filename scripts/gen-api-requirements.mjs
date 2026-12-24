// Generates API_REQUIREMENTS.md from the single source of truth: src/lib/api/endpoints.ts
// Usage: node scripts/gen-api-requirements.mjs   (Node ≥ 22.6, uses built-in TypeScript type stripping)
import { writeFileSync } from 'node:fs';
import { endpoints } from '../src/lib/api/endpoints.ts';

const rows = Object.entries(endpoints).map(([id, e]) => ({ id, ...e }));
const avail = rows.filter((r) => r.status === 'available');
const prop = rows.filter((r) => r.status === 'proposed');
const modules = [...new Set(rows.map((r) => r.module))];
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

let md = `# CrewRail — API Requirements

> **Generated** from \`src/lib/api/endpoints.ts\` by \`node scripts/gen-api-requirements.mjs\`. Do not edit by hand.

The frontend calls the backend **only** through this registry. Each endpoint is either:

- **Available** — present in the backend team's *Crew Rail API* Postman collection (base \`http://localhost:8082\`). In \`hybrid\` mode these always go to the real backend.
- **Proposed** — needed by a screen in the specification but not yet in the Postman collection. In \`hybrid\`/\`mock\` mode (development only) these are served by Mock Service Worker with synthetic data and every screen using them shows a **MOCK** badge. In production (\`live\`) they are called on the backend and the UI shows a normal error state until the backend implements them.

| | Count |
|---|---|
| Available (Postman) | ${avail.length} |
| Proposed (backend work required) | ${prop.length} |
| **Total** | **${rows.length}** |

## Cross-cutting contract

| Concern | Requirement |
|---|---|
| Identity | Every request sends \`X-Actor-Id\` (current Postman contract). When Entra ID is enabled the request also carries \`Authorization: Bearer <access token>\` for the configured API scope. The backend must validate the token and **must not trust \`X-Actor-Id\` alone in production**. |
| Authorization | The backend is authoritative for every protected action. The permission column below is what the UI uses to hide/disable controls only. |
| Idempotency | Endpoints marked ⟳ receive an \`Idempotency-Key\` (UUID) header; the backend must de-duplicate retries. |
| Correlation | Every request sends \`X-Request-Id\`; please echo it as \`x-request-id\` on errors (shown to users for support). |
| Errors | RFC 7807 problem+json preferred: \`{ title, detail, status, errors?: [{ field, message }] \\| { field: string[] } }\`. 400/422 → field errors on forms; 409 → business conflict shown verbatim; 5xx messages are never shown raw. |
| Lists | Either \`T[]\`, \`{ items: T[] }\` or Spring \`Page<T>\` (\`content\`) are accepted. |
| Time | All timestamps ISO-8601 with offset/UTC. The UI renders in \`America/Toronto\` explicitly. |
| Compliance | Eligibility, duty/rest limits, rule outcomes, award allocation and hard stops are computed **only** by the backend. The UI displays results and explanations verbatim. |
| Payroll | Export of time events only; no pay calculations are performed or expected by the UI. |

## Endpoints by module
`;
for (const m of modules) {
  md += `\n### ${m}\n\n| Status | Method | Path | Permission | Purpose | Request | Response | Notes |\n|---|---|---|---|---|---|---|---|\n`;
  for (const r of rows.filter((x) => x.module === m)) {
    md += `| ${r.status === 'available' ? '✅ Available' : '🟡 Proposed'}${r.idempotent ? ' ⟳' : ''} | ${r.method} | \`${r.path}\` | \`${r.permission}\` | ${esc(r.summary)} | ${esc(r.request) || '—'} | ${esc(r.response) || '—'} | ${esc(r.notes) || ''} <sub>\`${r.id}\`</sub> |\n`;
  }
}
md += `\n## Open questions for the backend team\n
1. **Session & permissions** — please add \`GET /v1/me/session\` returning effective permissions so the UI stops relying on the role→permission fallback table.
2. **Entra ID** — confirm the API app registration, scope name (\`VITE_ENTRA_API_SCOPE\`) and app-role values (the UI maps roles containing Admin / Dispatch|Caller / Schedul / Supervis / Manag / Employee|Crew).
3. **Pagination** — \`GET /api/employees\` and \`GET /v1/audit\` need server-side paging/filtering for production volumes.
4. **Real-time** — an SSE stream (\`GET /v1/events\`) for vacancy/call/board/compliance events; the UI polls until then.
5. **Response shapes** — the Postman collection documents request bodies only. Response models in \`src/types/domain.ts\` are inferred and annotated \`// Postman\`; normalisers in each \`features/*/api.ts\` tolerate alternate field names, but the shapes should be confirmed.
6. **Override hard stops** — confirm \`POST /v1/calls/:id/override\` rejects hard-stop overrides with 409 (the UI never offers approval for them).
7. **Segregation of duties** — confirm \`POST /v1/rules/:id/approve\` returns 403 when the approver authored the rule.
`;
writeFileSync(new URL('../API_REQUIREMENTS.md', import.meta.url), md);
console.log(`API_REQUIREMENTS.md: ${avail.length} available, ${prop.length} proposed`);
