import { readFileSync } from 'node:fs';
import type { BrowserContext, Request } from '@playwright/test';

/**
 * Strict stand-in for the backend, for live-mode tests. It answers only the requests in the Postman
 * collection, and only with the fields the collection or the archived backend documents. Any other path,
 * query or body field is recorded as a violation. Nothing leaves the machine.
 */
interface Item { name?: string; item?: Item[]; request?: { method: string; url: string | { raw: string }; body?: { raw?: string } } }
const walk = (i: Item): Item[] => (i.item ? i.item.flatMap(walk) : [i]);
const requests = walk(JSON.parse(readFileSync('docs/crewrail.postman_collection.json', 'utf8')) as Item).map((i) => i.request!);
const keysOf = (v: unknown): string[] => (Array.isArray(v) ? keysOf(v[0]) : v && typeof v === 'object' ? Object.keys(v).sort() : []);
const contract = requests.map((r) => {
  const raw = (typeof r.url === 'string' ? r.url : r.url.raw).replace(/^\{\{\w+\}\}/, '');
  const [path, query = ''] = raw.split('?');
  return { method: r.method, test: new RegExp(`^${path.replace(/\{\{\w+\}\}/g, '[^/]+').replace(/\./g, '\\.')}$`), literal: !path.includes('{{'), query: [...new URLSearchParams(query).keys()], body: r.body?.raw ? keysOf(JSON.parse(r.body.raw)) : null };
}).sort((a, b) => Number(b.literal) - Number(a.literal));

/** Grants published by GET /v1/auth/roles on the live service. */
const STAFF = ['employees.read', 'dashboard.read', 'org.read', 'duty-rest.read'];
export const GRANTS: Record<string, string[]> = {
  SYSTEM_ADMIN: [...STAFF, 'employees.create', 'employees.update', 'org.manage', 'schedules.read', 'schedules.manage', 'vacancies.read', 'vacancies.manage', 'crew-calling.execute', 'crew-calling.override', 'crew-calling.approve-override', 'duty-rest.record', 'rules.read', 'rules.configure', 'rules.approve', 'leave.read', 'leave.approve', 'vacation.manage', 'bidding.manage', 'integrations.manage', 'reports.read', 'reports.export', 'audit.read'],
  DISPATCHER: [...STAFF, 'duty-rest.record', 'crew-calling.execute', 'crew-calling.override', 'vacancies.read', 'vacancies.manage'],
  SCHEDULER: [...STAFF, 'org.manage', 'schedules.read', 'schedules.manage', 'vacancies.read', 'vacancies.manage', 'bidding.manage', 'vacation.manage'],
  SUPERVISOR: [...STAFF, 'reports.read', 'reports.export', 'vacancies.read', 'vacancies.manage', 'leave.read', 'leave.approve', 'crew-calling.override', 'crew-calling.execute', 'crew-calling.approve-override', 'duty-rest.record'],
  MANAGER: [...STAFF, 'audit.read', 'reports.read', 'reports.export'],
  EMPLOYEE: ['self-service.access'],
};

export const ID = { emp: 'e-1', emp2: 'e-2', term: 't-1', term2: 't-2', board: 'b-1', job: 'j-1', train: 'tr-1', vac: 'v-1', call: 'c-1', rule: 'r-1', asg: 'a-1', over: 'o-1', leave: 'l-1' };
const at = (hours: number) => new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000 + hours * 3_600_000).toISOString();

export interface Sent { method: string; path: string; body: unknown; key?: string }
export interface Stub {
  role: string;
  sent: Sent[];
  violations: string[];
  /** Replies that replace the normal one, by "METHOD /path". */
  override: Record<string, { status?: number; json?: unknown; headers?: Record<string, string> }>;
  writes: (method: string, path: string) => Sent[];
}

