/** DEVELOPMENT-ONLY synthetic records behind the register endpoints. Nothing here reaches a production build. */
import { addDays, addHours, addMonths, subDays } from 'date-fns';
import { endpoints } from '@/lib/api/endpoints';
import type { RegisterKey, RegisterRecord } from '@/features/register/types';
import { db, ensureSeeded } from './db';

export const REGISTER_KEYS = Object.keys(endpoints).filter((k) => k.endsWith('.transition')).map((k) => k.replace(/\.transition$/, '')) as RegisterKey[];

/** Status given to a new record. */
const FIRST: Partial<Record<RegisterKey, string>> = {
  'ops.events': 'OPEN', 'dutyRest.exceptions': 'PENDING', notices: 'DRAFT', dataExports: 'QUEUED', 'me.privacy': 'RECEIVED',
  'coach.trips': 'PLANNED', 'coach.calls': 'PENDING', 'safety.occurrences': 'REPORTED', 'safety.incidents': 'OPEN', 'safety.investigations': 'OPEN', 'safety.actions': 'OPEN',
  'regulatory.certificates': 'PENDING', 'training.sessions': 'SCHEDULED', 'groups.shifts': 'PLANNED', 'analytics.scenarios': 'DRAFT',
};
export const firstStatus = (key: RegisterKey) => FIRST[key] ?? 'ACTIVE';

const stores = new Map<RegisterKey, RegisterRecord[]>();
const date = (d: Date) => d.toISOString().slice(0, 10);

