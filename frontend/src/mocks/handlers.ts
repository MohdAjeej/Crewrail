import { assignmentReceipt } from './db';
/**
 * DEVELOPMENT-ONLY Mock Service Worker handlers, keyed by endpoint id.
 * They emulate backend behaviour so the UI can be exercised; they make no real calls,
 * send no messages and are never presented to users as real operations.
 */
import { http, HttpResponse, delay, type HttpResponseResolver } from 'msw';
import { addMinutes, differenceInCalendarDays, parseISO } from 'date-fns';
import type * as D from '@/types/domain';
import { endpoints, type EndpointId } from '@/lib/api/endpoints';
import { env } from '@/lib/env';
import { DEV_ACCOUNTS } from '@/lib/auth/devAccounts';
import { ROLE_PERMISSIONS, ROLES } from '@/lib/auth/permissions';
import { type MockEmployee, type MockRule, db, ensureSeeded, eligibleFor, computeAwards, nextId, terminalName, employeeName, helpers } from './db';
import { runReport } from './reports';
import { emitMockEvent } from './events';
import { REGISTER_KEYS, firstStatus, registerStore } from './registers';
import type { RegisterKey } from '@/features/register/types';

type Resolver = HttpResponseResolver<Record<string, string>, D.Id | never, never>;
const json = <T,>(data: T, status = 200) => HttpResponse.json(data as never, { status });
const notFound = (what: string) => HttpResponse.json({ message: `${what} not found` }, { status: 404 });
const bad = (message: string, errors?: Record<string, string>) => HttpResponse.json({ message, errors }, { status: 422 });
const MOCK_ACTORS: Record<D.RoleKey, string> = { ADMIN: 'admin-1', DISPATCHER: 'dispatcher-1', SCHEDULER: 'scheduler-1', SUPERVISOR: 'supervisor-1', MANAGER: 'manager-1', EMPLOYEE: 'emp-0001' };
const TOKEN_PREFIX = 'mock-token.';
/** Role carried by the token this mock backend issued, as the real backend would read it from its JWT. */
const tokenRole = (req: Request) => {
  const role = req.headers.get('Authorization')?.replace(`Bearer ${TOKEN_PREFIX}`, '') as D.RoleKey | undefined;
  return role && role in MOCK_ACTORS ? role : null;
};
const actor = (req: Request) => { const r = tokenRole(req); return r ? MOCK_ACTORS[r] : 'anonymous'; };
const q = (req: Request) => new URL(req.url).searchParams;
const body = async <T,>(req: Request): Promise<T> => {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
};
const iso = () => new Date().toISOString();
const csv = (v: unknown, sep = ',') => (typeof v === 'string' ? v.split(sep).map((x) => x.trim()).filter((x) => x && x !== 'NONE') : []);
/** Employee as the backend's contract writes it: channels and restrictions are text. */
const employeeOut = (e: MockEmployee) => ({ ...e, restrictions: e.restrictions.join('; ') || 'NONE', contactPreferences: e.contactPreferences ? [...new Set([e.contactPreferences.primary, ...e.contactPreferences.channels])].join(',') : undefined });
const contactIn = (v: unknown): D.ContactPreferences | undefined => { const channels = csv(v) as D.ContactChannel[]; return channels.length ? { primary: channels[0], channels, quietHours: null } : undefined; };
/** Assignment as the contract writes it: startAt / endAt. */
const assignmentOut = ({ start, end, ...a }: D.Assignment) => ({ ...a, startAt: start, endAt: end });

function audit(eventType: string, actorId: string, extra: Partial<D.AuditEvent> = {}) {
  db.audit.unshift({ id: nextId('aud'), at: iso(), actor: actorId, eventType, ...extra });
}
function activity(kind: D.ActivityItem['kind'], actorName: string, action: string, target: string) {
  db.activity.unshift({ id: nextId('act'), at: iso(), actor: actorName, action, target, kind });
}

function meId(req: Request) {
  const a = actor(req);
  return db.employees.some((e) => e.id === a) ? a : db.employees[0].id;
}

function crud<K extends 'yards' | 'trains' | 'jobs' | 'positions' | 'assignmentTypes'>(key: K, prefix: string) {
  type T = (typeof db)[K][number];
  return {
    list: (() => json(db[key])) as Resolver,
    create: (async ({ request }) => {
      const b = await body<Omit<T, 'id'>>(request);
      const rec = { ...b, id: nextId(prefix) } as T;
      (db[key] as T[]).push(rec);
      audit(`${prefix}_CREATED`, actor(request), { entityType: prefix, entityId: rec.id, newValue: rec });
      return json(rec, 201);
    }) as Resolver,
    update: (async ({ request, params }) => {
      const list = db[key] as T[];
      const idx = list.findIndex((r) => r.id === params.id);
      if (idx < 0) return notFound(prefix);
      const prev = list[idx];
      list[idx] = { ...prev, ...(await body<Partial<T>>(request)), id: prev.id };
      audit(`${prefix}_UPDATED`, actor(request), { entityType: prefix, entityId: prev.id, previousValue: prev, newValue: list[idx] });
      return json(list[idx]);
    }) as Resolver,
  };
}

function dashboard(): D.DashboardReport {
  const days = 14;
  const series = <T,>(fn: (d: Date, i: number) => T) => Array.from({ length: days }, (_, i) => fn(helpers.subDays(new Date(), days - 1 - i), i));
  const label = (d: Date) => d.toISOString().slice(5, 10);
  const total = db.employees.filter((e) => e.status !== 'INACTIVE' && e.status !== 'TERMINATED').length;
  const by = (a: D.Availability) => db.employees.filter((e) => e.availability === a).length;
  return {
    totalEmployees: total,
    availableCrew: by('AVAILABLE'),
    onDutyCrew: by('ON_DUTY'),
    restingCrew: by('RESTING'),
    onLeave: by('ON_LEAVE') + by('BOOKED_OFF'),
    openVacancies: db.vacancies.filter((v) => ['OPEN', 'CALLING', 'ESCALATED'].includes(v.status)).length,
    filledVacancies: db.vacancies.filter((v) => v.status === 'FILLED').length,
    totalTrains: db.trains.length,
    totalTerminals: db.terminals.length,
    totalYards: db.yards.length,
    complianceAlerts: [...db.dutyRest.values()].filter((d) => d.state === 'WARNING' || d.state === 'HARD_STOP').length,
    expiringQualifications: db.qualificationRecords.filter((r) => r.expiresOn && differenceInCalendarDays(parseISO(r.expiresOn), new Date()) <= 90).length,
    activeCalls: db.calls.filter((c) => c.status === 'IN_PROGRESS').length,
    pendingLeaveRequests: db.leave.filter((l) => l.status === 'PENDING').length,
    availabilityTrend: series((d, i) => ({ date: label(d), available: 48 + ((i * 7) % 11), onDuty: 28 + ((i * 5) % 9), resting: 22 + ((i * 3) % 7), leave: 8 + (i % 4) })),
    workforceByCraft: ['Engineer', 'Conductor', 'Assistant Conductor', 'Yard Foreman', 'Trainperson'].map((c) => ({ craft: c, count: db.employees.filter((e) => e.craft === c).length })),
    vacancyTrend: series((d, i) => ({ date: label(d), opened: 6 + ((i * 5) % 7), filled: 5 + ((i * 3) % 6), unfilled: i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0 })),
    callingPerformance: series((d, i) => ({ date: label(d), accepted: 9 + ((i * 3) % 6), refused: 2 + (i % 3), noAnswer: 3 + ((i * 2) % 4), avgResponseMin: 4 + ((i * 7) % 6) })),
    coverage: db.terminals.map((t, i) => {
      const req = db.assignments.filter((a) => a.terminalId === t.id && a.start.slice(0, 10) === new Date().toISOString().slice(0, 10)).length || 10 + i;
      const cov = db.assignments.filter((a) => a.terminalId === t.id && a.employeeId && a.start.slice(0, 10) === new Date().toISOString().slice(0, 10)).length || req - 1;
      return { terminal: t.name, required: req, covered: cov };
    }),
    compliance: series((d, i) => ({ date: label(d), compliant: 92 + (i % 5), warning: 4 + ((i * 3) % 4), hardStop: i % 4 === 0 ? 2 : 1 })),
    generatedAt: iso(),
  };
}

const mockChannels = (['SMS', 'VOICE', 'EMAIL', 'IN_APP'] as const).map((channel) => ({
  channel, enabled: true, sender: channel === 'EMAIL' ? 'crew@example.test' : channel === 'IN_APP' ? '' : 'CREWRAIL', retries: 2, retryMinutes: 5, respectQuietHours: channel !== 'IN_APP', providerStatus: 'CONNECTED',
}));

/** Applies what an operational event means for the train, as the real backend would. */
function applyEvent(b: Record<string, unknown>) {
  const train = db.trains.find((t) => t.id === b.trainId);
  if (!train) return;
  if (b.type === 'DELAY') Object.assign(train, { status: 'DELAYED', delayMinutes: b.delayMinutes });
  if (b.type === 'CANCELLATION') train.status = 'CANCELLED';
  if (b.type === 'ARRIVAL') train.status = 'COMPLETED';
}

function registerHandlers(key: RegisterKey): Partial<Record<EndpointId, Resolver>> {
  const event = key.toUpperCase().replace(/\W/g, '_');
  return {
    [`${key}.list`]: (() => json(registerStore(key))) as Resolver,
    [`${key}.create`]: (async ({ request }) => {
      const b = await body<Record<string, unknown>>(request);
      const employee = db.employees.find((e) => e.id === b.employeeId);
      const rec = { ...b, ...(employee ? { employeeName: employee.name } : {}), id: nextId(key.replace(/\W/g, '-')), status: firstStatus(key), history: [{ at: iso(), actor: actor(request), action: 'CREATED' }] };
      registerStore(key).unshift(rec);
      if (key === 'ops.events') applyEvent(b);
      if (key === 'ops.events') emitMockEvent('operational.created', { id: rec.id });
      audit(`${event}_CREATED`, actor(request), { entityType: event, entityId: rec.id, newValue: b });
      return json(rec, 201);
    }) as Resolver,
    [`${key}.update`]: (async ({ request, params }) => {
      const rec = registerStore(key).find((x) => x.id === params.id);
      if (!rec) return notFound('Record');
      const b = await body<Record<string, unknown>>(request);
      Object.assign(rec, b);
      rec.history = [{ at: iso(), actor: actor(request), action: 'UPDATED' }, ...(rec.history ?? [])];
      audit(`${event}_UPDATED`, actor(request), { entityType: event, entityId: rec.id, newValue: b });
      return json(rec);
    }) as Resolver,
    [`${key}.transition`]: (async ({ request, params }) => {
      const rec = registerStore(key).find((x) => x.id === params.id);
      if (!rec) return notFound('Record');
      const b = await body<{ status: string; reason?: string }>(request);
      rec.status = b.status;
      rec.history = [{ at: iso(), actor: actor(request), action: b.status, note: b.reason ?? null }, ...(rec.history ?? [])];
      audit(`${event}_${b.status}`, actor(request), { entityType: event, entityId: rec.id, reason: b.reason });
      return json(rec);
    }) as Resolver,
  };
}

