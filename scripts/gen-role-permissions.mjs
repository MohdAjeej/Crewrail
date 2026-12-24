// Generates ROLE_PERMISSIONS.md from src/lib/auth/permissions.ts and the route table in src/app/routes.tsx.
// Usage: node scripts/gen-role-permissions.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { PERMISSIONS, PERMISSION_GROUPS, ROLE_PERMISSIONS, ROLES, ROLE_ORDER } from '../src/lib/auth/permissions.ts';

const routesSrc = readFileSync(new URL('../src/app/routes.tsx', import.meta.url), 'utf8');
const routes = [...routesSrc.matchAll(/\[\s*'([^']+)',\s*P\.(\w+),\s*(\[[^\]]*\]|'[^']+')\s*\]/g)].map((m) => ({ path: '/' + m[1], page: m[2], perms: m[3].replace(/[[\]' ]/g, '').split(',') }));
const has = (role, p) => ROLE_PERMISSIONS[role].includes(p);

let md = `# CrewRail — Roles & Permissions

> **Generated** by \`node scripts/gen-role-permissions.mjs\` from \`src/lib/auth/permissions.ts\` and \`src/app/routes.tsx\`.

## Principles

- **The backend is authoritative.** Permissions in the browser only decide what is shown or enabled. Every protected request is re-authorised by the backend; a 403 renders an *Access denied* state and a toast.
- Effective permissions should come from \`GET /v1/me/session\` (proposed). Until it exists, the UI uses the role → permission table below (\`permissionsSource: 'role-fallback'\`).
- In production, roles come from **Microsoft Entra ID app roles** (MFA and conditional access are enforced by Entra ID policy, not by CrewRail). Users with several roles get the union of permissions.
- Employees only ever call \`/v1/me/*\` endpoints; the backend must scope those to the caller's identity.
- Sensitive data (\`pii:view\`, \`qualifications:sensitive\`) is masked unless the permission is present.
- Hard-stop compliance decisions can never be overridden from the UI, regardless of role.

## Roles

| Role | Description | Landing page | Dev actor id |
|---|---|---|---|
${ROLE_ORDER.map((r) => `| **${ROLES[r].label}** (\`${r}\`) | ${ROLES[r].description} | \`${ROLES[r].home}\` | \`${ROLES[r].actorId}\` |`).join('\n')}

## Permission matrix
`;
for (const g of PERMISSION_GROUPS) {
  md += `\n### ${g.group}\n\n| Permission | Meaning | ${ROLE_ORDER.map((r) => ROLES[r].label.split(' ')[0]).join(' | ')} |\n|---|---|${ROLE_ORDER.map(() => ':-:').join('|')}|\n`;
  for (const p of g.keys) md += `| \`${p}\` | ${PERMISSIONS[p]} | ${ROLE_ORDER.map((r) => (has(r, p) ? '✓' : '')).join(' | ')} |\n`;
}
md += `\n## Route access\n\nA route is visible when the user holds **any** of the listed permissions.\n\n| Route | Required permission(s) | ${ROLE_ORDER.map((r) => ROLES[r].label.split(' ')[0]).join(' | ')} |\n|---|---|${ROLE_ORDER.map(() => ':-:').join('|')}|\n`;
for (const r of routes) md += `| \`${r.path}\` | ${r.perms.map((p) => `\`${p}\``).join(' or ')} | ${ROLE_ORDER.map((role) => (r.perms.some((p) => p === 'authenticated' || has(role, p)) ? '✓' : '')).join(' | ')} |\n`;
writeFileSync(new URL('../ROLE_PERMISSIONS.md', import.meta.url), md);
console.log(`ROLE_PERMISSIONS.md: ${Object.keys(PERMISSIONS).length} permissions, ${routes.length} routes`);
