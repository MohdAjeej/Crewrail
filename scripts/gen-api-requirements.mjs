// Generates API_REQUIREMENTS.md, API_ENDPOINT_MAPPING.md and MISSING_BACKEND_APIS.md from the single source of truth: src/lib/api/endpoints.ts
// Usage: node scripts/gen-api-requirements.mjs   (Node ≥ 22.6, uses built-in TypeScript type stripping)
import { writeFileSync } from 'node:fs';
import { endpoints } from '../src/lib/api/endpoints.ts';

const rows = Object.entries(endpoints).map(([id, e]) => ({ id, ...e }));
const avail = rows.filter((r) => r.status === 'available');
const prop = rows.filter((r) => r.status === 'proposed');
const modules = [...new Set(rows.map((r) => r.module))];
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

const out = (name, md) => writeFileSync(new URL(`../${name}`, import.meta.url), md);
const generated = '> **Generated** from `src/lib/api/endpoints.ts` by `npm run docs:api`. Do not edit by hand.';

// ── API_REQUIREMENTS.md: the cross-cutting contract ──
out('API_REQUIREMENTS.md', `# CrewRail — API Requirements

${generated}

The frontend calls the backend **only** through the endpoint registry. An endpoint is either:

- **Available** (${avail.length}): in the backend's Postman collection, saved as \`docs/crewrail.postman_collection.json\`. See [API_ENDPOINT_MAPPING.md](API_ENDPOINT_MAPPING.md).
- **Missing** (${prop.length}): needed by a screen, but not in the collection. The frontend never calls these. The screen says "Not available yet" and its actions are disabled. See [MISSING_BACKEND_APIS.md](MISSING_BACKEND_APIS.md).

## Cross-cutting contract

| Concern | Requirement |
|---|---|
| Identity | \`Authorization: Bearer <access token>\` on every request except \`POST /v1/auth/dev-login\` and \`GET /v1/auth/roles\`. \`X-Actor-Id\` is no longer sent. Microsoft ID tokens are never sent. |
| Roles | Read only from \`GET /v1/auth/me\`, with exact values ADMIN, DISPATCHER, SCHEDULER, SUPERVISOR, MANAGER, EMPLOYEE. Without a recognised role, sign-in fails. |
| Authorization | The backend is authoritative. The permission columns only describe what the UI shows or disables. |
| Transport | HTTPS in production. A Microsoft access token is never sent over plain HTTP to another host. |
| CORS | Unless the API is on the same origin, allow the site origin and the headers \`Authorization, Content-Type, Idempotency-Key, X-Request-Id\`. Expose \`Retry-After\` and \`x-request-id\`. |
| Idempotency | Endpoints marked ⟳ receive an \`Idempotency-Key\` (UUID). The key is reused only when the same operation is retried after an unknown outcome. |
| Errors | \`{ message }\` or RFC 7807, with optional \`errors\` as a field map or \`[{ field, message }]\`. 5xx messages are never shown to users. |
| Lists | \`T[]\`, \`{ items }\` or a Spring \`Page\` (\`content\`). |
| Time | ISO 8601 in UTC or with an offset. |
| Compliance | Eligibility, duty/rest limits, rule outcomes and awards are computed **only** by the backend. A missing value is shown as "Not provided", never as compliant, eligible or zero. |
`);

// ── API_ENDPOINT_MAPPING.md: every contract endpoint ──
let map = `# CrewRail — API Endpoint Mapping

${generated}

All ${avail.length} endpoints in the backend's Postman collection. **Status of every row: implemented, not verified against the live backend.** No backend was reachable, so no real response has been seen.

- **Payload** is exact: \`contract.test.ts\` compares paths, methods and body fields with the collection.
- **Response** is what the frontend expects. The collection has no response examples, so every shape needs confirmation.
- ⟳ means an \`Idempotency-Key\` is sent.
`;
for (const m of modules) {
  const list = avail.filter((r) => r.module === m);
  if (!list.length) continue;
  map += `\n## ${m}\n\n| Method | Endpoint | Purpose | Payload / query | Expected response (unconfirmed) | UI permission | Registry ID |\n|---|---|---|---|---|---|---|\n`;
  for (const r of list) map += `| ${r.method}${r.idempotent ? ' ⟳' : ''} | \`${r.path}\` | ${esc(r.summary)}${r.notes ? `<br><sub>${esc(r.notes)}</sub>` : ''} | ${esc(r.request) || '—'} | ${esc(r.response) || 'Unknown'} | \`${r.permission}\` | \`${r.id}\` |\n`;
}
out('API_ENDPOINT_MAPPING.md', map);

// ── MISSING_BACKEND_APIS.md: what the backend still has to provide ──
let miss = `# CrewRail — Missing Backend APIs

${generated}

${prop.length} functions have a screen but no endpoint in the Postman collection. The paths are **suggestions**, not agreed URLs, and the frontend never calls them. When the backend adds one, correct its path and fields in the registry and change \`P\` to \`A\`; the screen then turns itself on.

## Most needed

These block work that is otherwise finished. Until they exist, users must type IDs.

| Need | Blocks |
|---|---|
| List jobs | Creating vacancies and bid cycles without typing job IDs |
| List boards | Finding a board, creating vacancies |
| List calls and pending overrides | Monitoring calls; approving overrides without passing IDs by hand |
| Get and list rules, including drafts | Reviewing a rule before approving it |
| List and get bid cycles; open cycles for an employee | Tracking cycles; employees bidding without typing IDs |
| List vacation runs | Reviewing and publishing a run after signing in again |
| List an employee's notices, calls and leave | Employee workspace beyond schedule, leave requests and bids |
| Duty/rest overview | Seeing who is near a limit without opening each employee |
| Update employee profile | Editing anything except seniority and qualifications |
| Dashboard filters | Date, terminal, classification and board filters on dashboards |

## All missing functions
`;
for (const m of modules) {
  const list = prop.filter((r) => r.module === m);
  if (!list.length) continue;
  miss += `\n### ${m}\n\n| Function | Method | Suggested path | Request | Response | UI permission |\n|---|---|---|---|---|---|\n`;
  for (const r of list) miss += `| ${esc(r.summary)} | ${r.method} | \`${r.path}\` | ${esc(r.request) || '—'} | ${esc(r.response) || '—'} | \`${r.permission}\` |\n`;
}
out('MISSING_BACKEND_APIS.md', miss);
console.log(`API docs: ${avail.length} available, ${prop.length} missing`);
