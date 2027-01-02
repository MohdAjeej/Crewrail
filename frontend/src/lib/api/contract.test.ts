/** Compares the endpoint registry and the request bodies with the backend's Postman collection. */
import { describe, expect, it } from 'vitest';
import collection from '../../../docs/crewrail.postman_collection.json';
import { endpoints } from './endpoints';
import { operationBody } from './operationBody';
import * as p from './payloads';

interface Item { name: string; item?: Item[]; request?: { method: string; url: string | { raw: string }; body?: { raw?: string }; header?: { key: string }[] } }
const requests = (items: Item[]): NonNullable<Item['request']>[] => items.flatMap((i) => (i.item ? requests(i.item) : i.request ? [i.request] : []));
const all = requests((collection as unknown as { item: Item[] }).item);
/** Parameter names differ between the two sources, so only their position is compared. */
const shape = (path: string) => path.replace('{{baseUrl}}', '').split('?')[0].replace(/\{\{\w+\}\}|:\w+/g, '{}');
const urlOf = (r: (typeof all)[number]) => (typeof r.url === 'string' ? r.url : r.url.raw);
const key = (r: (typeof all)[number]) => `${r.method} ${shape(urlOf(r))}`;

const available = Object.values(endpoints).filter((e) => e.status === 'available');

describe('endpoint registry', () => {
  it('marks exactly the 122 collection endpoints, and the 2 kept from the earlier collection, as available', () => {
    const contract = [...new Set(all.map(key))].sort();
    expect(all).toHaveLength(127);
    expect(contract).toHaveLength(122);
    expect(available.filter((e) => !e.earlierContract).map((e) => `${e.method} ${shape(e.path)}`).sort()).toEqual(contract);
    expect(available.filter((e) => e.earlierContract).map((e) => `${e.method} ${shape(e.path)}`).sort()).toEqual(['POST /v1/me/notices/{}/acknowledge', 'PUT /v1/me/bids/{}']);
  });

  it('does not list a contract endpoint as missing', () => {
    const contract = new Set(all.map(key));
    expect(Object.values(endpoints).filter((e) => e.status === 'proposed' && contract.has(`${e.method} ${shape(e.path)}`))).toEqual([]);
  });

  it('sends an Idempotency-Key wherever the collection does', () => {
    const keyed = all.filter((r) => r.header?.some((h) => h.key === 'Idempotency-Key')).map(key);
    expect(keyed.length).toBeGreaterThan(0);
    for (const k of keyed) expect(available.find((e) => `${e.method} ${shape(e.path)}` === k)?.idempotent).toBe(true);
  });
});

describe('request bodies', () => {
  // Every builder gets the collection's own body plus an extra field, and must return the body unchanged.
  const builders: Record<string, (b: never) => unknown> = {
    'POST /v1/attendance': (b) => operationBody('attendance.record', b),
    'POST /v1/attendance/manual': (b) => operationBody('attendance.manual', b),
    'POST /v1/time-corrections': (b) => operationBody('attendance.requestCorrection', b),
    'POST /v1/time-corrections/{}/approve': (b) => operationBody('attendance.approve', b),
    'POST /v1/time-corrections/{}/reject': (b) => operationBody('attendance.reject', b),
    'POST /v1/operational-events': (b) => operationBody('ops.events.create', b),
    'POST /v1/schedule-templates': (b) => operationBody('schedule.createTemplate', b),
    'POST /v1/mileage': (b) => operationBody('mileage.record', b),
    'POST /v1/notifications/templates': (b) => operationBody('admin.createTemplate', b),
    'POST /v1/notifications': (b) => operationBody('notifications.send', b),
    'POST /v1/continuity/snapshots': (b) => operationBody('continuity.create', b),
    'PUT /v1/privacy/retention-policies': (b) => operationBody('privacy.savePolicy', b),
    'POST /v1/privacy/legal-holds': (b) => operationBody('privacy.createHold', b),
    'POST /v1/privacy/requests': (b) => operationBody('privacy.createRequest', b),
    'POST /v1/reports/query': (b) => operationBody('reports.run', b),
    'POST /api/employees': p.employeePayload,
    'PUT /api/employees/{}': p.employeeProfilePayload,
    'PUT /v1/terminals/{}': p.terminalPayload,
    'PUT /v1/boards/{}': p.boardPayload,
    'POST /v1/yards': p.yardPayload,
    'POST /v1/trains': p.trainPayload,
    'POST /v1/jobs': p.jobPayload,
    'POST /v1/assignment-types': p.assignmentTypePayload,
    'POST /v1/assignments': p.assignmentPayload,
    'POST /v1/assignments/validate': p.assignmentPayload,
    'POST /v1/rules/{}/schedule': (b: { effectiveFrom: string }) => p.ruleSchedulePayload(b.effectiveFrom),
    'PUT /v1/me/contact-preferences': (b: { contactPreferences: string }) => p.contactPayload(b.contactPreferences),
    'PUT /api/employees/{}/seniority': p.seniorityPayload,
    'PUT /api/employees/{}/qualifications': (b: { qualifications: string[] }) => p.qualificationsPayload(b.qualifications),
    'POST /v1/terminals': p.terminalPayload,
    'POST /v1/boards': p.boardPayload,
    'POST /v1/time-records': p.timeRecordPayload,
    'POST /v1/rules': p.rulePayload,
    'POST /v1/rules/{}/simulate': p.simulationPayload,
    'POST /v1/vacancies': p.vacancyPayload,
    'POST /v1/calls': p.callPayload,
    'POST /v1/calls/{}/attempts/{}/outcome': p.outcomePayload,
    'POST /v1/calls/{}/override': p.overridePayload,
    'POST /v1/leave-requests/{}/decision': p.leaveDecisionPayload,
    'POST /v1/bid-cycles': p.bidCyclePayload,
    'POST /v1/vacation-runs': p.vacationRunPayload,
    'POST /v1/me/leave-requests': p.leaveRequestPayload,
    'POST /v1/integration/employees/bulk': p.importPayload,
  };
  const withBody = all.filter((r) => r.body?.raw && key(r) !== 'POST /v1/auth/dev-login');

  it('has a builder for every write that takes a body', () => {
    expect([...new Set(withBody.map(key))].sort()).toEqual(Object.keys(builders).sort());
  });

  it.each(withBody.map((r) => [key(r), r.body!.raw!] as const))('%s sends exactly the contract fields', (k, raw) => {
    const body = JSON.parse(raw) as Record<string, unknown> | Record<string, unknown>[];
    const extra = Array.isArray(body) ? body.map((b) => ({ ...b, notInContract: 1 })) : { ...body, notInContract: 1 };
    expect(builders[k](extra as never)).toEqual(body);
  });
});