const dayList = (from: string, to: string) => {
  const n = Math.min(120, Math.max(0, differenceInCalendarDays(parseISO(to), parseISO(from))));
  return Array.from({ length: n + 1 }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
};
const rangeOf = (req: Request) => dayList(q(req).get('from') ?? iso().slice(0, 10), q(req).get('to') ?? iso().slice(0, 10));

const handlers: Partial<Record<EndpointId, Resolver>> = {
  ...Object.assign({}, ...REGISTER_KEYS.map(registerHandlers)) as Partial<Record<EndpointId, Resolver>>,
  'ops.impact': ({ params }) => {
    const e = registerStore('ops.events').find((x) => x.id === params.id);
    if (!e) return notFound('Event');
    const train = db.trains.find((t) => t.id === e.trainId);
    const hit = db.assignments.filter((a) => a.end > iso() && a.status !== 'CANCELLED' && (e.assignmentId ? a.id === e.assignmentId : e.jobId ? a.jobId === e.jobId : train ? a.trainNumber === train.symbol : false)).slice(0, 4);
    const crew = hit.filter((a) => a.employeeId).map((a) => ({ employeeId: a.employeeId!, name: a.employeeName ?? '', availability: db.employees.find((x) => x.id === a.employeeId)?.availability, availableAt: db.dutyRest.get(a.employeeId!)?.projectedAvailableAt ?? null }));
    return json({ assignments: hit, crew: [...new Map(crew.map((c) => [c.employeeId, c])).values()], vacancyIds: [] });
  },
  'dutyRest.history': ({ request }) => json(rangeOf(request).filter((d) => d <= iso().slice(0, 10)).map((date, i) => ({ date, dutyMinutes: i % 3 === 2 ? 0 : 420 + ((i * 37) % 180), restMinutes: i % 3 === 2 ? 1440 : 600 + ((i * 23) % 120), state: i % 9 === 4 ? 'WARNING' : 'RESTED', ruleVersion: 'duty-rest-v4' }))),
  'rules.setEnabled': async ({ request, params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    if (!r) return notFound('Rule');
    const b = await body<{ enabled: boolean; reason: string }>(request);
    r.status = b.enabled ? 'ACTIVE' : 'DISABLED';
    audit(b.enabled ? 'RULE_ENABLED' : 'RULE_DISABLED', actor(request), { entityType: 'RULE', entityId: r.id, reason: b.reason });
    return json(r);
  },
  'rules.validate': async ({ request }) => {
    const b = await body<Partial<D.Rule>>(request);
    const same = db.rules.filter((r) => r.id !== b.id && r.type === b.type && r.status === 'ACTIVE');
    return json({ valid: !same.length, conflicts: same.map((r) => ({ ruleId: r.id, ruleName: r.name, message: 'Same rule type is already active for an overlapping period' })), warnings: [] });
  },
  'leave.record': async ({ request }) => {
    const b = await body<{ employeeId: string; type: D.LeaveType; from: string; to: string; note: string }>(request);
    if (!db.employees.some((e) => e.id === b.employeeId)) return bad('Employee not found', { employeeId: 'Unknown employee' });
    const l: D.LeaveRequest = { ...b, id: nextId('LV'), employeeName: employeeName(b.employeeId), status: 'PENDING', submittedAt: iso() };
    db.leave.unshift(l);
    audit('LEAVE_RECORDED', actor(request), { entityType: 'LEAVE', entityId: l.id, newValue: b });
    return json(l, 201);
  },
  'notices.acknowledgements': () => json({ recipients: 120, acknowledged: db.employees.slice(0, 9).map((e) => ({ employeeId: e.id, name: e.name, at: iso() })) }),
  'admin.channels': () => json(mockChannels),
  'admin.updateChannel': async ({ request, params }) => {
    const c = mockChannels.find((x) => x.channel === params.channel);
    if (!c) return notFound('Channel');
    Object.assign(c, await body(request));
    audit('CHANNEL_UPDATED', actor(request), { entityType: 'CHANNEL', entityId: c.channel });
    return json(c);
  },
  'privacy.createRequest': async ({ request }) => {
    const b = await body<{ kind: D.PrivacyRequest['kind']; employeeId: string; detail: string }>(request);
    const r: D.PrivacyRequest = { id: nextId('PR'), kind: b.kind, employeeName: employeeName(b.employeeId), detail: b.detail, submittedAt: iso(), dueAt: helpers.addDays(new Date(), 30).toISOString(), status: 'RECEIVED' };
    db.privacyRequests.unshift(r);
    return json(r, 201);
  },
  'privacy.updateRetention': async ({ request, params }) => {
    const r = db.retention.find((x) => x.id === params.id);
    if (!r) return notFound('Policy');
    const { reason, ...b } = await body<Partial<D.RetentionPolicy> & { reason?: string }>(request);
    Object.assign(r, b);
    audit('RETENTION_UPDATED', actor(request), { entityType: 'RETENTION', entityId: r.id, reason });
    return json(r);
  },
  'privacy.releaseHold': ({ params }) => {
    const h = db.holds.find((x) => x.id === params.id);
    if (!h) return notFound('Hold');
    h.status = 'RELEASED';
    return json(h);
  },
  'service.info': () => json({
    environment: 'Mock', version: '0.0.0-mock', releasedAt: null,
    components: [{ name: 'API', status: 'OPERATIONAL', since: null }, { name: 'Notification gateway', status: 'DEGRADED', since: iso() }],
    availability: { targetPercent: null, last30DaysPercent: null, maintenanceWindow: null },
    dataLocations: [{ purpose: 'Sample record', provider: 'Mock', region: 'None', country: null }],
    support: { hours: null, email: 'support@example.test', phone: null, severities: [{ level: 'Critical', definition: 'Crew calling is not possible', response: null, restoration: null }] },
    recovery: { backupFrequency: null, lastBackupAt: null, lastRestoreTestAt: null, rpo: null, rto: null },
  }),
  'reports.forecast': ({ request }) => json(rangeOf(request).map((date, i) => { const required = 60 + ((i * 7) % 15); const available = 66 + ((i * 5) % 9) - (i % 7 === 3 ? 8 : 0); return { date, required, available, shortage: Math.max(0, required - available) }; })),
  'integrations.updateSchedule': async ({ request, params }) => {
    const i = db.integrations.find((x) => x.key === params.key);
    if (!i) return notFound('Integration');
    i.syncSchedule = await body(request);
    return json(i);
  },
  'integrations.sync': ({ params }) => {
    const i = db.integrations.find((x) => x.key === params.key);
    if (!i) return notFound('Integration');
    i.lastSyncAt = iso();
    const run: D.SyncRun = { id: nextId('RUN'), integration: i.key, startedAt: iso(), finishedAt: null, processed: 0, rejected: 0, status: 'RUNNING' };
    db.syncRuns.unshift(run);
    return json(run, 202);
  },
  'me.qualifications': ({ request }) => json(db.qualificationRecords.filter((r) => r.employeeId === meId(request))),
  'analytics.demand': ({ request }) => json(rangeOf(request).map((date, i) => { const forecast = 62 + ((i * 7) % 13); return { date, actual: date < iso().slice(0, 10) ? forecast + (i % 5) - 2 : null, forecast, low: forecast - 5, high: forecast + 6 }; })),
  'analytics.shortages': () => json(db.terminals.slice(0, 4).map((t, i) => ({ terminalName: t.name, craft: i % 2 ? 'Conductor' : 'Engineer', weekOf: helpers.addDays(new Date(), i * 7).toISOString().slice(0, 10), required: 14 + i, available: 12 + (i % 3), shortage: Math.max(0, 2 + i - (i % 3)) }))),
  'analytics.fatigue': () => json(db.employees.slice(0, 12).map((e, i) => { const score = 20 + ((i * 17) % 75); return { employeeId: e.id, employeeName: e.name, score, level: score > 70 ? 'HIGH' : score > 45 ? 'MODERATE' : 'LOW', factors: score > 70 ? ['Night duty', 'Short rest'] : score > 45 ? ['Early start'] : [], evaluatedAt: iso(), modelVersion: 'sample-model' }; })),
  // ── Session / shell ──
  'auth.devLogin': async ({ request }) => {
    const b = await body<{ username?: string; name?: string; roles?: string[] }>(request);
    const role = (b.roles?.[0] === 'SYSTEM_ADMIN' ? 'ADMIN' : b.roles?.[0]) as D.RoleKey | undefined;
    if (!role || !(role in MOCK_ACTORS)) return bad('Unknown role', { roles: 'Unknown role' });
    return json({ accessToken: `${TOKEN_PREFIX}${role}` });
  },
  'auth.roles': () => json(Object.fromEntries(Object.keys(MOCK_ACTORS).map((r) => [r === 'ADMIN' ? 'SYSTEM_ADMIN' : r, ROLE_PERMISSIONS[r as D.RoleKey]]))),
  'auth.permissions': ({ request }) => {
    const role = tokenRole(request);
    return role ? json({ roles: [role], permissions: db.rolePermissions.get(role) ?? ROLE_PERMISSIONS[role] }) : json({ message: 'Not signed in' }, 401);
  },
  'auth.me': ({ request }) => {
    const role = tokenRole(request);
    if (!role) return json({ message: 'Not signed in' }, 401);
    const a = MOCK_ACTORS[role];
    const perms = db.rolePermissions.get(role) ?? ROLE_PERMISSIONS[role];
    return json({ id: a, roles: [role === 'ADMIN' ? 'SYSTEM_ADMIN' : role], permissions: perms, terminals: ['ALL'], employeeId: role === 'EMPLOYEE' ? a : undefined, username: DEV_ACCOUNTS[role].username, name: role === 'EMPLOYEE' ? employeeName(a) : DEV_ACCOUNTS[role].name });
  },
  'search.global': ({ request }) => {
    const term = (q(request).get('q') ?? '').toLowerCase().trim();
    if (!term) return json({ results: [] });
    const results = [
      ...db.employees.filter((e) => e.name.toLowerCase().includes(term) || e.number.toLowerCase().includes(term)).slice(0, 6).map((e) => ({ type: 'Employee', id: e.id, label: e.name, sublabel: `${e.number} · ${e.craft} · ${e.homeTerminalName}`, href: `/employees/${e.id}` })),
      ...db.trains.filter((t) => t.symbol.toLowerCase().includes(term) || t.number.includes(term)).slice(0, 4).map((t) => ({ type: 'Train', id: t.id, label: t.symbol, sublabel: `${t.origin} → ${t.destination} · ${t.status}`, href: `/master/trains?focus=${t.id}` })),
      ...db.vacancies.filter((v) => v.id.toLowerCase().includes(term) || (v.jobName ?? '').toLowerCase().includes(term)).slice(0, 4).map((v) => ({ type: 'Vacancy', id: v.id, label: `${v.id} · ${v.position}`, sublabel: `${v.jobName} · ${v.status}`, href: `/vacancies/${v.id}` })),
      ...db.boards.filter((b) => b.name.toLowerCase().includes(term)).slice(0, 4).map((b) => ({ type: 'Board', id: b.id, label: b.name, sublabel: `${b.type} · ${b.members.length} members`, href: `/boards/${b.id}` })),
      ...db.terminals.filter((t) => t.name.toLowerCase().includes(term) || t.code.toLowerCase() === term).map((t) => ({ type: 'Terminal', id: t.id, label: t.name, sublabel: `Terminal ${t.code}`, href: `/master/terminals` })),
    ];
    return json({ results });
  },
  'notifications.list': () => json(db.notifications),
  'notifications.markRead': async ({ request }) => {
    const b = await body<{ ids: string[] | 'ALL' }>(request);
    db.notifications.forEach((n) => {
      if (b.ids === 'ALL' || b.ids?.includes(n.id)) n.read = true;
    });
    return json({ ok: true });
  },
  'activity.list': () => json(db.activity.slice(0, 20)),

  // ── Employees ──
  'employees.list': () => json(db.employees),
  'employees.get': ({ params }) => {
    const e = db.employees.find((x) => x.id === params.id);
    return e ? json(employeeOut(e)) : notFound('Employee');
  },
  'employees.create': async ({ request }) => {
    const b = await body<D.EmployeeInput>(request);
    if (db.employees.some((e) => e.number === b.number)) return bad('Employee number already exists', { number: 'Already in use' });
    const e: MockEmployee = { availability: 'AVAILABLE', restrictions: [], status: 'ACTIVE', ...b, seniorityRank: b.seniorityRank ?? 0, id: nextId('emp'), homeTerminalName: terminalName(b.homeTerminalId) };
    db.employees.push(e);
    db.employeeHistory.set(e.id, [{ id: nextId('hist'), effectiveFrom: e.joiningDate ?? iso().slice(0, 10), field: 'Employment status', previous: '—', next: e.status, changedBy: actor(request), reason: 'Created in CrewRail' }]);
    audit('EMPLOYEE_CREATED', actor(request), { entityType: 'EMPLOYEE', entityId: e.id, employee: e.name, newValue: b });
    return json(e, 201);
  },
  'employees.update': async ({ request, params }) => {
    const e = db.employees.find((x) => x.id === params.id);
    if (!e) return notFound('Employee');
    const wire = await body<Partial<D.EmployeeInput> & { effectiveFrom?: string; reason?: string }>(request);
    const b = { ...wire, restrictions: csv(wire.restrictions, ';'), contactPreferences: contactIn(wire.contactPreferences) };
    const hist = db.employeeHistory.get(e.id) ?? [];
    for (const [k, v] of Object.entries(b)) {
      if (k === 'effectiveFrom' || k === 'reason') continue;
      const prev = (e as unknown as Record<string, unknown>)[k];
      if (JSON.stringify(prev) !== JSON.stringify(v)) hist.unshift({ id: nextId('hist'), effectiveFrom: b.effectiveFrom ?? iso().slice(0, 10), field: k, previous: Array.isArray(prev) ? prev.join(', ') : typeof prev === 'object' && prev ? JSON.stringify(prev) : String(prev ?? '—'), next: Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—'), changedBy: actor(request), reason: b.reason ?? 'Profile update' });
    }
    Object.assign(e, b, { homeTerminalName: terminalName(b.homeTerminalId ?? e.homeTerminalId) });
    db.employeeHistory.set(e.id, hist);
    audit('EMPLOYEE_UPDATED', actor(request), { entityType: 'EMPLOYEE', entityId: e.id, employee: e.name, newValue: wire, reason: b.reason });
    return json(employeeOut(e));
  },
  'employees.updateSeniority': async ({ request, params }) => {
    const e = db.employees.find((x) => x.id === params.id);
    if (!e) return notFound('Employee');
    const b = await body<{ seniorityDate: string; seniorityRank: number }>(request);
    const prev = { seniorityDate: e.seniorityDate, seniorityRank: e.seniorityRank };
    Object.assign(e, b);
    db.employeeHistory.get(e.id)?.unshift({ id: nextId('hist'), effectiveFrom: iso().slice(0, 10), field: 'Seniority', previous: `${prev.seniorityDate} · #${prev.seniorityRank}`, next: `${b.seniorityDate} · #${b.seniorityRank}`, changedBy: actor(request), reason: 'Seniority update' });
    audit('SENIORITY_CHANGED', actor(request), { entityType: 'EMPLOYEE', entityId: e.id, employee: e.name, previousValue: prev, newValue: b });
    return json(e);
  },
  'employees.updateQualifications': async ({ request, params }) => {
    const e = db.employees.find((x) => x.id === params.id);
    if (!e) return notFound('Employee');
    const b = await body<{ qualifications: string[] }>(request);
    const prev = e.qualifications;
    e.qualifications = b.qualifications;
    audit('QUALIFICATIONS_CHANGED', actor(request), { entityType: 'EMPLOYEE', entityId: e.id, employee: e.name, previousValue: prev, newValue: b.qualifications });
    return json(e);
  },
  'employees.history': ({ params }) => json(db.employeeHistory.get(params.id as string) ?? []),
  'employees.assignments': ({ params }) => json(db.assignments.filter((a) => a.employeeId === params.id).sort((a, b) => b.start.localeCompare(a.start))),
  'employees.attendance': ({ params }) => json(db.attendance.filter((a) => a.employeeId === params.id)),
  'employees.leave': ({ params }) => json(db.leave.filter((l) => l.employeeId === params.id)),
  'employees.boards': ({ params }) => json(db.boards.flatMap((b) => b.members.filter((m) => m.employeeId === params.id).map((m) => ({ boardId: b.id, boardName: b.name, position: m.position, type: b.type, total: b.members.length })))),

  // ── Master data ──
  'terminals.list': () => json(db.terminals),
  'terminals.create': async ({ request }) => {
    const b = await body<{ code: string; name: string }>(request);
    if (db.terminals.some((t) => t.code === b.code)) return bad('Terminal code already exists', { code: 'Already in use' });
    const t: D.Terminal = { status: 'ACTIVE', region: '', timezone: 'America/Toronto', yardCount: 0, employeeCount: 0, ...b, id: `TRM-${b.code}` };
    db.terminals.push(t);
    audit('TERMINAL_CREATED', actor(request), { entityType: 'TERMINAL', entityId: t.id, newValue: b });
    return json(t, 201);
  },
  'terminals.update': async ({ request, params }) => {
    const t = db.terminals.find((x) => x.id === params.id);
    if (!t) return notFound('Terminal');
    Object.assign(t, await body<Partial<D.Terminal>>(request));
    return json(t);
  },
  'yards.list': crud('yards', 'YRD').list,
  'yards.create': crud('yards', 'YRD').create,
  'yards.update': crud('yards', 'YRD').update,
  'trains.list': crud('trains', 'TRN').list,
  'trains.create': crud('trains', 'TRN').create,
  'trains.update': crud('trains', 'TRN').update,
  'jobs.list': crud('jobs', 'JOB').list,
  'jobs.create': crud('jobs', 'JOB').create,
  'jobs.update': crud('jobs', 'JOB').update,
  'positions.list': crud('positions', 'POS').list,
  'positions.create': crud('positions', 'POS').create,
  'positions.update': crud('positions', 'POS').update,
  'assignmentTypes.list': crud('assignmentTypes', 'AT').list,
  'assignmentTypes.create': crud('assignmentTypes', 'AT').create,
  'assignmentTypes.update': crud('assignmentTypes', 'AT').update,

  // ── Boards ──
  'boards.list': ({ request }) => {
    const t = q(request).get('terminalId');
    const type = q(request).get('type');
    return json(db.boards.filter((b) => (!t || b.terminalId === t) && (!type || b.type === type)));
  },
  'boards.get': ({ params }) => {
    const b = db.boards.find((x) => x.id === params.id);
    return b ? json(b) : notFound('Board');
  },
  'boards.create': async ({ request }) => {
    const b = await body<Partial<D.Board>>(request);
    const board: D.Board = { type: 'SPARE', status: 'ACTIVE', members: [], ordering: 'FIFO', name: '', terminalId: '', ...b, id: nextId('BRD'), terminalName: terminalName(b.terminalId), updatedAt: iso() } as D.Board;
    db.boards.push(board);
    db.boardHistory.set(board.id, []);
    audit('BOARD_CREATED', actor(request), { entityType: 'BOARD', entityId: board.id, newValue: b });
    return json(board, 201);
  },
  'boards.update': async ({ request, params }) => {
    const b = db.boards.find((x) => x.id === params.id);
    if (!b) return notFound('Board');
    Object.assign(b, await body<Partial<D.Board>>(request), { updatedAt: iso() });
    b.terminalName = terminalName(b.terminalId);
    return json(b);
  },
  'boards.addMember': ({ request, params }) => {
    const b = db.boards.find((x) => x.id === params.id);
    const e = db.employees.find((x) => x.id === params.employeeId);
    if (!b || !e) return notFound('Board or employee');
    if (b.members.some((m) => m.employeeId === e.id)) return HttpResponse.json({ message: 'Employee is already on this board' }, { status: 409 });
    const dr = db.dutyRest.get(e.id);
    b.members.push({ employeeId: e.id, name: e.name, number: e.number, position: b.members.length + 1, craft: e.craft, terminalName: e.homeTerminalName, availability: e.availability, restStatus: dr?.state ?? 'RESTED', qualificationStatus: 'VALID', mileage: 0, overtimeHours: 0, availableAt: iso(), lastAssignment: '—' });
    db.boardHistory.get(b.id)?.unshift({ at: iso(), employeeName: e.name, from: null, to: b.members.length, reason: 'Added to board', actor: actor(request) });
    audit('BOARD_MEMBER_ADDED', actor(request), { entityType: 'BOARD', entityId: b.id, employee: e.name });
    emitMockEvent('board.updated', { boardId: b.id });
    return json(b);
  },
  'boards.removeMember': ({ request, params }) => {
    const b = db.boards.find((x) => x.id === params.id);
    if (!b) return notFound('Board');
    const m = b.members.find((x) => x.employeeId === params.employeeId);
    b.members = b.members.filter((x) => x.employeeId !== params.employeeId).map((x, i) => ({ ...x, position: i + 1 }));
    if (m) db.boardHistory.get(b.id)?.unshift({ at: iso(), employeeName: m.name, from: m.position, to: null, reason: q(request).get('reason') ?? 'Removed from board', actor: actor(request) });
    emitMockEvent('board.updated', { boardId: b.id });
    return json(b);
  },
  'boards.history': ({ params }) => json(db.boardHistory.get(params.id as string) ?? []),
  'boards.snapshot': ({ params, request }) => {
    const b = db.boards.find((x) => x.id === params.id);
    if (!b) return notFound('Board');
    const at = q(request).get('at') ?? iso();
    const shift = Math.abs(Math.round((Date.now() - new Date(at).getTime()) / 3600000)) % Math.max(1, b.members.length);
    const rotated = [...b.members.slice(shift), ...b.members.slice(0, shift)].map((m, i) => ({ ...m, position: i + 1 }));
    return json({ ...b, members: rotated, updatedAt: at });
  },

  // ── Seniority & qualifications ──
  'seniority.roster': ({ request }) => {
    const sp = q(request);
    const craft = sp.get('craft');
    const terminal = sp.get('terminalId');
    const district = sp.get('district');
    const rows: D.SeniorityEntry[] = db.employees
      .filter((e) => e.status !== 'TERMINATED' && (!craft || e.craft === craft) && (!terminal || e.homeTerminalId === terminal))
      .map((e) => ({ employeeId: e.id, name: e.name, number: e.number, craft: e.craft, terminalId: e.homeTerminalId, terminalName: e.homeTerminalName, district: ['TRM-NB', 'TRM-EN'].includes(e.homeTerminalId ?? '') ? 'SOUTH' : 'NORTH', seniorityDate: e.seniorityDate, rank: e.seniorityRank }))
      .filter((r) => !district || r.district === district)
      .sort((a, b) => a.craft.localeCompare(b.craft) || a.rank - b.rank);
    return json(rows);
  },
  'seniority.districts': () => json([{ code: 'SOUTH', name: 'Southern District', terminals: ['NB', 'EN'] }, { code: 'NORTH', name: 'Northern District', terminals: ['CO', 'TI', 'MO'] }]),
  'seniority.tieBreakers': () => json(db.tieBreakers),
  'seniority.updateTieBreakers': async ({ request }) => {
    db.tieBreakers = await body<D.TieBreakerRule[]>(request);
    audit('TIE_BREAKERS_UPDATED', actor(request), { newValue: db.tieBreakers });
    return json(db.tieBreakers);
  },
  'qualifications.catalogue': () => json(db.qualificationDefs),
  'qualifications.createDef': async ({ request }) => {
    const d = await body<D.QualificationDef>(request);
    if (db.qualificationDefs.some((x) => x.code === d.code)) return bad('Code already exists', { code: 'Already in use' });
    db.qualificationDefs.push(d);
    return json(d, 201);
  },
  'qualifications.records': ({ request }) => {
    const sp = q(request);
    const emp = sp.get('employeeId');
    const within = sp.get('expiringWithinDays');
    const kind = sp.get('kind');
    const a = actor(request);
    const canSensitive = !a.startsWith('dispatcher') && !a.startsWith('scheduler') && !a.startsWith('manager');
    const rows = db.qualificationRecords
      .filter((r) => (!emp || r.employeeId === emp) && (!kind || r.kind === kind))
      .filter((r) => !within || (r.expiresOn && differenceInCalendarDays(parseISO(r.expiresOn), new Date()) <= Number(within)))
      .map((r) => (r.sensitive && !canSensitive ? { ...r, name: 'Restricted qualification', code: 'RESTRICTED', issuedOn: '', evidence: null } : r));
    return json(rows);
  },
  'qualifications.uploadEvidence': async ({ request, params }) => {
    const r = db.qualificationRecords.find((x) => x.id === params.id);
    if (!r) return notFound('Record');
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    r.evidence = { fileName: file instanceof File ? file.name : 'evidence.pdf', uploadedAt: iso() };
    r.verification = 'PENDING';
    return json(r);
  },
  'qualifications.verify': async ({ request, params }) => {
    const r = db.qualificationRecords.find((x) => x.id === params.id);
    if (!r) return notFound('Record');
    const b = await body<{ verification: D.VerificationStatus }>(request);
    r.verification = b.verification;
    audit('QUALIFICATION_VERIFIED', actor(request), { employee: r.employeeName, newValue: b });
    return json(r);
  },

  // ── Scheduling ──
  'schedule.list': ({ request }) => {
    const sp = q(request);
    const from = sp.get('from');
    const to = sp.get('to');
    const t = sp.get('terminalId');
    const e = sp.get('employeeId');
    return json(db.assignments.filter((a) => (!from || a.end >= from) && (!to || a.start <= to) && (!t || a.terminalId === t) && (!e || a.employeeId === e)).map(assignmentOut));
  },
  'schedule.validate': async ({ request }) => {
    const wire = await body<Partial<D.Assignment> & { startAt?: string; endAt?: string }>(request);
    const b = { ...wire, start: wire.startAt ?? wire.start, end: wire.endAt ?? wire.end };
    const conflicts: string[] = [];
    const warnings: string[] = [];
    if (b.employeeId && b.start && b.end) {
      const overlap = db.assignments.find((a) => a.id !== b.id && a.employeeId === b.employeeId && a.status !== 'CANCELLED' && a.start < b.end! && a.end > b.start!);
      if (overlap) conflicts.push(`Overlaps ${overlap.jobName} (${overlap.start.slice(11, 16)}–${overlap.end.slice(11, 16)} UTC)`);
      const dr = db.dutyRest.get(b.employeeId);
      if (dr?.state === 'HARD_STOP') conflicts.push('Employee in hard-stop rest; projected availability after start');
      if (dr?.state === 'WARNING') warnings.push('Employee within 2h of 24h duty limit');
      const e = db.employees.find((x) => x.id === b.employeeId);
      const pos = db.positions.find((p) => p.name === b.position);
      const missing = pos?.requiredQualifications.filter((qq) => !e?.qualifications.includes(qq)) ?? [];
      if (missing.length) conflicts.push(`Missing qualifications: ${missing.join(', ')}`);
      if (e?.restrictions.length) warnings.push(`Restriction on file: ${e.restrictions[0]}`);
    }
    if (!b.employeeId) warnings.push('No employee assigned — assignment will be uncovered');
    return json<D.ScheduleValidation>({ valid: conflicts.length === 0, conflicts, warnings, ruleVersion: 'DUTY-REST v2026.3' });
  },
  'schedule.create': async ({ request }) => {
    const b = await body<{ employeeId: string; jobId: string; trainId?: string; boardId?: string; kind: D.Assignment['kind']; startAt: string; endAt: string }>(request);
    const job = db.jobs.find((j) => j.id === b.jobId);
    if (!job) return bad('Unknown job', { jobId: 'Job not found' });
    if (!b.employeeId || !b.startAt || !b.endAt) return bad('Employee, start and end are required');
    const a: D.Assignment = { id: nextId('ASG'), employeeId: b.employeeId, jobId: b.jobId, jobName: job.name, trainId: b.trainId, trainNumber: db.trains.find((t) => t.id === b.trainId)?.symbol, boardId: b.boardId, kind: b.kind, status: 'PLANNED', position: job.positions?.[0] ?? '', start: b.startAt, end: b.endAt, terminalId: job.terminalId, employeeName: employeeName(b.employeeId), terminalName: terminalName(job.terminalId), warnings: b.employeeId ? [] : ['Uncovered — no employee assigned'] };
    db.assignments.push(a);
    activity('ASSIGNMENT', actor(request), 'created assignment', `${a.jobName} · ${a.position}`);
    audit('ASSIGNMENT_CREATED', actor(request), { entityType: 'ASSIGNMENT', entityId: a.id, employee: a.employeeName, newValue: b });
    return json(assignmentOut(a), 201);
  },
  'schedule.update': async ({ request, params }) => {
    const a = db.assignments.find((x) => x.id === params.id);
    if (!a) return notFound('Assignment');
    const prev = { ...a };
    Object.assign(a, await body<Partial<D.Assignment>>(request));
    a.employeeName = a.employeeId ? employeeName(a.employeeId) : null;
    audit('ASSIGNMENT_UPDATED', actor(request), { entityType: 'ASSIGNMENT', entityId: a.id, previousValue: { start: prev.start, employee: prev.employeeName }, newValue: { start: a.start, employee: a.employeeName } });
    return json(assignmentOut(a));
  },
  'schedule.cancel': async ({ request, params }) => {
    const a = db.assignments.find((x) => x.id === params.id);
    if (!a) return notFound('Assignment');
    a.status = 'CANCELLED';
    audit('ASSIGNMENT_CANCELLED', actor(request), { entityType: 'ASSIGNMENT', entityId: a.id, reason: (await body<{ reason?: string }>(request)).reason });
    return json(assignmentOut(a));
  },
  'schedule.replacement': async ({ request, params }) => {
    const a = db.assignments.find((x) => x.id === params.id);
    if (!a) return notFound('Assignment');
    const b = await body<{ reason: string }>(request);
    const board = db.boards.find((x) => x.terminalId === a.terminalId) ?? db.boards[0];
    const v: D.Vacancy = { id: nextId('VAC'), jobId: a.jobId ?? '', jobName: a.jobName, trainNumber: a.trainNumber, boardId: board.id, boardName: board.name, terminalId: a.terminalId, terminalName: a.terminalName, position: a.position, startAt: a.start, expectedMinutes: Math.round((new Date(a.end).getTime() - new Date(a.start).getTime()) / 60000), requiredQualifications: db.positions.find((p) => p.name === a.position)?.requiredQualifications ?? [], status: 'OPEN', priority: 'HIGH', reason: b.reason, createdAt: iso(), filledBy: null };
    db.vacancies.unshift(v);
    a.employeeId = null;
    a.employeeName = null;
    a.warnings = ['Replacement requested — vacancy ' + v.id];
    emitMockEvent('vacancy.created', { id: v.id });
    return json(v, 201);
  },
  'schedule.templates': () => json(db.templates),
  'schedule.createTemplate': async ({ request }) => {
    const t = { ...(await body<Omit<D.ScheduleTemplate, 'id'>>(request)), id: nextId('TPL') };
    db.templates.push(t);
    return json(t, 201);
  },
  'schedule.applyTemplate': async ({ params }) => {
    const t = db.templates.find((x) => x.id === params.id);
    if (!t) return notFound('Template');
    return json({ created: t.slots.length * 7, conflicts: ['Train PBX-421 Engineer on Sat: employee on approved leave'] });
  },

  // ── Vacancies ──
  'vacancies.listOpen': ({ request }) => {
    const status = q(request).get('status');
    const list = status ? db.vacancies.filter((v) => status.split(',').includes(v.status)) : db.vacancies.filter((v) => ['OPEN', 'CALLING', 'ESCALATED'].includes(v.status));
    return json(list);
  },
  'vacancies.all': () => json(db.vacancies),
  'vacancies.get': ({ params }) => {
    const v = db.vacancies.find((x) => x.id === params.id);
    return v ? json(v) : notFound('Vacancy');
  },
  'vacancies.create': async ({ request }) => {
    const b = await body<Partial<D.Vacancy>>(request);
    const job = db.jobs.find((j) => j.id === b.jobId);
    const board = db.boards.find((x) => x.id === b.boardId);
    if (!board) return bad('Unknown board', { boardId: 'Board not found' });
    const v: D.Vacancy = { status: 'OPEN', priority: 'NORMAL', requiredQualifications: [], expectedMinutes: 480, startAt: iso(), jobId: '', boardId: '', ...b, id: nextId('VAC'), jobName: job?.name ?? b.jobId, trainNumber: db.trains.find((t) => t.id === job?.trainId)?.symbol, boardName: board.name, terminalId: board.terminalId, terminalName: terminalName(board.terminalId), createdAt: iso(), filledBy: null } as D.Vacancy;
    db.vacancies.unshift(v);
    activity('VACANCY', actor(request), 'created vacancy', `${v.jobName} · ${v.position ?? ''}`);
    audit('VACANCY_CREATED', actor(request), { entityType: 'VACANCY', entityId: v.id, newValue: b });
    emitMockEvent('vacancy.created', { id: v.id });
    return json(v, 201);
  },
  'vacancies.eligibleCrew': ({ params }) => {
    const v = db.vacancies.find((x) => x.id === params.id);
    return v ? json(eligibleFor(v)) : notFound('Vacancy');
  },
  'vacancies.history': ({ params }) => {
    const v = db.vacancies.find((x) => x.id === params.id);
    if (!v) return notFound('Vacancy');
    const call = db.calls.find((c) => c.vacancyId === v.id);
    const events: D.AuditEvent[] = [
      { id: 'h1', at: v.createdAt ?? iso(), actor: 'dispatcher-1', eventType: 'VACANCY_CREATED', reason: v.reason },
      ...(call ? [{ id: 'h2', at: call.startedAt, actor: call.startedBy ?? 'system', eventType: 'CALL_STARTED', explanation: `Mode ${call.mode}` }] : []),
      ...(call?.attempts ?? []).filter((a) => a.outcome).map((a) => ({ id: a.id, at: a.respondedAt ?? a.startedAt, actor: a.recordedBy ?? 'system', eventType: `ATTEMPT_${a.outcome}`, employee: a.employeeName, explanation: `${a.channel} attempt #${a.sequence}` })),
      ...(v.status === 'ESCALATED' ? [{ id: 'h9', at: iso(), actor: 'system', eventType: 'VACANCY_ESCALATED', explanation: `Escalation level ${v.escalationLevel}` }] : []),
    ];
    return json(events.sort((a, b) => b.at.localeCompare(a.at)));
  },
  'vacancies.cancel': async ({ request, params }) => {
    const v = db.vacancies.find((x) => x.id === params.id);
    if (!v) return notFound('Vacancy');
    v.status = 'CANCELLED';
    audit('VACANCY_CANCELLED', actor(request), { entityType: 'VACANCY', entityId: v.id, reason: (await body<{ reason: string }>(request)).reason });
    emitMockEvent('vacancy.updated', { id: v.id });
    return json(v);
  },
  'vacancies.escalate': async ({ request, params }) => {
    const v = db.vacancies.find((x) => x.id === params.id);
    if (!v) return notFound('Vacancy');
    v.status = 'ESCALATED';
    v.escalationLevel = (v.escalationLevel ?? 0) + 1;
    audit('VACANCY_ESCALATED', actor(request), { entityType: 'VACANCY', entityId: v.id, reason: (await body<{ note: string }>(request)).note });
    emitMockEvent('vacancy.updated', { id: v.id });
    return json(v);
  },

  // ── Calling ──
  'calls.list': () => json([...db.calls].sort((a, b) => b.startedAt.localeCompare(a.startedAt))),
  'calls.get': ({ params }) => {
    const c = db.calls.find((x) => x.id === params.id);
    return c ? json(c) : notFound('Call');
  },
  'calls.start': async ({ request }) => {
    const b = await body<{ vacancyId: string; mode: D.CallMode; employeeId?: string; channels?: D.ContactChannel[] }>(request);
    const v = db.vacancies.find((x) => x.id === b.vacancyId);
    if (!v) return notFound('Vacancy');
    const existing = db.calls.find((c) => c.vacancyId === v.id && (c.status === 'IN_PROGRESS' || c.status === 'AWAITING_APPROVAL'));
    if (existing) return HttpResponse.json({ message: 'A call is already in progress for this vacancy' }, { status: 409 });
    const cands = eligibleFor(v).filter((c) => c.eligible);
    const first = b.mode === 'MANUAL' && b.employeeId ? eligibleFor(v).find((c) => c.employeeId === b.employeeId) : cands[0];
    if (!first) return bad('No eligible candidates — escalate or request override');
    if (b.mode === 'MANUAL' && !first.eligible) return HttpResponse.json({ message: `${first.name} is not eligible: ${first.exclusionReasons[0]}. Request an override instead.` }, { status: 422 });
    const call: D.Call = {
      id: nextId('CALL'),
      vacancyId: v.id,
      mode: b.mode,
      status: 'IN_PROGRESS',
      startedAt: iso(),
      startedBy: actor(request),
      vacancyLabel: `${v.trainNumber ?? v.jobName} · ${v.position}`,
      attempts: [{ id: nextId('att'), sequence: 1, employeeId: first.employeeId, employeeName: first.name, channel: b.mode === 'MANUAL' ? 'VOICE' : (b.channels?.[0] ?? 'SMS'), startedAt: iso(), deliveryStatus: 'QUEUED', outcome: null }],
    };
    db.calls.unshift(call);
    v.status = 'CALLING';
    v.activeCallId = call.id;
    activity('CALL', actor(request), `started ${b.mode.toLowerCase()} call for`, call.vacancyLabel ?? v.id);
    audit('CALL_STARTED', actor(request), { entityType: 'CALL', entityId: call.id, explanation: `Mode ${b.mode}; first candidate ${first.name} (rank ${first.rank})` });
    emitMockEvent('call.updated', { id: call.id, vacancyId: v.id });
    return json(call, 201);
  },
  'calls.recordOutcome': async ({ request, params }) => {
    const c = db.calls.find((x) => x.id === params.id);
    const a = c?.attempts.find((x) => x.id === params.attemptId);
    if (!c || !a) return notFound('Call attempt');
    const b = await body<{ outcome: D.CallOutcome; note?: string }>(request);
    a.outcome = b.outcome;
    a.note = b.note;
    a.respondedAt = iso();
    a.recordedBy = actor(request);
    a.deliveryStatus = b.outcome === 'INVALID_NUMBER' ? 'FAILED' : 'DELIVERED';
    advanceCall(c);
    audit('CALL_OUTCOME_RECORDED', actor(request), { entityType: 'CALL', entityId: c.id, employee: a.employeeName, newValue: b });
    return json(c);
  },
  'calls.advance': ({ params }) => {
    const c = db.calls.find((x) => x.id === params.id);
    if (!c) return notFound('Call');
    c.status = 'IN_PROGRESS';
    nextAttempt(c);
    return json(c);
  },
  'calls.cancel': async ({ request, params }) => {
    const c = db.calls.find((x) => x.id === params.id);
    if (!c) return notFound('Call');
    c.status = 'CANCELLED';
    const v = db.vacancies.find((x) => x.id === c.vacancyId);
    if (v && v.status === 'CALLING') v.status = 'OPEN';
    audit('CALL_CANCELLED', actor(request), { entityId: c.id, reason: (await body<{ reason: string }>(request)).reason });
    emitMockEvent('call.updated', { id: c.id });
    return json(c);
  },
  'calls.overrides': ({ request }) => {
    const st = q(request).get('status') ?? 'PENDING';
    return json(db.overrides.filter((o) => o.status === st));
  },
  'calls.requestOverride': async ({ request, params }) => {
    const b = await body<{ employeeId: string; reasonCode: string; note: string }>(request);
    const c = db.calls.find((x) => x.id === params.id);
    if (!c) return notFound('Call');
    const hard = db.dutyRest.get(b.employeeId)?.state === 'HARD_STOP';
    const o: D.OverrideRequest = { id: nextId('OVR'), callId: c.id, employeeId: b.employeeId, employeeName: employeeName(b.employeeId), reasonCode: b.reasonCode, note: b.note, status: 'PENDING', requestedBy: actor(request), requestedAt: iso(), hardStop: hard };
    db.overrides.unshift(o);
    db.approvals.unshift({ id: nextId('APR'), kind: 'CALL_OVERRIDE', title: `Call override — ${c.vacancyLabel}`, requestedBy: actor(request), employee: o.employeeName, submittedAt: iso(), reasonCode: b.reasonCode, explanation: b.note, ruleVersion: 'DUTY-REST v2026.3', level: 1, levelsRequired: 1, status: 'PENDING', hardStop: hard, history: [{ at: iso(), actor: actor(request), action: 'Submitted' }], sourceId: o.id });
    audit('OVERRIDE_REQUESTED', actor(request), { entityType: 'CALL', entityId: c.id, employee: o.employeeName, reason: b.reasonCode, explanation: b.note });
    return json({ overrideId: o.id, callId: c.id, status: o.status }, 201);
  },
  'calls.approveOverride': ({ request, params }) => {
    const o = db.overrides.find((x) => x.id === params.id);
    if (!o) return notFound('Override');
    if (o.hardStop) return HttpResponse.json({ message: 'Hard-stop compliance decisions cannot be overridden (DUTY-REST v2026.3).' }, { status: 409 });
    o.status = 'APPROVED';
    audit('OVERRIDE_APPROVED', actor(request), { entityId: o.id, employee: o.employeeName, approver: actor(request) });
    return json(o);
  },

  // ── Duty & rest ──
  'dutyRest.status': ({ params }) => {
    const d = db.dutyRest.get(params.id as string);
    return d ? json({ ...d, evaluatedAt: iso() }) : notFound('Duty/rest status');
  },
  'dutyRest.projection': ({ params, request }) => {
    const d = db.dutyRest.get(params.id as string);
    if (!d) return notFound('Duty/rest status');
    const sp = q(request);
    const start = sp.get('start') ?? iso();
    const minutes = Number(sp.get('minutes') ?? 480);
    const used = d.windows[0].usedMinutes;
    const limit = d.windows[0].limitMinutes;
    const violations: string[] = [];
    if (d.state === 'HARD_STOP' && d.projectedAvailableAt && new Date(d.projectedAvailableAt) > new Date(start)) violations.push(`Required rest not complete until ${d.projectedAvailableAt}`);
    if ((d.state === 'ON_DUTY' || d.state === 'WARNING') && used + minutes > limit) violations.push(`Would exceed 24h on-duty limit by ${used + minutes - limit} min`);
    if (d.windows[1].usedMinutes + minutes > d.windows[1].limitMinutes) violations.push('Would exceed 7-day rolling limit');
    const projected: D.DutyProjection = { start, minutes, allowed: violations.length === 0, projectedState: violations.length ? 'HARD_STOP' : used + minutes > limit - 120 ? 'WARNING' : 'ON_DUTY', projectedEnd: addMinutes(new Date(start), minutes).toISOString(), violations, ruleVersion: d.ruleVersion, explanation: violations.length ? 'Assignment not permitted by current duty/rest rules.' : 'Assignment is within all rolling duty windows.' };
    return json(projected);
  },
  'dutyRest.overview': ({ request }) => {
    const t = q(request).get('terminalId');
    const st = q(request).get('state');
    return json([...db.dutyRest.values()].filter((d) => {
      const e = db.employees.find((x) => x.id === d.employeeId);
      return (!t || e?.homeTerminalId === t) && (!st || d.state === st);
    }));
  },
  'dutyRest.recordTime': async ({ request }) => {
    const b = await body<D.TimeRecord>(request);
    if (new Date(b.offDuty) <= new Date(b.onDuty)) return bad('Off-duty must be after on-duty', { offDuty: 'Must be after on-duty time' });
    const rec = { ...b, id: nextId('tr') };
    db.timeRecords.push(rec);
    audit('TIME_RECORDED', actor(request), { employee: employeeName(b.employeeId), newValue: b });
    return json(rec, 201);
  },

  // ── Rules ──
  'rules.active': ({ request }) => {
    const date = q(request).get('date') ?? iso().slice(0, 10);
    return json(db.rules.filter((r) => r.status === 'ACTIVE' && r.effectiveFrom <= date && (!r.effectiveTo || r.effectiveTo >= date)));
  },
  'rules.all': () => json(db.rules),
  'rules.get': ({ params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    return r ? json(r) : notFound('Rule');
  },
  'rules.draft': async ({ request }) => {
    const b = await body<Partial<D.Rule>>(request);
    const r: MockRule = { name: b.type ?? 'New rule', category: 'DUTY_HOURS', conditions: [], priority: 3, condition: {}, scope: 'GLOBAL', type: 'CUSTOM', outcome: 'WARNING', effectiveFrom: iso().slice(0, 10), ...b, id: nextId('RULE'), status: 'DRAFT', version: 1, createdBy: actor(request), createdAt: iso(), approvedBy: null } as MockRule;
    db.rules.unshift(r);
    audit('RULE_DRAFTED', actor(request), { entityType: 'RULE', entityId: r.id, ruleVersion: 'v1', newValue: b });
    return json(r, 201);
  },
  'rules.update': async ({ request, params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    if (!r) return notFound('Rule');
    if (!['DRAFT', 'SIMULATED'].includes(r.status)) return HttpResponse.json({ message: 'Only draft rules can be edited; create a new version instead.' }, { status: 409 });
    Object.assign(r, await body<Partial<D.Rule>>(request), { status: 'DRAFT', version: r.version + 1 });
    return json(r);
  },
  'rules.simulate': async ({ request, params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    if (!r) return notFound('Rule');
    const b = await body<{ from: string; to: string }>(request);
    const days = Math.max(1, differenceInCalendarDays(parseISO(b.to), parseISO(b.from)) + 1);
    const byDay = Array.from({ length: Math.min(days, 31) }, (_, i) => {
      const before = helpers.int(2, 9);
      return { date: helpers.addDays(parseISO(b.from), i).toISOString().slice(0, 10), before, after: Math.max(0, before + helpers.int(-2, 4)) };
    });
    const sim: D.RuleSimulation = { matchedEvents: null, notes: [], ruleId: r.id, from: b.from, to: b.to, evaluatedAssignments: days * 64, affectedEmployees: helpers.int(4, 30), violationsBefore: byDay.reduce((s, d) => s + d.before, 0), violationsAfter: byDay.reduce((s, d) => s + d.after, 0), hardStopsAfter: r.outcome === 'HARD_STOP' ? helpers.int(1, 12) : 0, byDay, samples: db.employees.slice(0, 6).map((e) => ({ employeeName: e.name, assignment: helpers.pick(db.trains).symbol, before: 'Eligible', after: helpers.pick(['Eligible', 'Warning', r.outcome === 'HARD_STOP' ? 'Hard stop' : 'Deprioritised']) })) };
    if (r.status === 'DRAFT') r.status = 'SIMULATED';
    audit('RULE_SIMULATED', actor(request), { entityType: 'RULE', entityId: r.id, ruleVersion: `v${r.version}` });
    return json(sim);
  },
  'rules.approve': ({ request, params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    if (!r) return notFound('Rule');
    if (r.status === 'DRAFT') return HttpResponse.json({ message: 'Rule must be simulated before approval' }, { status: 409 });
    if (r.createdBy === actor(request)) return HttpResponse.json({ message: 'Segregation of duties: the author cannot approve their own rule' }, { status: 403 });
    r.status = 'APPROVED';
    r.approvedBy = actor(request);
    r.approvedAt = iso();
    audit('RULE_APPROVED', actor(request), { entityType: 'RULE', entityId: r.id, ruleVersion: `v${r.version}`, approver: actor(request) });
    return json(r);
  },
  'rules.schedule': async ({ request, params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    if (!r) return notFound('Rule');
    if (r.status !== 'APPROVED') return HttpResponse.json({ message: 'Only approved rules can be scheduled' }, { status: 409 });
    const b = await body<{ effectiveFrom?: string }>(request);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.effectiveFrom ?? '')) return bad('Effective date is required', { effectiveFrom: 'Use yyyy-MM-dd' });
    r.effectiveFrom = b.effectiveFrom!;
    r.status = r.effectiveFrom <= iso().slice(0, 10) ? 'ACTIVE' : 'SCHEDULED';
    return json(r);
  },
  'rules.versions': ({ params }) => {
    const r = db.rules.find((x) => x.id === params.id);
    if (!r) return notFound('Rule');
    return json(Array.from({ length: r.version }, (_, i) => {
      const v = r.version - i;
      const c = r.conditions[0];
      const thr = typeof c?.threshold === 'number' ? c.threshold - i : c?.threshold;
      return { ...r, version: v, status: i === 0 ? r.status : 'RETIRED', conditions: c ? [{ ...c, threshold: thr }] : [], condition: c ? { [c.field]: thr } : {}, createdAt: helpers.subDays(new Date(), 30 * (i + 1)).toISOString(), effectiveFrom: helpers.subDays(new Date(), 30 * (i + 1)).toISOString().slice(0, 10) };
    }));
  },
  'rules.schema': () => json({ types: [
    { type: 'MAX_DUTY', category: 'DUTY_HOURS', fields: [{ key: 'maxHours', label: 'Maximum hours', unit: 'HOURS' }, { key: 'onDutyRolling24h', label: 'On duty (rolling 24h)', unit: 'HOURS' }, { key: 'onDutyRolling7d', label: 'On duty (rolling 7d)', unit: 'HOURS' }, { key: 'onDutyRolling28d', label: 'On duty (rolling 28d)', unit: 'HOURS' }, { key: 'timeToLimit', label: 'Time to limit', unit: 'MINUTES' }] },
    { type: 'MIN_REST', category: 'REST_PERIOD', fields: [{ key: 'restAfterDuty', label: 'Rest after duty', unit: 'HOURS' }, { key: 'restAtAwayTerminal', label: 'Rest at away terminal', unit: 'HOURS' }] },
    { type: 'CALL_ORDER', category: 'CALLING_ORDER', fields: [{ key: 'boardPosition', label: 'Board position', unit: 'RANK' }, { key: 'responseWindow', label: 'Response window', unit: 'MINUTES' }] },
    { type: 'MAX_MILEAGE', category: 'MILEAGE', fields: [{ key: 'mileagePeriod', label: 'Mileage in pay period', unit: 'MILES' }] },
    { type: 'OT_EQUALIZE', category: 'OVERTIME', fields: [{ key: 'overtimeDeviation', label: 'Overtime deviation from board average', unit: 'HOURS' }] },
    { type: 'REQ_TERRITORY', category: 'QUALIFICATIONS', fields: [{ key: 'territoryQualified', label: 'Territory qualified', unit: 'NONE' }, { key: 'daysToExpiry', label: 'Days to qualification expiry', unit: 'DAYS' }] },
    { type: 'SEN_TIEBREAK', category: 'SENIORITY', fields: [{ key: 'seniorityDateEqual', label: 'Seniority date equal', unit: 'NONE' }] },
    { type: 'MARKUP_WINDOW', category: 'AVAILABILITY', fields: [{ key: 'markupAfterLeave', label: 'Mark-up after leave', unit: 'HOURS' }] },
    { type: 'BOOKOFF_NOTICE', category: 'LEAVE', fields: [{ key: 'noticeBeforeStart', label: 'Notice before start', unit: 'HOURS' }] },
    { type: 'MAX_CONCURRENT_VAC', category: 'VACATION_ALLOCATION', fields: [{ key: 'concurrentAbsences', label: 'Concurrent absences', unit: 'COUNT' }] },
    { type: 'BID_SENIORITY', category: 'JOB_BIDDING', fields: [{ key: 'seniorityRank', label: 'Seniority rank', unit: 'RANK' }] },
  ] }),

  // ── Leave & vacation ──
  'leave.pending': () => json(db.leave.filter((l) => l.status === 'PENDING')),
  'leave.history': () => json(db.leave.filter((l) => l.status !== 'PENDING')),
  'leave.calendar': () => json(db.leave.filter((l) => l.status === 'APPROVED' || l.status === 'PENDING')),
  'leave.availability': () => json(Array.from({ length: 28 }, (_, i) => {
    const d = helpers.addDays(new Date(), i);
    const dd = d.toISOString().slice(0, 10);
    const onLeave = db.leave.filter((l) => l.status === 'APPROVED' && l.from.slice(0, 10) <= dd && l.to.slice(0, 10) >= dd).length + (i % 4);
    return { date: dd, available: 70 - onLeave - (i % 6), onLeave, bookedOff: i % 3, limit: 9 };
  })),
  'leave.decide': async ({ request, params }) => {
    const l = db.leave.find((x) => x.id === params.id);
    if (!l) return notFound('Leave request');
    if (l.status !== 'PENDING') return HttpResponse.json({ message: 'Request already decided' }, { status: 409 });
    const b = await body<{ approved: boolean; note?: string }>(request);
    l.status = b.approved ? 'APPROVED' : 'DENIED';
    l.decidedBy = actor(request);
    l.decisionNote = b.note ?? null;
    audit('LEAVE_DECIDED', actor(request), { entityType: 'LEAVE', entityId: l.id, employee: l.employeeName, previousValue: { status: 'PENDING' }, newValue: { status: l.status }, reason: b.note });
    activity('LEAVE', actor(request), b.approved ? 'approved leave for' : 'denied leave for', l.employeeName ?? l.employeeId);
    return json(l);
  },
  'vacation.runs': () => json(db.vacationRuns),
  'vacation.previewRun': async ({ request }) => {
    const b = await body<{ craft: string; terminalId: string; year: number }>(request);
    const emps = db.employees.filter((e) => e.craft === b.craft).sort((a, c) => a.seniorityRank - c.seniorityRank).slice(0, 12);
    const run: D.VacationRun = { id: nextId('VR'), ...b, status: 'PREVIEW', createdAt: iso(), allocations: emps.map((e, k) => ({ employeeId: e.id, employeeName: e.name, seniorityRank: e.seniorityRank, weeks: [0, 1].map((w) => { const s = helpers.addDays(new Date(`${b.year}-01-04`), (k * 4 + w) * 7); return { start: s.toISOString().slice(0, 10), end: helpers.addDays(s, 6).toISOString().slice(0, 10), choice: k < 8 ? w + 1 : null }; }), preferenceHonouredPct: k < 8 ? 100 : 60 })), conflicts: ['1 employee has no preferences on file — allocated by system'] };
    db.vacationRuns.unshift(run);
    return json(run, 201);
  },
  'vacation.publishRun': ({ request, params }) => {
    const r = db.vacationRuns.find((x) => x.id === params.id);
    if (!r) return notFound('Vacation run');
    if (r.status !== 'PREVIEW') return HttpResponse.json({ message: 'Only preview runs can be published' }, { status: 409 });
    r.status = 'PUBLISHED';
    audit('VACATION_RUN_PUBLISHED', actor(request), { entityId: r.id, approver: actor(request) });
    return json(r);
  },
  'vacation.reverse': ({ params }) => {
    const r = db.vacationRuns.find((x) => x.id === params.id);
    if (!r) return notFound('Vacation run');
    if (r.status !== 'PREVIEW') return HttpResponse.json({ message: 'Published runs cannot be reversed from CrewRail' }, { status: 409 });
    r.status = 'REVERSED';
    return json(r);
  },
  'vacation.allocate': async ({ request, params }) => {
    const r = db.vacationRuns.find((x) => x.id === params.id);
    const a = r?.allocations.find((x) => x.employeeId === params.employeeId);
    if (!r || !a) return notFound('Allocation');
    const b = await body<{ weeks: { start: string; end: string }[]; reason: string }>(request);
    a.weeks = b.weeks.map((w) => ({ ...w, choice: null }));
    a.note = `Manual allocation: ${b.reason}`;
    return json(r);
  },
  'vacation.settings': () => json(db.vacationSettings),
  'vacation.updateSettings': async ({ request }) => {
    Object.assign(db.vacationSettings, await body<object>(request));
    return json(db.vacationSettings);
  },
  'vacation.preferences': () => json(db.employees.slice(0, 20).map((e, i) => ({ employeeId: e.id, employeeName: e.name, seniorityRank: e.seniorityRank, craft: e.craft, submitted: i % 6 !== 5, choices: i % 6 === 5 ? [] : [1, 2, 3].map((c) => ({ choice: c, start: helpers.addDays(new Date('2027-06-07'), (i + c * 3) * 7).toISOString().slice(0, 10) })) }))),

  // ── Attendance ──
  'attendance.list': ({ request }) => {
    const date = q(request).get('date');
    return json(db.attendance.filter((a) => !date || a.date === date));
  },
  'attendance.manual': async ({ request }) => {
    const b = await body<Partial<D.AttendanceRecord> & { reason: string }>(request);
    const rec: D.AttendanceRecord = { id: nextId('att'), employeeId: b.employeeId!, employeeName: employeeName(b.employeeId), date: b.date!, orderedAt: b.orderedAt ?? null, onDutyAt: b.onDutyAt ?? null, offDutyAt: b.offDutyAt ?? null, workedMinutes: b.onDutyAt && b.offDutyAt ? Math.round((new Date(b.offDutyAt).getTime() - new Date(b.onDutyAt).getTime()) / 60000) : 0, status: 'PRESENT', source: 'MANUAL', approval: 'PENDING' };
    db.attendance.unshift(rec);
    return json(rec, 201);
  },
  'attendance.corrections': () => json(db.corrections),
  'attendance.requestCorrection': async ({ request }) => {
    const b = await body<Omit<D.TimeCorrection, 'id' | 'status' | 'employeeName'>>(request);
    const c: D.TimeCorrection = { ...b, id: nextId('tc'), employeeName: employeeName(b.employeeId), status: 'PENDING' };
    db.corrections.unshift(c);
    return json(c, 201);
  },
  'attendance.decide': async ({ request, params }) => {
    const b = await body<{ approved: boolean; kind: string }>(request);
    const status: D.RequestStatus = b.approved ? 'APPROVED' : 'DENIED';
    for (const list of [db.attendance, db.mileage, db.overtime] as { id: string; approval: D.RequestStatus }[][]) {
      const r = list.find((x) => x.id === params.id);
      if (r) r.approval = status;
    }
    const c = db.corrections.find((x) => x.id === params.id);
    if (c) c.status = status;
    audit('TIME_APPROVAL_DECIDED', actor(request), { entityId: params.id as string, newValue: { status } });
    return json({ id: params.id, status });
  },
  'mileage.list': () => json(db.mileage),
  'overtime.list': () => json(db.overtime),
  'equalization.summary': () => json(db.boards.slice(0, 6).flatMap((b) => {
    const avg = b.members.reduce((s, m) => s + (m.overtimeHours ?? 0), 0) / Math.max(1, b.members.length);
    return b.members.slice(0, 6).map((m) => ({ employeeId: m.employeeId, employeeName: m.name, boardName: b.name, overtimeHours: m.overtimeHours, mileage: m.mileage, deviationPct: avg ? Math.round((((m.overtimeHours ?? 0) - avg) / avg) * 100) : 0 }));
  })),
  'payroll.export': ({ request }) => {
    const sp = q(request);
    const from = sp.get('from') ?? '';
    const to = sp.get('to') ?? '9999';
    const rows: D.PayrollEvent[] = db.attendance.filter((a) => a.date >= from && a.date <= to && a.workedMinutes > 0 && a.approval === 'APPROVED').map((a) => ({ employeeNumber: db.employees.find((e) => e.id === a.employeeId)?.number ?? '', employeeName: a.employeeName, date: a.date, code: a.workedMinutes > 480 ? 'REG+OT' : 'REG', hours: Math.round((a.workedMinutes / 60) * 100) / 100, miles: db.mileage.find((m) => m.employeeId === a.employeeId && m.date === a.date)?.miles }));
    return json(rows);
  },
  'payroll.batches': () => json(db.payrollBatches),

  // ── Bidding ──
  'bidding.cycles': () => json(db.bidCycles),
  'bidding.get': ({ params }) => {
    const c = db.bidCycles.find((x) => x.id === params.id);
    return c ? json(c) : notFound('Bid cycle');
  },
  'bidding.open': async ({ request }) => {
    const b = await body<{ jobIds: string[]; opens: string; closes: string; name?: string }>(request);
    if (!b.jobIds?.length) return bad('Select at least one job', { jobIds: 'Required' });
    const c: D.BidCycle = { ...b, id: nextId('BID'), status: new Date(b.opens) <= new Date() ? 'OPEN' : 'DRAFT', bidsSubmitted: 0, eligibleCount: helpers.int(15, 50) };
    db.bidCycles.unshift(c);
    audit('BID_CYCLE_OPENED', actor(request), { entityId: c.id, newValue: b });
    return json(c, 201);
  },
  'bidding.bids': ({ params }) => json(db.bids.filter((b) => b.cycleId === params.id).sort((a, b) => a.seniorityRank - b.seniorityRank)),
  'bidding.preview': ({ params }) => {
    const c = db.bidCycles.find((x) => x.id === params.id);
    if (!c) return notFound('Bid cycle');
    const awards = computeAwards(c);
    db.awards.set(c.id, awards);
    if (c.status === 'OPEN' || c.status === 'CLOSED') c.status = 'AWARDS_PREVIEWED';
    return json(awards);
  },
  'bidding.awards': ({ params }) => json(db.awards.get(params.id as string) ?? []),
  'bidding.publish': ({ request, params }) => {
    const c = db.bidCycles.find((x) => x.id === params.id);
    if (!c) return notFound('Bid cycle');
    if (c.status !== 'AWARDS_PREVIEWED') return HttpResponse.json({ message: 'Preview awards before publishing' }, { status: 409 });
    c.status = 'PUBLISHED';
    audit('BID_AWARDS_PUBLISHED', actor(request), { entityId: c.id, approver: actor(request) });
    return json(c);
  },

  // ── Self-service ──
  'me.schedule': ({ request }) => {
    const me = meId(request);
    const items: D.ScheduleItem[] = [
      ...db.assignments.filter((a) => a.employeeId === me).map((a) => ({ id: a.id, acknowledgedAt: assignmentReceipt(a), title: a.jobName, kind: a.kind === 'DEADHEAD' ? ('DEADHEAD' as const) : a.kind === 'RELIEF' ? ('RELIEF' as const) : ('ASSIGNMENT' as const), start: a.start, end: a.end, terminalName: a.terminalName, trainNumber: a.trainNumber, position: a.position, status: a.status === 'CANCELLED' ? ('CANCELLED' as const) : ('CONFIRMED' as const) })),
      ...db.leave.filter((l) => l.employeeId === me && l.status === 'APPROVED').map((l) => ({ id: l.id, title: `${l.type.toLowerCase()} leave`, kind: 'LEAVE' as const, start: l.from, end: l.to })),
    ];
    return json(items.sort((a, b) => a.start.localeCompare(b.start)));
  },
  'me.leaveRequests': ({ request }) => json(db.leave.filter((l) => l.employeeId === meId(request)).sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))),
  'me.requestLeave': async ({ request }) => {
    const b = await body<{ type: D.LeaveType; from: string; to: string; note?: string }>(request);
    if (new Date(b.to) <= new Date(b.from)) return bad('End must be after start', { to: 'Must be after start' });
    const me = meId(request);
    const l: D.LeaveRequest = { ...b, id: nextId('LV'), employeeId: me, employeeName: employeeName(me), status: 'PENDING', submittedAt: iso() };
    db.leave.unshift(l);
    db.approvals.unshift({ id: nextId('APR'), kind: 'LEAVE', title: `Leave request — ${b.type.toLowerCase()}`, requestedBy: l.employeeName ?? me, employee: l.employeeName, submittedAt: iso(), reasonCode: b.type, explanation: b.note || 'No note provided', level: 1, levelsRequired: 1, status: 'PENDING', history: [{ at: iso(), actor: l.employeeName ?? me, action: 'Submitted' }], sourceId: l.id });
    return json(l, 201);
  },
  'me.cancelLeave': ({ params }) => {
    const l = db.leave.find((x) => x.id === params.id);
    if (!l) return notFound('Leave request');
    if (l.status !== 'PENDING') return HttpResponse.json({ message: 'Only pending requests can be cancelled' }, { status: 409 });
    l.status = 'CANCELLED';
    return json(l);
  },
  'me.balances': () => json<D.LeaveBalance[]>([
    { type: 'VACATION', entitledHours: 160, usedHours: 64, pendingHours: 56, remainingHours: 40 },
    { type: 'SICK', entitledHours: 96, usedHours: 16, pendingHours: 0, remainingHours: 80 },
    { type: 'PERSONAL', entitledHours: 24, usedHours: 8, pendingHours: 0, remainingHours: 16 },
    { type: 'BOOK_OFF', entitledHours: 48, usedHours: 12, pendingHours: 0, remainingHours: 36 },
  ]),
  'me.notices': () => json(db.notices),
  'me.ackNotice': ({ params }) => {
    const n = db.notices.find((x) => x.id === params.id);
    if (!n) return notFound('Notice');
    n.acknowledgedAt = iso();
    return json(n);
  },
  'me.profile': ({ request }) => json(employeeOut(db.employees.find((e) => e.id === meId(request))!)),
  'me.updateContact': async ({ request }) => {
    const e = db.employees.find((x) => x.id === meId(request))!;
    const prefs = contactIn((await body<{ contactPreferences?: unknown }>(request)).contactPreferences);
    if (!prefs) return bad('Choose at least one channel', { contactPreferences: 'Required' });
    e.contactPreferences = prefs;
    return json(employeeOut(e));
  },
  'me.dutyRest': ({ request }) => json(db.dutyRest.get(meId(request))),
  'me.board': ({ request }) => {
    const me = meId(request);
    const rows = db.boards.flatMap((b) => b.members.filter((m) => m.employeeId === me).map((m) => ({ boardId: b.id, boardName: b.name, position: m.position, total: b.members.length, ahead: m.position - 1, estimatedCallAt: addMinutes(new Date(), (m.position - 1) * 95).toISOString() })));
    return json(rows.length ? rows : [{ boardId: db.boards[0].id, boardName: db.boards[0].name, position: 3, total: db.boards[0].members.length, ahead: 2, estimatedCallAt: addMinutes(new Date(), 190).toISOString() }]);
  },
  'me.calls': ({ request }) => {
    const me = meId(request);
    const mine = db.calls.flatMap((c) => c.attempts.filter((a) => a.employeeId === me).map((a) => ({ attemptId: a.id, callId: c.id, vacancyLabel: c.vacancyLabel, startAt: db.vacancies.find((v) => v.id === c.vacancyId)?.startAt, expiresAt: addMinutes(new Date(a.startedAt), 10).toISOString(), status: a.outcome ? 'RESPONDED' : 'PENDING', outcome: a.outcome })));
    if (!mine.some((m) => m.status === 'PENDING')) {
      const v = db.vacancies.find((x) => x.status === 'OPEN') ?? db.vacancies[0];
      mine.unshift({ attemptId: 'att-demo-1', callId: 'CALL-DEMO', vacancyLabel: `${v.trainNumber ?? v.jobName} · ${v.position}`, startAt: v.startAt, expiresAt: addMinutes(new Date(), 8).toISOString(), status: 'PENDING', outcome: null });
    }
    return json(mine);
  },
  'me.respondCall': async ({ request, params }) => {
    const b = await body<{ outcome: D.CallOutcome }>(request);
    for (const c of db.calls) {
      const a = c.attempts.find((x) => x.id === params.attemptId);
      if (a) {
        a.outcome = b.outcome;
        a.respondedAt = iso();
        a.recordedBy = 'employee';
        advanceCall(c);
      }
    }
    return json({ attemptId: params.attemptId, outcome: b.outcome });
  },
  'me.bids': ({ request }) => {
    const me = meId(request);
    return json(db.bidCycles.filter((c) => c.status !== 'DRAFT').map((c) => ({ cycle: c, jobs: db.jobs.filter((j) => c.jobIds.includes(j.id)), rankedJobIds: db.bids.find((b) => b.cycleId === c.id && b.employeeId === me)?.rankedJobIds ?? [], award: c.status === 'PUBLISHED' ? (db.awards.get(c.id) ?? []).find((a) => a.employeeId === me) ?? null : null })));
  },
  'me.submitBid': async ({ request, params }) => {
    const c = db.bidCycles.find((x) => x.id === params.cycleId);
    if (!c) return notFound('Bid cycle');
    if (c.status !== 'OPEN') return HttpResponse.json({ message: 'Bid cycle is not open' }, { status: 409 });
    const me = meId(request);
    const b = await body<{ rankedJobIds: string[] }>(request);
    const existing = db.bids.find((x) => x.cycleId === c.id && x.employeeId === me);
    if (existing) {
      existing.rankedJobIds = b.rankedJobIds;
      existing.revisions++;
      existing.submittedAt = iso();
    } else {
      const e = db.employees.find((x) => x.id === me)!;
      db.bids.push({ cycleId: c.id, employeeId: me, employeeName: e.name, seniorityRank: e.seniorityRank, rankedJobIds: b.rankedJobIds, submittedAt: iso(), revisions: 0 });
      c.bidsSubmitted = (c.bidsSubmitted ?? 0) + 1;
    }
    return json({ ok: true, submittedAt: iso() });
  },
  'me.vacationPrefs': () => json(db.vacationPrefs),
  'me.updateVacationPrefs': async ({ request }) => {
    db.vacationPrefs = await body<typeof db.vacationPrefs>(request);
    return json(db.vacationPrefs);
  },

  // ── Approvals ──
  'approvals.list': () => json(db.approvals),
  'approvals.decide': async ({ request, params }) => {
    const a = db.approvals.find((x) => x.id === params.id);
    if (!a) return notFound('Approval');
    const b = await body<{ decision: 'APPROVE' | 'REJECT' | 'ESCALATE'; reasonCode: string; explanation: string }>(request);
    if (b.decision === 'APPROVE' && a.hardStop) return HttpResponse.json({ message: 'This request would override a hard-stop compliance decision and cannot be approved.' }, { status: 409 });
    a.history.push({ at: iso(), actor: actor(request), action: b.decision === 'APPROVE' ? `Approved (level ${a.level})` : b.decision === 'REJECT' ? 'Rejected' : 'Escalated', note: b.explanation });
    if (b.decision === 'APPROVE') {
      if (a.level < a.levelsRequired) a.level++;
      else a.status = 'APPROVED';
    } else if (b.decision === 'REJECT') a.status = 'DENIED';
    else {
      a.status = 'ESCALATED';
      a.escalation = `Escalated by ${actor(request)}: ${b.explanation}`;
    }
    if (a.kind === 'LEAVE' && a.sourceId && a.status !== 'PENDING') {
      const l = db.leave.find((x) => x.id === a.sourceId);
      if (l && l.status === 'PENDING' && a.status !== 'ESCALATED') l.status = a.status === 'APPROVED' ? 'APPROVED' : 'DENIED';
    }
    audit('APPROVAL_DECIDED', actor(request), { entityId: a.id, employee: a.employee, reason: b.reasonCode, explanation: b.explanation, approver: actor(request), ruleVersion: a.ruleVersion });
    return json(a);
  },

  // ── Reports ──
  'reports.dashboard': () => json(dashboard()),
  'reports.analytics': () => {
    const base = dashboard();
    return json({ ...base, responseTimes: base.callingPerformance.map((d) => ({ date: d.date, p50: d.avgResponseMin, p90: d.avgResponseMin * 2.1 })), overtime: base.availabilityTrend.map((d, i) => ({ date: d.date, hours: 80 + ((i * 13) % 40) })), mileage: base.availabilityTrend.map((d, i) => ({ date: d.date, miles: 9000 + ((i * 731) % 2500) })), overrides: base.availabilityTrend.map((d, i) => ({ date: d.date, requested: i % 3, approved: i % 3 ? i % 2 : 0 })), demand: base.availabilityTrend.map((d, i) => ({ date: d.date, demand: 62 + ((i * 5) % 12), supply: d.available + d.onDuty - 10, forecast: i > 9 })), qualificationExpiry: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((m, i) => ({ month: m, expiring: 6 + ((i * 5) % 9) })) });
  },
  'reports.run': async ({ request }) => json(runReport(await body(request))),
  'reports.saved': () => json(db.savedReports),
  'reports.save': async ({ request }) => {
    const r = await body<D.SavedReport>(request);
    const existing = db.savedReports.findIndex((x) => x.id === r.id);
    const rec = { ...r, id: r.id || nextId('SR'), createdBy: actor(request), updatedAt: iso() };
    if (existing >= 0) db.savedReports[existing] = rec;
    else db.savedReports.unshift(rec);
    return json(rec, 201);
  },
  'reports.callLogCsv': () => {
    const rows = db.calls.flatMap((c) => c.attempts.map((a) => [c.id, c.vacancyId, c.mode, a.sequence, a.employeeName, a.channel, a.startedAt, a.outcome ?? '', a.respondedAt ?? ''].join(',')));
    return new HttpResponse(['callId,vacancyId,mode,sequence,employee,channel,startedAt,outcome,respondedAt', ...rows].join('\n'), { headers: { 'Content-Type': 'text/csv' } });
  },

  // ── Audit ──
  'audit.search': ({ request }) => {
    const sp = q(request);
    const from = sp.get('from') ?? '';
    const to = sp.get('to') ?? '9999';
    return json(db.audit.filter((a) => a.at >= from && a.at <= to));
  },

  // ── Administration ──
  'admin.users': () => json(db.users),
  'admin.updateUser': async ({ request, params }) => {
    const u = db.users.find((x) => x.id === params.id);
    if (!u) return notFound('User');
    const prev = { roles: u.roles, status: u.status };
    Object.assign(u, await body<Partial<D.AppUser>>(request));
    audit('USER_ROLE_CHANGED', actor(request), { entityId: u.id, previousValue: prev, newValue: { roles: u.roles, status: u.status } });
    return json(u);
  },
  'admin.inviteUser': async ({ request }) => {
    const b = await body<{ email: string; name: string; roles: D.RoleKey[]; terminals: string[] }>(request);
    const u: D.AppUser = { id: nextId('USR'), name: b.name, email: b.email, roles: b.roles, terminals: b.terminals, status: 'INVITED', lastSignIn: null, source: 'ENTRA_ID' };
    db.users.unshift(u);
    return json(u, 201);
  },
  'admin.roles': () => json((Object.keys(ROLES) as D.RoleKey[]).map((k) => ({ key: k, name: ROLES[k].label, description: ROLES[k].description, userCount: db.users.filter((u) => u.roles.includes(k)).length, permissions: db.rolePermissions.get(k) ?? ROLE_PERMISSIONS[k] }))),
  'admin.updateRole': async ({ request, params }) => {
    const b = await body<{ permissions: string[] }>(request);
    db.rolePermissions.set(params.key as D.RoleKey, b.permissions);
    audit('ROLE_PERMISSIONS_CHANGED', actor(request), { entityId: params.key as string, newValue: b.permissions });
    return json({ key: params.key, permissions: b.permissions });
  },
  'admin.settings': () => json(db.settings),
  'admin.updateSettings': async ({ request }) => {
    const prev = { ...db.settings };
    Object.assign(db.settings, await body<Partial<D.OrgSettings>>(request));
    audit('SETTINGS_UPDATED', actor(request), { previousValue: prev, newValue: db.settings });
    return json(db.settings);
  },
  'admin.templates': () => json(db.templatesNotif),
  'admin.updateTemplate': async ({ request, params }) => {
    const t = db.templatesNotif.find((x) => x.id === params.id);
    if (!t) return notFound('Template');
    Object.assign(t, await body<Partial<D.NotificationTemplate>>(request), { updatedAt: iso() });
    return json(t);
  },
  'admin.previewTemplate': async ({ request, params }) => {
    const t = db.templatesNotif.find((x) => x.id === params.id);
    if (!t) return notFound('Template');
    const b = await body<{ sample: Record<string, string>; body?: string; subject?: string }>(request);
    const render = (s?: string) => (s ?? '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k: string) => b.sample?.[k] ?? `[${k}]`);
    return json({ subject: render(b.subject ?? t.subject), body: render(b.body ?? t.body) });
  },
  'admin.notificationLog': () => json(db.notificationLog),
  'admin.retryNotification': ({ params }) => {
    const n = db.notificationLog.find((x) => x.id === params.id);
    if (!n) return notFound('Notification');
    n.status = 'QUEUED';
    n.attempts++;
    return json(n);
  },
  'privacy.retention': () => json(db.retention),
  'privacy.holds': () => json(db.holds),
  'privacy.createHold': async ({ request }) => {
    const b = await body<{ name: string; scope: string }>(request);
    const h: D.LegalHold = { id: nextId('LH'), ...b, placedBy: actor(request), placedAt: iso(), status: 'ACTIVE' };
    db.holds.unshift(h);
    return json(h, 201);
  },
  'privacy.requests': () => json(db.privacyRequests),
  'privacy.updateRequest': async ({ request, params }) => {
    const r = db.privacyRequests.find((x) => x.id === params.id);
    if (!r) return notFound('Request');
    r.status = (await body<{ status: D.PrivacyRequest['status'] }>(request)).status;
    return json(r);
  },

  // ── Integrations ──
  'integration.bulkEmployees': async ({ request }) => {
    const rows = await body<{ externalId?: string; name?: string; status?: string }[]>(request);
    if (!Array.isArray(rows)) return bad('Body must be an array');
    const errors = rows.flatMap((r, i) => (!r.externalId || !r.name ? [{ row: i + 1, message: 'externalId and name are required' }] : []));
    return json({ processed: rows.length - errors.length, rejected: errors.length, errors });
  },
  'offline.outageReport': async ({ request }) => {
    const b = await body<{ terminal: string; summary: string; manualCalls: unknown[] }>(request);
    audit('OUTAGE_REPORT_SUBMITTED', actor(request), { entityType: 'OUTAGE', newValue: b });
    db.approvals.unshift({ id: nextId('APR'), kind: 'ASSIGNMENT_OVERRIDE', title: `Outage log review — ${b.terminal}`, requestedBy: actor(request), employee: null, submittedAt: iso(), reasonCode: 'OUTAGE', explanation: b.summary, before: null, after: { manualCalls: b.manualCalls.length }, ruleVersion: null, level: 1, levelsRequired: 1, status: 'PENDING', history: [], hardStop: false });
    return json({ id: nextId('OUT'), status: 'RECEIVED' }, 201);
  },
  'integrations.list': () => json(db.integrations),
  'integrations.updateConfig': async ({ request, params }) => {
    const i = db.integrations.find((x) => x.key === params.key);
    if (!i) return notFound('Integration');
    Object.assign(i.config, await body<Record<string, string>>(request));
    audit('INTEGRATION_CONFIG_UPDATED', actor(request), { entityId: i.key });
    return json(i);
  },
  'integrations.mappings': ({ params }) => json(db.mappings.get(params.key as string) ?? []),
  'integrations.updateMappings': async ({ request, params }) => {
    db.mappings.set(params.key as string, await body<D.FieldMapping[]>(request));
    return json(db.mappings.get(params.key as string));
  },
  'integrations.test': async ({ params }) => {
    await delay(900);
    const i = db.integrations.find((x) => x.key === params.key);
    return json({ ok: i?.status !== 'DISCONNECTED', latencyMs: helpers.int(80, 450), message: 'SIMULATED test result — mock environment, no external system was contacted.' });
  },
  'integrations.runs': ({ params }) => json(db.syncRuns.filter((r) => r.integration === params.key)),
  'integrations.failed': () => json(db.failedMessages),
  'integrations.retry': ({ params }) => {
    const m = db.failedMessages.find((x) => x.id === params.id);
    if (!m) return notFound('Message');
    m.status = 'RETRY_QUEUED';
    m.attempts++;
    return json(m);
  },
  'integrations.reconciliation': ({ params }) => json({ integration: params.key, source: 121, crewrail: 120, matched: 117, missingInCrewRail: ['EXT-2231 (craft code unmapped)'], missingInSource: [], mismatched: [{ id: 'ON10512', field: 'homeTerminal', source: 'CO', crewrail: 'TI' }, { id: 'ON10631', field: 'status', source: 'LEAVE', crewrail: 'ACTIVE' }, { id: 'ON10764', field: 'email', source: 'r.cote@ontc.example', crewrail: '—' }] }),
};

// ── Call progression (mock of backend calling service) ───────────────
function nextAttempt(c: D.Call) {
  const v = db.vacancies.find((x) => x.id === c.vacancyId);
  if (!v) return;
  const tried = new Set(c.attempts.map((a) => a.employeeId));
  const next = eligibleFor(v).find((x) => x.eligible && !tried.has(x.employeeId));
  if (!next) {
    c.status = 'EXHAUSTED';
    v.status = 'UNFILLED';
    db.notifications.unshift({ id: nextId('N'), title: 'Calling exhausted', body: `${c.vacancyLabel} — no eligible crew accepted.`, at: iso(), kind: 'VACANCY', severity: 'CRITICAL', read: false, href: `/vacancies/${v.id}` });
    return;
  }
  c.attempts.push({ id: nextId('att'), sequence: c.attempts.length + 1, employeeId: next.employeeId, employeeName: next.name, channel: c.mode === 'MANUAL' ? 'VOICE' : 'SMS', startedAt: iso(), deliveryStatus: 'QUEUED', outcome: null });
}

function advanceCall(c: D.Call) {
  const last = c.attempts[c.attempts.length - 1];
  const v = db.vacancies.find((x) => x.id === c.vacancyId);
  if (!last?.outcome) return;
  if (last.outcome === 'ACCEPTED') {
    c.status = 'ACCEPTED';
    if (v) {
      v.status = 'FILLED';
      v.filledBy = last.employeeName;
    }
    activity('CALL', last.employeeName, 'accepted call for', c.vacancyLabel ?? c.vacancyId);
  } else if (last.outcome !== 'ACKNOWLEDGED') {
    if (c.mode === 'SUPERVISED') c.status = 'AWAITING_APPROVAL';
    else if (c.mode === 'AUTO') nextAttempt(c);
  }
  emitMockEvent('call.updated', { id: c.id, vacancyId: c.vacancyId });
}

let ticker: ReturnType<typeof setInterval> | null = null;
export function startMockTicker() {
  if (ticker) return;
  ticker = setInterval(() => {
    for (const c of db.calls.filter((x) => x.status === 'IN_PROGRESS')) {
      const a = c.attempts[c.attempts.length - 1];
      if (!a || a.outcome) continue;
      const age = (Date.now() - new Date(a.startedAt).getTime()) / 1000;
      const before = a.deliveryStatus;
      if (a.deliveryStatus === 'QUEUED' && age > 2) a.deliveryStatus = 'SENT';
      else if (a.deliveryStatus === 'SENT' && age > 5) a.deliveryStatus = 'DELIVERED';
      else if (a.deliveryStatus === 'DELIVERED' && age > 12 && c.mode !== 'MANUAL') {
        a.outcome = helpers.pick(['ACCEPTED', 'REFUSED', 'NO_ANSWER', 'ACCEPTED'] as const);
        a.respondedAt = iso();
        a.recordedBy = 'calling-service';
        advanceCall(c);
        continue;
      }
      if (before !== a.deliveryStatus) emitMockEvent('call.updated', { id: c.id, vacancyId: c.vacancyId });
    }
  }, 2000);
}

const ORDERED_IDS = (Object.keys(handlers) as EndpointId[]).sort((a, b) => {
  const pa = endpoints[a].path;
  const pb = endpoints[b].path;
  // static segments before parameterised ones so /v1/calls/overrides wins over /v1/calls/:id
  return (pa.match(/:/g)?.length ?? 0) - (pb.match(/:/g)?.length ?? 0) || pb.length - pa.length;
});

export function buildHandlers(filter: (id: EndpointId) => boolean) {
  ensureSeeded();
  return ORDERED_IDS.filter(filter).map((eid) => {
    const def = endpoints[eid];
    const method = def.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    const resolver = handlers[eid]!;
    return http[method](`${env.apiBaseUrl}${def.path}`, async (info) => {
      await delay(env.apiMode === 'mock' ? 120 + Math.random() * 250 : 150);
      return resolver(info as never);
    });
  });
}

export const mockedEndpointIds = Object.keys(handlers) as EndpointId[];