function seeds(): Partial<Record<RegisterKey, Record<string, unknown>[]>> {
  ensureSeeded();
  const now = new Date();
  const e = db.employees;
  const t = db.terminals;
  const inH = (h: number) => addHours(now, h).toISOString();
  const inD = (d: number) => date(addDays(now, d));
  return {
    'ops.events': [
      { type: 'DELAY', severity: 'HIGH', trainId: db.trains[1]?.id, delayMinutes: 45, occurredAt: inH(-3), terminalId: t[0].id, description: 'Held for a signal fault south of the station.' },
      { type: 'TRACK_BLOCK', severity: 'CRITICAL', occurredAt: inH(-6), terminalId: t[2].id, description: 'Track out of service for emergency repair.', status: 'ACKNOWLEDGED' },
      { type: 'ARRIVAL', severity: 'LOW', trainId: db.trains[0]?.id, occurredAt: inH(-9), terminalId: t[1].id, description: 'Arrived on time.', status: 'RESOLVED' },
    ],
    'dutyRest.exceptions': [
      { employeeId: e[3].id, employeeName: e[3].name, kind: 'EXTENDED_DUTY', startAt: inH(1), endAt: inH(3), justification: 'Relief crew delayed by weather.' },
      { employeeId: e[8].id, employeeName: e[8].name, kind: 'REDUCED_REST', startAt: inH(-40), endAt: inH(-32), justification: 'Emergency recovery after a washout.', status: 'DENIED' },
    ],
    notices: [
      { title: 'Spring general bid', body: 'The bid closes at the end of the week.', severity: 'INFO', audience: 'ALL', publishAt: inH(-24), requiresAck: true, status: 'PUBLISHED' },
      { title: 'Yard limits changed at Cochrane', body: 'New yard limit boards are in place.', severity: 'IMPORTANT', audience: 'TERMINAL', terminalId: t[2].id, publishAt: inH(24), requiresAck: true, status: 'DRAFT' },
    ],
    escalation: [
      { name: 'Unfilled vacancy', trigger: 'VACANCY_UNFILLED', afterMinutes: 30, channel: 'SMS', recipientRole: 'SUPERVISOR', repeat: true },
      { name: 'Waiting approval', trigger: 'APPROVAL_PENDING', afterMinutes: 60, channel: 'EMAIL', recipientRole: 'MANAGER', repeat: false },
    ],
    dataExports: [
      { name: 'Year-end copy 2026', scope: ['EMPLOYEES', 'SCHEDULES', 'AUDIT'], format: 'CSV', from: '2026-01-01', to: '2026-12-31', includeHistory: true, status: 'READY', downloadUrl: '/favicon.svg', expiresAt: addDays(now, 7).toISOString() },
      { name: 'Call records', scope: ['CALLS'], format: 'JSON', includeHistory: false, status: 'QUEUED' },
    ],
    'me.availability': [{ kind: 'UNAVAILABLE', startAt: inH(72), endAt: inH(96), note: 'Medical appointment' }],
    'me.privacy': [{ kind: 'ACCESS', detail: 'Copy of my call records for 2026', dueAt: addDays(now, 25).toISOString(), status: 'IN_REVIEW' }],
    'coach.routes': [
      { code: 'NB-TO', name: 'North Bay to Toronto', origin: 'North Bay', destination: 'Toronto', distanceKm: 345, durationMinutes: 300, requiredQualifications: ['AIR_BRAKE'] },
      { code: 'TI-SU', name: 'Timmins to Sudbury', origin: 'Timmins', destination: 'Sudbury', distanceKm: 295, durationMinutes: 270, requiredQualifications: ['AIR_BRAKE', 'WINTER_DRIVING'] },
    ],
    'coach.drivers': [
      { name: 'Jordan Blake', licenceClass: 'B', licenceExpiresOn: inD(400), medicalExpiresOn: inD(40), qualifications: ['AIR_BRAKE', 'WINTER_DRIVING'], baseTerminalId: t[0].id },
      { name: 'Alex Morin', licenceClass: 'B', licenceExpiresOn: inD(-5), medicalExpiresOn: inD(200), qualifications: ['AIR_BRAKE'], baseTerminalId: t[1].id },
    ],
    'coach.trips': [
      { routeId: 'coach-routes-1', routeName: 'North Bay to Toronto', driverId: 'coach-drivers-1', vehicle: '5021', startAt: inH(20), endAt: inH(25), status: 'CONFIRMED' },
      { routeId: 'coach-routes-2', routeName: 'Timmins to Sudbury', driverId: null, vehicle: '5034', startAt: inH(30), endAt: inH(35) },
    ],
    'coach.calls': [{ driverId: 'coach-drivers-2', tripId: 'coach-trips-2', channel: 'VOICE', calledAt: inH(-1) }],
    'safety.occurrences': [
      { title: 'Switch left lined against movement', type: 'NEAR_MISS', severity: 'HIGH', occurredAt: inH(-30), terminalId: t[0].id, location: 'Yard track 4', description: 'Found before the movement started.', immediateAction: 'Movement stopped.' },
      { title: 'Ice on walkway', type: 'HAZARD', severity: 'NORMAL', occurredAt: inH(-50), terminalId: t[1].id, location: 'Station platform', description: 'Ice at the east stairs.', status: 'IN_REVIEW' },
    ],
    'safety.incidents': [{ title: 'Minor hand injury', classification: 'INJURY', severity: 'HIGH', occurredAt: inH(-70), ownerId: e[5].id, ownerName: e[5].name, reportable: false, description: 'Cut while coupling air hoses.', status: 'IN_PROGRESS' }],
    'safety.investigations': [{ title: 'Hand injury during coupling', incidentId: 'safety-incidents-1', leadId: e[6].id, leadName: e[6].name, startedOn: inD(-2), dueOn: inD(20), method: 'FIVE_WHYS', status: 'IN_PROGRESS' }],
    'safety.actions': [
      { title: 'Replace worn gloves', investigationId: 'safety-investigations-1', ownerId: e[7].id, ownerName: e[7].name, priority: 'HIGH', dueOn: inD(-1), description: 'Issue cut-resistant gloves to yard crews.' },
      { title: 'Brief yard crews', investigationId: 'safety-investigations-1', ownerId: e[5].id, ownerName: e[5].name, priority: 'NORMAL', dueOn: inD(10), description: 'Job briefing on coupling.', status: 'COMPLETED' },
    ],
    'regulatory.certificates': [
      { name: 'Locomotive engineer certificate', holderType: 'EMPLOYEE', employeeId: e[0].id, employeeName: e[0].name, reference: 'LE-20418', authority: 'Transport authority', issuedOn: date(subDays(now, 900)), expiresOn: inD(45), status: 'VERIFIED' },
      { name: 'Medical fitness', holderType: 'EMPLOYEE', employeeId: e[1].id, employeeName: e[1].name, reference: 'MF-1182', authority: 'Occupational health', issuedOn: date(subDays(now, 800)), expiresOn: inD(-3), status: 'VERIFIED' },
      { name: 'Operating certificate', holderType: 'ORGANIZATION', reference: 'ROC-77', authority: 'Transport authority', issuedOn: date(subDays(now, 300)), expiresOn: null },
    ],
    'regulatory.reminders': [{ name: 'Certificate renewal, 90 days', appliesTo: 'CERTIFICATES', daysBefore: 90, channel: 'EMAIL', recipientRole: 'EMPLOYEE' }],
    'training.courses': [
      { code: 'OR-100', title: 'Operating rules', category: 'OPERATING_RULES', delivery: 'CLASSROOM', durationHours: 16, validityMonths: 36, competencies: [] },
      { code: 'FA-200', title: 'First aid', category: 'FIRST_AID', delivery: 'CLASSROOM', durationHours: 8, validityMonths: 36, competencies: [] },
    ],
    'training.sessions': [{ title: 'Operating rules, winter group', courseId: 'training-courses-1', terminalId: t[0].id, instructor: 'Sam Carter', startAt: inH(120), endAt: inH(128), capacity: 12, attendees: [e[2].id, e[4].id] }],
    'training.completions': [
      { employeeId: e[2].id, employeeName: e[2].name, courseId: 'training-courses-2', completedOn: date(subDays(now, 1060)), result: 'PASSED', score: 88, expiresOn: inD(30), certificateNumber: 'FA-5521' },
      { employeeId: e[4].id, employeeName: e[4].name, courseId: 'training-courses-1', completedOn: date(subDays(now, 90)), result: 'FAILED', score: 52, expiresOn: null },
    ],
    'training.competencies': [{ employeeId: e[2].id, employeeName: e[2].name, competency: 'Yard switching', level: 'COMPETENT', assessedOn: date(subDays(now, 200)), assessor: 'Sam Carter', expiresOn: date(addMonths(now, 12)) }],
    'training.requirements': [{ name: 'Operating rules requalification', courseId: 'training-courses-1', crafts: ['Engineer', 'Conductor'], intervalMonths: 36, graceDays: 0, blocksAssignment: true }],
    'groups.groups': [
      { name: 'On-Board Services', kind: 'ON_BOARD_SERVICES', terminalId: t[0].id, positions: 'Attendant, Service lead', minimumStaff: 2 },
      { name: 'Stations', kind: 'STATIONS', terminalId: t[1].id, positions: 'Agent', minimumStaff: 1 },
      { name: 'Call Centre', kind: 'CALL_CENTRE', positions: 'Agent, Team lead', minimumStaff: 3 },
    ],
    'groups.shifts': [
      { groupId: 'groups-groups-1', position: 'Attendant', employeeId: e[10].id, employeeName: e[10].name, startAt: inH(14), endAt: inH(22), status: 'PUBLISHED' },
      { groupId: 'groups-groups-3', position: 'Agent', employeeId: null, startAt: inH(38), endAt: inH(46) },
    ],
    'analytics.scenarios': [{ name: 'Summer service increase', from: '2027-06-01', to: '2027-08-31', demandChangePercent: 15, headcountChange: 4, resultRequired: 138, resultAvailable: 131, resultShortage: 7, status: 'COMPLETED' }],
  };
}

export function registerStore(key: RegisterKey): RegisterRecord[] {
  if (!stores.size) {
    const all = seeds();
    for (const k of REGISTER_KEYS) {
      stores.set(k, (all[k] ?? []).map((r, i) => ({
        status: firstStatus(k), ...r, id: `${k.replace(/\W/g, '-')}-${i + 1}`,
        history: [{ at: subDays(new Date(), 2).toISOString(), actor: 'supervisor-1', action: 'CREATED' }],
      }) as RegisterRecord));
    }
  }
  return stores.get(key)!;
}
