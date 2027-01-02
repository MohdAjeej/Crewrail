// Generates API_REQUIREMENTS.md, API_ENDPOINT_MAPPING.md and MISSING_BACKEND_APIS.md from the single source of truth: src/lib/api/endpoints.ts
// Usage: node scripts/gen-api-requirements.mjs   (Node ≥ 22.6, uses built-in TypeScript type stripping)
import { readFileSync, writeFileSync } from 'node:fs';
import { endpoints } from '../src/lib/api/endpoints.ts';

const rows = Object.entries(endpoints).map(([id, e]) => ({ id, ...e }));
const avail = rows.filter((r) => r.status === 'available' && !r.earlierContract);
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
| Roles | SYSTEM_ADMIN maps to ADMIN in the UI. Other roles are DISPATCHER, SCHEDULER, SUPERVISOR, MANAGER and EMPLOYEE. An unknown role grants no workspace. |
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

The current collection covers ${avail.length} operations. Two earlier contracts remain separate. Testing below covers method and path matching. See FRONTEND_TEST_REPORT.md for test results.

- **Payload** is exact: \`contract.test.ts\` compares paths, methods and body fields with the collection.
- **Response** is what the frontend expects. The collection has no response examples, so every shape needs confirmation.
- ⟳ means an \`Idempotency-Key\` is sent.
`;
const shared = 'features/common/ContractPanel.tsx';
const screens = {
  'vacation.allocations': ['features/leave/pages/VacationAdminPage.tsx', 'Vacation allocations'],
  'reports.forecast': ['features/reports/pages/StaffingForecastPage.tsx', 'Staffing forecast'],
  'integration.batches': [shared, 'Integration batches'],
  'integration.reconcile': [shared, 'Integration batches'],
  'audit.verify': [shared, 'Audit log'],
  'reports.run': [shared, 'Reports'],
  'reports.attendanceCsv': [shared, 'Reports'],
  'schedule.createTemplate': [shared, 'Scheduling templates'],
  'schedule.templates': [shared, 'Scheduling templates'],
  'schedule.generate': [shared, 'Scheduling templates'],
  attendance: [shared, 'Attendance and corrections'],
  mileage: [shared, 'Mileage ledger'],
  equalization: [shared, 'Mileage equalization'],
  ops: [shared, 'Operational events'],
  admin: [shared, 'Notification administration'],
  notifications: [shared, 'Delivery log'],
  privacy: [shared, 'Privacy and records'],
  continuity: [shared, 'Offline exports'],
  auth: ['lib/auth/session.ts', 'Sign in and session restoration'],
  employees: ['employees', 'Employee list and profile'],
  boards: ['boards', 'Crew boards and membership'],
  schedule: ['scheduling', 'Scheduling drawer'],
  vacancies: ['vacancies', 'Vacancies and Control Room'],
  calls: ['calling', 'Crew calling and overrides'],
  dutyRest: ['duty-rest', 'Employee duty and rest'],
  rules: ['rules', 'Rule catalogue, editor and lifecycle'],
  leave: ['leave', 'Leave review'],
  vacation: ['leave', 'Vacation administration'],
  payroll: ['attendance', 'Attendance payroll export'],
  bidding: ['bidding', 'Bid cycles and awards'],
  me: ['self-service', 'Employee self-service'],
  reports: ['reports', 'Dashboards and reports'],
  audit: ['admin', 'Audit log'],
  integration: ['employees', 'Import employees'],
  'auth.roles': ['admin', 'Users and roles'],
  'dutyRest.recordTime': ['attendance', 'Record duty time'],
  'dutyRest.history': ['features/duty-rest/components/DutyHistory.tsx', 'Duty history'],
};
const current = JSON.parse(readFileSync(new URL('../docs/crewrail.postman_collection.json', import.meta.url)));
const shape = s => s.replace('{{baseUrl}}','').split('?')[0].replace(/\{\{\w+\}\}|:\w+/g,'{}');
for (const group of current.item) {
  map += '\n## ' + group.name + '\n\n| Method | Endpoint | Frontend file | Screen | UI action | Integration status | Testing | Remaining issue |\n|---|---|---|---|---|---|---|---|\n';
  const seen = new Set();
  for (const { request } of group.item) {
    const path = shape(request.url.raw ?? request.url);
    const r = avail.find(e => e.method === request.method && shape(e.path) === path);
    if (!r) throw new Error('Missing registry entry for ' + path);
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const [area, screen] = screens[r.id] ?? screens[r.id.split('.')[0]] ?? ['master-data', 'Master data'];
    const file = area.includes('/') ? area : 'features/' + area + '/api.ts';
    if (!readFileSync(new URL('../src/' + file, import.meta.url), 'utf8').includes(r.id)) throw new Error('Check ' + r.id + ' in ' + file);
    const status = r.id === 'auth.devLogin' ? 'Development Only' : 'Integrated but Live Verification Pending';
    map += '| ' + [r.method, r.path, 'src/' + file, screen, esc(r.summary), status, 'Axios adapter and registry', 'Confirm live response'].join(' | ') + ' |\n';
  }
}
map += '\n## Request and response reference\n';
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

${prop.length} proposed operations fall outside the supplied collection. These paths describe frontend requirements and need backend confirmation. Absence from Postman does not establish that a service is unavailable on the server.

## Most needed

The following gaps limit workflows beyond the current contract.

| Need | Blocks |
|---|---|
| List calls | Monitoring calls across sessions. Pending overrides have a separate endpoint. |
| Duty/rest overview | Seeing who is near a limit without opening each employee |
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