export async function contractStub(context: BrowserContext): Promise<Stub> {
  const s: Stub = { role: '', sent: [], violations: [], override: {}, writes: (m, p) => s.sent.filter((x) => x.method === m && x.path === p) };
  const db: Record<string, Record<string, unknown>[]> = {
    employees: [
      { id: ID.emp, number: '1001', name: 'Avery Test', craft: 'Engineer', seniorityDate: '2015-04-01', seniorityRank: 3, status: 'ACTIVE', homeTerminalId: ID.term, qualifications: ['LOCO_ENG'], restrictions: 'NONE', contactPreferences: 'SMS,EMAIL' },
      { id: ID.emp2, number: '1002', name: 'Blake Test', craft: 'Conductor', seniorityDate: '2018-04-01', seniorityRank: 9, active: true, qualifications: [] },
    ],
    terminals: [{ id: ID.term, code: 'NB', name: 'North Bay' }, { id: ID.term2, code: 'CO', name: 'Cochrane' }],
    yards: [], trains: [{ id: ID.train, number: '414', symbol: 'ONTC-414', name: 'Freight', originTerminalId: ID.term, destinationTerminalId: ID.term2, status: 'SCHEDULED' }],
    jobs: [{ id: ID.job, code: 'JOB-414', name: 'Train 414 Engineer', craft: 'Engineer', terminalId: ID.term, requiredQualifications: ['LOCO_ENG'] }],
    'assignment-types': [],
    boards: [{ id: ID.board, name: 'North Bay Spare', terminalId: ID.term, ordering: 'FIFO', members: [ID.emp] }],
    assignments: [{ id: ID.asg, employeeId: ID.emp, jobId: ID.job, trainId: ID.train, boardId: ID.board, kind: 'REGULAR', startAt: at(2), endAt: at(8) }],
    vacancies: [{ id: ID.vac, jobId: ID.job, boardId: ID.board, startAt: at(5), expectedMinutes: 480, requiredQualifications: ['LOCO_ENG'], status: 'OPEN' }],
    rules: [{ id: ID.rule, type: 'MAX_DUTY', scope: 'GLOBAL', condition: { maxHours: 12 }, outcome: 'BLOCK', effectiveFrom: '2027-01-01', effectiveTo: null, status: 'APPROVED' }],
    leave: [{ id: ID.leave, employeeId: ID.emp, type: 'PERSONAL', from: at(48), to: at(72), status: 'PENDING' }, { id: 'l-2', employeeId: ID.emp, type: 'VACATION', from: at(96), to: at(120), status: 'APPROVED' }],
    overrides: [{ overrideId: ID.over, callId: ID.call, employeeId: ID.emp2, reasonCode: 'EMERGENCY', note: 'Urgent coverage' }],
  };
  let n = 0;
  const call = { id: ID.call, vacancyId: ID.vac, mode: 'AUTO', status: 'IN_PROGRESS', attempts: [{ id: 'at-1', employeeId: ID.emp, channel: 'SMS', outcome: null }] };

  const answer = (method: string, path: string, body: Record<string, unknown>): unknown => {
    const [, root, a, b, c, d] = path.split('/');
    if (path === '/v1/auth/dev-login') { s.role = (body.roles as string[])[0]; return { accessToken: 'stub-token' }; }
    if (path === '/v1/auth/me') return { id: ID.emp, username: 'stub', name: 'Stub User', roles: [s.role] };
    if (path === '/v1/auth/permissions') return { actorId: 'stub', roles: [s.role], permissions: GRANTS[s.role], dashboards: [] };
    if (path === '/v1/auth/roles') return GRANTS;
    if (root === 'api' || (root === 'v1' && a === 'employees')) {
      if (c === 'duty-rest' || b === undefined && c === undefined && a !== 'employees') return null;
      if (path.includes('/duty-rest/history')) return [{ id: 'h-1', onDuty: at(-30), offDuty: at(-22) }];
      if (path.includes('/duty-rest')) return { employeeId: b, eligible: true, minutesWorked: 120, restMinutesRemaining: 0, nextAvailableAt: at(0), status: 'ELIGIBLE' };
      if (c === 'history') return [{ id: 'h', effectiveFrom: '2026-01-01', field: 'craft', previousValue: 'Conductor', newValue: 'Engineer', actorId: 'admin' }];
      const rec = db.employees.find((e) => e.id === b);
      if (method === 'PUT') return Object.assign(rec!, body);
      if (method === 'POST') { const e = { id: `e-${++n + 10}`, ...body }; db.employees.push(e); return e; }
      return b ? rec : db.employees;
    }
    if (a === 'me') {
      if (b === 'profile') return db.employees[0];
      if (b === 'contact-preferences') return Object.assign(db.employees[0], body);
      if (b === 'qualifications') return ['LOCO_ENG', 'AIR_BRAKE'];
      if (b === 'duty-rest') return { employeeId: ID.emp, eligible: true, minutesWorked: 120, restMinutesRemaining: 0, nextAvailableAt: at(0), status: 'ELIGIBLE' };
      if (b === 'schedule') return { employeeId: ID.emp, upcomingAssignments: [] };
      if (method === 'GET') return db.leave;
      if (d === 'cancel') return Object.assign(db.leave.find((l) => l.id === c)!, { status: 'CANCELLED' });
      const l = { id: `l-${++n + 10}`, employeeId: ID.emp, status: 'PENDING', ...body }; db.leave.push(l); return l;
    }
    if (path === '/v1/assignments/validate') return { valid: true, conflicts: [], warnings: [] };
    if (path === '/v1/rules/schema') return {};
    if (path === '/v1/rules/catalog') return db.rules;
    if (path === '/v1/vacancies/search') return db.vacancies;
    if (c === 'eligible-crew') return [{ employeeId: ID.emp, number: '1001', name: 'Avery Test', position: 1, eligible: true, reason: 'First out' }, { employeeId: ID.emp2, name: 'Blake Test', position: 2 }];
    if (a === 'calls') {
      if (b === 'overrides') { if (method === 'GET') return db.overrides; const hit = db.overrides.find((o) => o.overrideId === c); db.overrides = db.overrides.filter((o) => o !== hit); return hit; }
      if (c === 'override') return { overrideId: 'o-9', callId: b, status: 'PENDING' };
      return call;
    }
    if (a === 'leave-requests') {
      if (b === 'history') return db.leave.filter((l) => l.status !== 'PENDING');
      if (c === 'decision') return Object.assign(db.leave.find((l) => l.id === b)!, { status: body.approved ? 'APPROVED' : 'DENIED' });
      return db.leave.filter((l) => l.status === 'PENDING');
    }
    if (a === 'reports') return b === 'dashboard' ? { terminalId: null, openVacancies: 1, activeCalls: 0, pendingLeaveRequests: 1 } : '';
    if (a === 'audit') return [{ id: 'au-1', occurredAt: at(-1), actorId: 'admin', employeeId: ID.emp, eventType: 'EMPLOYEE_UPDATED', details: 'craft' }];
    if (a === 'integration') return method === 'GET' ? [{ id: 'p-1', externalEmployeeId: '1001', workDate: '2026-12-28', code: 'REG', minutes: 450 }] : { receivedCount: 1, processedCount: 1 };
    const list = db[a];
    if (!list) return { id: `x-${++n}`, status: 'DRAFT', ...body };
    if (method === 'GET') return b ? list.find((x) => x.id === b) : list;
    if (method === 'POST' && !b) { const rec = { id: `${a}-${++n + 10}`, ...(a === 'rules' ? { status: 'DRAFT' } : a === 'vacancies' ? { status: 'OPEN' } : {}), ...body }; list.push(rec); return rec; }
    const rec = list.find((x) => x.id === b)!;
    if (c === 'members') { const m = rec.members as string[]; rec.members = method === 'PUT' ? [...m, d] : m.filter((x) => x !== d); return rec; }
    if (c === 'simulate') return { ruleId: b, from: body.from, to: body.to, matchedEvents: 4, notes: ['Replayed'] };
    const status = { cancel: 'CANCELLED', escalate: 'ESCALATED', approve: 'APPROVED', schedule: 'SCHEDULED' }[c ?? ''];
    return Object.assign(rec, body, status ? { status } : {});
  };

  const check = (r: Request) => {
    const url = new URL(r.url());
    const name = `${r.method()} ${url.pathname}`;
    const def = contract.find((x) => x.method === r.method() && x.test.test(url.pathname));
    if (!def) { s.violations.push(`${name} is not in the collection`); return; }
    for (const k of url.searchParams.keys()) if (!def.query.includes(k)) s.violations.push(`${name} sends the unknown query "${k}"`);
    const raw = r.postData();
    if (!def.body) { if (raw && raw !== '{}') s.violations.push(`${name} sends a body, but the collection has none`); return; }
    const sent = keysOf(raw ? JSON.parse(raw) : null);
    if (sent.join() !== def.body.join()) s.violations.push(`${name} sends {${sent}} instead of {${def.body}}`);
  };

  await context.route(/^http:\/\/localhost:\d+\/(v1|api)\//, async (route) => {
    const r = route.request();
    const path = new URL(r.url()).pathname;
    check(r);
    const body = r.postData() ? (r.postDataJSON() as unknown) : undefined;
    if (r.method() !== 'GET') s.sent.push({ method: r.method(), path, body, key: r.headers()['idempotency-key'] });
    const o = s.override[`${r.method()} ${path}`];
    if (o) return route.fulfill({ status: o.status ?? 200, headers: o.headers, json: o.json ?? {} });
    const reply = answer(r.method(), path, (body ?? {}) as Record<string, unknown>);
    return reply === undefined ? route.fulfill({ status: 404, json: { message: 'Not found' } }) : route.fulfill({ json: reply });
  });
  return s;
}
