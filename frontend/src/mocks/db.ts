/**
 * DEVELOPMENT-ONLY SYNTHETIC FIXTURES.
 * Every name, number and record below is generated and fictitious. This module is only
 * loaded when VITE_API_MODE is "mock" (automated tests) and is never used as a source of truth.
 */
import { addDays, addMinutes, formatISO, subDays, startOfDay } from 'date-fns';
import type * as D from '@/types/domain';

// ── Deterministic RNG so fixtures are stable across reloads ─────────
let seed = 20261224;
function rnd() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
const sample = <T,>(arr: readonly T[], n: number): T[] => [...arr].sort(() => rnd() - 0.5).slice(0, n);
const id = (prefix: string, n: number) => `${prefix}-${n.toString().padStart(4, '0')}`;

export const now = () => new Date();
const iso = (d: Date) => d.toISOString();
const day = (d: Date) => formatISO(d, { representation: 'date' });
const base = startOfDay(new Date());

// ── Reference data ──────────────────────────────────────────────────
const FIRST = ['Daniel', 'Marie', 'Luc', 'Emily', 'Ryan', 'Chloé', 'Nathan', 'Sophie', 'Jacob', 'Isabelle', 'Owen', 'Julie', 'Ethan', 'Amélie', 'Liam', 'Hannah', 'Noah', 'Gabrielle', 'Logan', 'Megan', 'Mathieu', 'Kayla', 'Tyler', 'Joëlle', 'Carter', 'Paige', 'Eric', 'Nadia', 'Simon', 'Taylor', 'Kevin', 'Amanda', 'Patrick', 'Rachel', 'Dylan', 'Brooke'];
const LAST = ['Bouchard', 'Gagnon', 'Roy', 'Côté', 'Fortin', 'Wilson', 'MacDonald', 'Campbell', 'Thompson', 'Lavoie', 'Morin', 'Kowalski', 'Chevrier', 'Martin', 'Bélanger', 'Anderson', 'Lalonde', 'Taylor', 'Pelletier', 'Hughes', 'Ouellette', 'Stewart', 'Paquette', 'Clarke', 'Gauthier', 'Lafleur', 'Brennan', 'Desjardins', 'Kerr', 'Dubois'];

export const CRAFTS = ['Engineer', 'Conductor', 'Assistant Conductor', 'Yard Foreman', 'Trainperson'] as const;
const DESIGNATIONS: Record<string, string> = {
  Engineer: 'Locomotive Engineer',
  Conductor: 'Freight Conductor',
  'Assistant Conductor': 'Passenger Assistant Conductor',
  'Yard Foreman': 'Yard Foreman',
  Trainperson: 'Qualified Trainperson',
};

/** The mock backend always knows these values; the API contract does not guarantee them. */
export type MockEmployee = D.Employee & { seniorityRank: number };
export type MockRule = D.Rule & { version: number };

export const db = {
  terminals: [] as D.Terminal[],
  yards: [] as D.Yard[],
  trains: [] as D.Train[],
  jobs: [] as D.Job[],
  positions: [] as D.Position[],
  assignmentTypes: [] as D.AssignmentType[],
  qualificationDefs: [] as D.QualificationDef[],
  qualificationRecords: [] as D.EmployeeQualification[],
  employees: [] as MockEmployee[],
  employeeHistory: new Map<string, D.EmployeeHistoryEntry[]>(),
  boards: [] as D.Board[],
  boardHistory: new Map<string, D.BoardHistoryEntry[]>(),
  tieBreakers: [] as D.TieBreakerRule[],
  vacancies: [] as D.Vacancy[],
  calls: [] as D.Call[],
  overrides: [] as D.OverrideRequest[],
  timeRecords: [] as D.TimeRecord[],
  dutyRest: new Map<string, D.DutyRestStatus>(),
  rules: [] as MockRule[],
  leave: [] as D.LeaveRequest[],
  vacationRuns: [] as D.VacationRun[],
  vacationSettings: {
    entitlements: [
      { yearsService: 1, weeks: 2 },
      { yearsService: 5, weeks: 3 },
      { yearsService: 12, weeks: 4 },
      { yearsService: 20, weeks: 5 },
      { yearsService: 28, weeks: 6 },
    ],
    periods: [
      { name: 'Prime summer', start: '2027-06-28', end: '2027-09-06', maxConcurrent: 3 },
      { name: 'Winter holidays', start: '2027-12-20', end: '2028-01-03', maxConcurrent: 2 },
      { name: 'Standard', start: '2027-01-04', end: '2027-12-19', maxConcurrent: 4 },
    ],
    autoAllocate: true,
    allocationEnabled: true,
    criteria: [{ key: 'SENIORITY' as const, enabled: true }, { key: 'TERMINAL' as const, enabled: true }],
    preferenceDeadline: '2027-01-31',
  },
  vacationPrefs: { year: 2027, choices: [] as { start: string; end: string }[] },
  bidCycles: [] as D.BidCycle[],
  bids: [] as { cycleId: string; employeeId: string; employeeName: string; seniorityRank: number; rankedJobIds: string[]; submittedAt: string; revisions: number }[],
  awards: new Map<string, D.BidAward[]>(),
  assignments: [] as D.Assignment[],
  templates: [] as D.ScheduleTemplate[],
  notices: [] as D.Notice[],
  audit: [] as D.AuditEvent[],
  notifications: [] as D.AppNotification[],
  activity: [] as D.ActivityItem[],
  approvals: [] as D.ApprovalItem[],
  attendance: [] as D.AttendanceRecord[],
  mileage: [] as D.MileageRecord[],
  overtime: [] as D.OvertimeRecord[],
  corrections: [] as D.TimeCorrection[],
  payrollBatches: [] as D.PayrollExportBatch[],
  users: [] as D.AppUser[],
  templatesNotif: [] as D.NotificationTemplate[],
  notificationLog: [] as D.NotificationLog[],
  settings: {} as D.OrgSettings,
  retention: [] as D.RetentionPolicy[],
  holds: [] as D.LegalHold[],
  privacyRequests: [] as D.PrivacyRequest[],
  integrations: [] as D.Integration[],
  mappings: new Map<string, D.FieldMapping[]>(),
  syncRuns: [] as D.SyncRun[],
  failedMessages: [] as D.FailedMessage[],
  savedReports: [] as D.SavedReport[],
  rolePermissions: new Map<D.RoleKey, string[]>(),
};

let counter = 9000;
export const nextId = (prefix: string) => id(prefix, ++counter);

export function terminalName(tid?: string) {
  return db.terminals.find((t) => t.id === tid)?.name ?? tid ?? '—';
}
export function employeeName(eid?: string | null) {
  return db.employees.find((e) => e.id === eid)?.name ?? eid ?? '—';
}

// ── Seed ────────────────────────────────────────────────────────────
function seedOrg() {
  db.terminals = [
    { id: 'TRM-NB', code: 'NB', name: 'North Bay', region: 'Southern', timezone: 'America/Toronto', status: 'ACTIVE' },
    { id: 'TRM-EN', code: 'EN', name: 'Englehart', region: 'Central', timezone: 'America/Toronto', status: 'ACTIVE' },
    { id: 'TRM-CO', code: 'CO', name: 'Cochrane', region: 'Northern', timezone: 'America/Toronto', status: 'ACTIVE' },
    { id: 'TRM-TI', code: 'TI', name: 'Timmins', region: 'Northern', timezone: 'America/Toronto', status: 'ACTIVE' },
    { id: 'TRM-MO', code: 'MO', name: 'Moosonee', region: 'James Bay', timezone: 'America/Toronto', status: 'ACTIVE' },
  ];
  const yardNames = [['NB', 'North Bay Main Yard'], ['NB', 'Trout Lake Yard'], ['EN', 'Englehart Yard'], ['CO', 'Cochrane Yard'], ['CO', 'Cochrane Shop Track'], ['TI', 'Porquis Junction'], ['TI', 'Timmins Yard'], ['MO', 'Moosonee Yard']];
  db.yards = yardNames.map(([code, name], i) => ({ id: id('YRD', i + 1), code: `${code}-Y${i + 1}`, name, terminalId: `TRM-${code}`, tracks: int(4, 18), status: i === 4 ? 'INACTIVE' : 'ACTIVE' }));
  db.positions = [
    { id: 'POS-ENG', code: 'ENG', name: 'Locomotive Engineer', craft: 'Engineer', requiredQualifications: ['LOCO_ENG', 'AIR_BRAKE', 'CROR', 'MEDICAL_FIT'], status: 'ACTIVE' },
    { id: 'POS-CON', code: 'CON', name: 'Conductor', craft: 'Conductor', requiredQualifications: ['CONDUCTOR_CERT', 'CROR', 'MEDICAL_FIT'], status: 'ACTIVE' },
    { id: 'POS-ACO', code: 'ACO', name: 'Assistant Conductor', craft: 'Assistant Conductor', requiredQualifications: ['CROR', 'FIRST_AID'], status: 'ACTIVE' },
    { id: 'POS-YFM', code: 'YFM', name: 'Yard Foreman', craft: 'Yard Foreman', requiredQualifications: ['YARD_OPS', 'CROR'], status: 'ACTIVE' },
    { id: 'POS-TRP', code: 'TRP', name: 'Trainperson', craft: 'Trainperson', requiredQualifications: ['CROR'], status: 'ACTIVE' },
    { id: 'POS-PIL', code: 'PIL', name: 'Pilot', craft: 'Engineer', requiredQualifications: ['LOCO_ENG', 'TERR_CO_MO'], status: 'INACTIVE' },
  ];
  db.assignmentTypes = [
    { id: 'AT-REG', code: 'REGULAR', name: 'Regular assignment', description: 'Bulletined regular job', countsAsDuty: true, status: 'ACTIVE' },
    { id: 'AT-TMP', code: 'TEMPORARY', name: 'Temporary assignment', description: 'Temporary vacancy coverage', countsAsDuty: true, status: 'ACTIVE' },
    { id: 'AT-REL', code: 'RELIEF', name: 'Relief', description: 'Relief of crew on hours-of-service', countsAsDuty: true, status: 'ACTIVE' },
    { id: 'AT-DH', code: 'DEADHEAD', name: 'Deadhead', description: 'Repositioning travel, paid', countsAsDuty: true, status: 'ACTIVE' },
    { id: 'AT-TRN', code: 'TRAINING', name: 'Training', description: 'Classroom or on-the-job training', countsAsDuty: false, status: 'ACTIVE' },
    { id: 'AT-STB', code: 'STANDBY', name: 'Standby', description: 'On-call standby at terminal', countsAsDuty: false, status: 'INACTIVE' },
  ];
  db.qualificationDefs = [
    { code: 'LOCO_ENG', name: 'Locomotive Engineer Certificate', kind: 'CERTIFICATION', validityMonths: 36, sensitive: false, description: 'Transport Canada engineer qualification' },
    { code: 'CONDUCTOR_CERT', name: 'Conductor Certificate', kind: 'CERTIFICATION', validityMonths: 36, sensitive: false, description: 'Conductor qualification' },
    { code: 'AIR_BRAKE', name: 'Air Brake', kind: 'EQUIPMENT', validityMonths: 24, sensitive: false, description: 'Air brake inspection & testing' },
    { code: 'CROR', name: 'Canadian Rail Operating Rules', kind: 'RULES', validityMonths: 36, sensitive: false, description: 'Operating rules requalification' },
    { code: 'MEDICAL_FIT', name: 'Medical Fitness (Safety Critical)', kind: 'MEDICAL', validityMonths: 24, sensitive: true, description: 'Safety-critical position medical' },
    { code: 'TERR_NB_CO', name: 'Territory: North Bay – Cochrane', kind: 'TERRITORY', validityMonths: 12, sensitive: false, description: 'Subdivision familiarisation' },
    { code: 'TERR_CO_MO', name: 'Territory: Cochrane – Moosonee', kind: 'TERRITORY', validityMonths: 12, sensitive: false, description: 'Island Falls & Moosonee subdivisions' },
    { code: 'TERR_TI', name: 'Territory: Timmins Sub', kind: 'TERRITORY', validityMonths: 12, sensitive: false, description: 'Porquis – Timmins' },
    { code: 'EQUIP_SD40', name: 'Equipment: SD40-2', kind: 'EQUIPMENT', validityMonths: 48, sensitive: false, description: 'Locomotive type familiarisation' },
    { code: 'EQUIP_GP38', name: 'Equipment: GP38-2', kind: 'EQUIPMENT', validityMonths: 48, sensitive: false, description: 'Locomotive type familiarisation' },
    { code: 'DANGEROUS_GOODS', name: 'Transportation of Dangerous Goods', kind: 'CERTIFICATION', validityMonths: 36, sensitive: false, description: 'TDG certificate' },
    { code: 'FIRST_AID', name: 'Standard First Aid', kind: 'CERTIFICATION', validityMonths: 36, sensitive: false, description: 'First aid & CPR' },
    { code: 'YARD_OPS', name: 'Yard Operations', kind: 'RULES', validityMonths: 36, sensitive: false, description: 'Yard switching operations' },
  ];
}

function seedEmployees() {
  const used = new Set<string>();
  for (let i = 1; i <= 120; i++) {
    let name = '';
    do name = `${pick(FIRST)} ${pick(LAST)}`;
    while (used.has(name));
    used.add(name);
    const craft = i <= 30 ? 'Engineer' : i <= 60 ? 'Conductor' : i <= 80 ? 'Assistant Conductor' : i <= 95 ? 'Yard Foreman' : 'Trainperson';
    const term = db.terminals[i % 5 === 0 ? 4 : i % 4];
    const years = int(1, 32);
    const senDate = subDays(base, years * 365 + int(0, 300));
    const quals = new Set<string>(['CROR', 'MEDICAL_FIT']);
    if (craft === 'Engineer') ['LOCO_ENG', 'AIR_BRAKE', pick(['EQUIP_SD40', 'EQUIP_GP38'])].forEach((q) => quals.add(q));
    if (craft === 'Conductor') ['CONDUCTOR_CERT', 'DANGEROUS_GOODS'].forEach((q) => quals.add(q));
    if (craft === 'Assistant Conductor') quals.add('FIRST_AID');
    if (craft === 'Yard Foreman') quals.add('YARD_OPS');
    quals.add(pick(['TERR_NB_CO', 'TERR_CO_MO', 'TERR_TI']));
    const availRoll = rnd();
    const availability: D.Availability = availRoll < 0.45 ? 'AVAILABLE' : availRoll < 0.68 ? 'ON_DUTY' : availRoll < 0.88 ? 'RESTING' : availRoll < 0.95 ? 'ON_LEAVE' : 'BOOKED_OFF';
    const status: D.EmploymentStatus = i === 17 ? 'SUSPENDED' : i === 44 ? 'INACTIVE' : availability === 'ON_LEAVE' ? 'ON_LEAVE' : 'ACTIVE';
    const [fn, ln] = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ');
    db.employees.push({
      id: id('emp', i),
      number: `ON${(10400 + i * 7).toString()}`,
      name,
      craft,
      designation: DESIGNATIONS[craft],
      seniorityDate: day(senDate),
      seniorityRank: 0,
      qualifications: [...quals],
      email: `${fn}.${ln}@ontc.example`,
      phone: `+1 705 ${int(200, 899)} ${int(1000, 9999)}`,
      homeTerminalId: term.id,
      homeTerminalName: term.name,
      joiningDate: day(subDays(senDate, int(0, 120))),
      status,
      availability,
      contactPreferences: { primary: pick(['SMS', 'VOICE'] as const), channels: sample(['SMS', 'VOICE', 'EMAIL', 'IN_APP'] as const, int(2, 4)), quietHours: null },
      restrictions: i % 23 === 0 ? ['No yard assignments (medical accommodation)'] : i % 31 === 0 ? ['Day shift only until 2027-02-01'] : [],
    });
  }
  // Ranks within craft by seniority date (synthetic; backend is authoritative)
  for (const craft of CRAFTS) {
    db.employees
      .filter((e) => e.craft === craft)
      .sort((a, b) => a.seniorityDate.localeCompare(b.seniorityDate))
      .forEach((e, idx) => (e.seniorityRank = idx + 1));
  }
  for (const e of db.employees) {
    db.employeeHistory.set(e.id, [
      { id: nextId('hist'), effectiveFrom: e.joiningDate!, effectiveTo: null, field: 'Employment status', previous: '—', next: 'ACTIVE', changedBy: 'HR integration', reason: 'New hire' },
      { id: nextId('hist'), effectiveFrom: day(subDays(base, int(200, 900))), effectiveTo: null, field: 'Home terminal', previous: pick(db.terminals).name, next: e.homeTerminalName!, changedBy: 'admin-1', reason: 'Bid award' },
      { id: nextId('hist'), effectiveFrom: day(subDays(base, int(10, 150))), effectiveTo: null, field: 'Seniority rank', previous: String(e.seniorityRank + int(1, 4)), next: String(e.seniorityRank), changedBy: 'supervisor-1', reason: 'Roster recalculation after retirement' },
    ]);
    for (const code of e.qualifications) {
      const def = db.qualificationDefs.find((q) => q.code === code)!;
      const issued = subDays(base, int(30, def.validityMonths * 30));
      const expires = addDays(issued, def.validityMonths * 30);
      db.qualificationRecords.push({
        id: nextId('qr'),
        employeeId: e.id,
        employeeName: e.name,
        code,
        name: def.name,
        kind: def.kind,
        issuedOn: day(issued),
        expiresOn: day(rnd() < 0.08 ? addDays(base, int(-10, 95)) : expires),
        verification: rnd() < 0.1 ? 'PENDING' : 'VERIFIED',
        evidence: rnd() < 0.7 ? { fileName: `${code.toLowerCase()}-${e.number}.pdf`, uploadedAt: iso(issued) } : null,
        sensitive: def.sensitive,
      });
    }
  }
  db.tieBreakers = [
    { order: 1, field: 'HIRE_TIMESTAMP', direction: 'ASC' },
    { order: 2, field: 'PRIOR_SERVICE', direction: 'DESC' },
    { order: 3, field: 'BIRTH_DATE', direction: 'ASC' },
    { order: 4, field: 'EMPLOYEE_NUMBER', direction: 'ASC' },
  ];
}

function seedTrainsJobs() {
  const routes: [string, string, string, string, number][] = [
    ['421', 'PBX', 'Cochrane', 'Moosonee', 300],
    ['422', 'PBX', 'Moosonee', 'Cochrane', 300],
    ['101', 'NLR', 'North Bay', 'Timmins', 420],
    ['102', 'NLR', 'Timmins', 'North Bay', 420],
    ['211', 'NBCO', 'North Bay', 'Cochrane', 540],
    ['212', 'CONB', 'Cochrane', 'North Bay', 540],
    ['231', 'NBEN', 'North Bay', 'Englehart', 240],
    ['232', 'ENNB', 'Englehart', 'North Bay', 240],
    ['311', 'COTI', 'Cochrane', 'Timmins', 150],
    ['312', 'TICO', 'Timmins', 'Cochrane', 150],
    ['513', 'MOWK', 'Moosonee', 'Island Falls', 180],
    ['901', 'WRK', 'Englehart', 'Englehart', 600],
    ['241', 'NBTI', 'North Bay', 'Timmins', 480],
    ['242', 'TINB', 'Timmins', 'North Bay', 480],
  ];
  db.trains = routes.map(([num, sym, o, d, mins], i) => {
    const dep = addMinutes(base, (5 + i) * 60 + int(0, 3) * 15);
    const status: D.TrainStatus = i === 3 ? 'DELAYED' : i === 10 ? 'CANCELLED' : i < 3 ? 'RUNNING' : 'SCHEDULED';
    return {
      id: id('TRN', i + 1),
      number: num,
      symbol: `${sym}-${num}`,
      name: `${o} to ${d}`,
      originTerminalId: db.terminals.find((x) => x.name === o)?.id,
      destinationTerminalId: db.terminals.find((x) => x.name === d)?.id,
      origin: o,
      destination: d,
      departureAt: iso(dep),
      arrivalAt: iso(addMinutes(dep, mins)),
      requiredPositions: sym === 'PBX' || sym === 'NLR' ? ['Locomotive Engineer', 'Conductor', 'Assistant Conductor'] : ['Locomotive Engineer', 'Conductor'],
      requiredQualifications: ['LOCO_ENG', 'CROR', o === 'Cochrane' && d === 'Moosonee' ? 'TERR_CO_MO' : 'TERR_NB_CO'],
      status,
      delayMinutes: status === 'DELAYED' ? 47 : 0,
      cancellationReason: status === 'CANCELLED' ? 'Track maintenance window — Island Falls Sub' : undefined,
      daysOfOperation: sym === 'PBX' ? ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    };
  });
  const jobDefs: [string, string, D.Job['type'], string][] = [
    ['NB-Y1', 'North Bay Yard Job 1', 'YARD', 'TRM-NB'],
    ['NB-Y2', 'North Bay Yard Job 2', 'YARD', 'TRM-NB'],
    ['CO-Y1', 'Cochrane Yard Job', 'YARD', 'TRM-CO'],
    ['TI-Y1', 'Timmins Yard Job', 'YARD', 'TRM-TI'],
    ['EN-WT', 'Englehart Work Train', 'WORK_TRAIN', 'TRM-EN'],
    ['MO-REL', 'Moosonee Relief', 'RELIEF', 'TRM-MO'],
  ];
  db.jobs = [
    ...db.trains.map((t, i) => ({
      id: id('JOB', i + 1),
      code: `J-${t.number}`,
      name: `Train ${t.symbol} (${t.origin} → ${t.destination})`,
      terminalId: db.terminals.find((x) => x.name === t.origin)?.id ?? 'TRM-NB',
      type: (t.symbol.startsWith('PBX') || t.symbol.startsWith('NLR') ? 'PASSENGER' : t.symbol.startsWith('WRK') ? 'WORK_TRAIN' : 'ROAD') as D.Job['type'],
      trainId: t.id,
      startTime: t.departureAt.slice(11, 16),
      durationMinutes: Math.round((new Date(t.arrivalAt).getTime() - new Date(t.departureAt).getTime()) / 60000) + 60,
      positions: t.requiredPositions,
      craft: 'Engineer',
      requiredQualifications: t.requiredQualifications,
      status: 'ACTIVE' as const,
    })),
    ...jobDefs.map(([code, name, type, tid], i) => ({
      id: id('JOB', 100 + i),
      code,
      name,
      terminalId: tid,
      type,
      startTime: pick(['06:00', '07:00', '14:00', '15:00', '22:00']),
      durationMinutes: 480,
      positions: type === 'YARD' ? ['Yard Foreman', 'Locomotive Engineer'] : ['Locomotive Engineer', 'Conductor'],
      craft: type === 'YARD' ? 'Yard Foreman' : 'Conductor',
      requiredQualifications: type === 'YARD' ? ['YARD_OPS', 'CROR'] : ['CROR'],
      status: 'ACTIVE' as const,
    })),
  ];
}

function restFor(e: D.Employee): D.RestState {
  if (e.availability === 'ON_DUTY') return rnd() < 0.15 ? 'WARNING' : 'ON_DUTY';
  if (e.availability === 'RESTING') return rnd() < 0.12 ? 'HARD_STOP' : 'RESTING';
  return 'RESTED';
}

function seedDutyRest() {
  for (const e of db.employees) {
    const state = restFor(e);
    const limit24 = 12 * 60;
    const used24 = state === 'ON_DUTY' ? int(120, 600) : state === 'WARNING' ? int(600, 700) : state === 'HARD_STOP' ? limit24 : state === 'RESTING' ? int(480, 720) : int(0, 240);
    const used7 = Math.min(3600, used24 + int(900, 2800));
    const used28 = Math.min(12000, used7 * 3 + int(0, 1500));
    const required = state === 'RESTING' || state === 'HARD_STOP' ? 600 : 0;
    const completed = state === 'RESTING' ? int(60, 540) : state === 'HARD_STOP' ? int(0, 200) : state === 'RESTED' ? int(600, 1800) : 0;
    const timeline: D.DutyRestStatus['timeline'] = [];
    let cursor = subDays(new Date(), 3);
    for (let k = 0; k < 6; k++) {
      const dutyEnd = addMinutes(cursor, int(360, 690));
      timeline.push({ start: iso(cursor), end: iso(dutyEnd), kind: 'DUTY' });
      const restEnd = addMinutes(dutyEnd, int(480, 900));
      timeline.push({ start: iso(dutyEnd), end: iso(restEnd > new Date() ? new Date() : restEnd), kind: 'REST' });
      cursor = restEnd;
      if (cursor > new Date()) break;
    }
    db.dutyRest.set(e.id, {
      employeeId: e.id,
      employeeName: e.name,
      state,
      windows: [
        { window: '24H', usedMinutes: used24, limitMinutes: limit24 },
        { window: '7D', usedMinutes: used7, limitMinutes: 60 * 60 },
        { window: '28D', usedMinutes: used28, limitMinutes: 200 * 60 },
      ],
      currentDutyMinutes: state === 'ON_DUTY' || state === 'WARNING' ? used24 : 0,
      completedRestMinutes: completed,
      requiredRestMinutes: required,
      remainingDutyMinutes: Math.max(0, limit24 - used24),
      timeToLimitMinutes: state === 'ON_DUTY' || state === 'WARNING' ? Math.max(0, limit24 - used24) : null,
      projectedAvailableAt: required ? iso(addMinutes(new Date(), Math.max(0, required - completed))) : null,
      ruleVersion: 'DUTY-REST v2026.3 (synthetic)',
      explanation:
        state === 'HARD_STOP'
          ? 'Mandatory rest not yet completed after reaching maximum duty in the rolling 24-hour window. Employee cannot be called until projected availability.'
          : state === 'WARNING'
            ? 'Within 2 hours of the maximum on-duty limit for the rolling 24-hour window.'
            : state === 'RESTING'
              ? 'Off duty and completing required rest period.'
              : state === 'ON_DUTY'
                ? 'Currently on duty; time to limit shown.'
                : 'Fully rested; all rolling windows within limits.',
      evaluatedAt: iso(new Date()),
      timeline,
    });
  }
}

function seedBoards() {
  const defs: [string, string, D.BoardType, D.BoardOrdering, string][] = [
    ['North Bay Spareboard — Engineers', 'TRM-NB', 'SPARE', 'FIFO', 'Engineer'],
    ['North Bay Spareboard — Conductors', 'TRM-NB', 'SPARE', 'FIFO', 'Conductor'],
    ['North Bay Road Pool', 'TRM-NB', 'POOL', 'ROTATION', 'Engineer'],
    ['North Bay Yard Regular', 'TRM-NB', 'REGULAR', 'SENIORITY', 'Yard Foreman'],
    ['Cochrane Pool', 'TRM-CO', 'POOL', 'ROTATION', 'Conductor'],
    ['Cochrane Extra List', 'TRM-CO', 'EXTRA_LIST', 'SENIORITY', 'Trainperson'],
    ['Polar Bear Express Assigned', 'TRM-CO', 'ASSIGNED_JOB', 'SENIORITY', 'Assistant Conductor'],
    ['Englehart Relief Board', 'TRM-EN', 'RELIEF', 'FIFO', 'Engineer'],
    ['Timmins Spareboard', 'TRM-TI', 'SPARE', 'FIFO', 'Conductor'],
    ['Timmins Yard Regular', 'TRM-TI', 'REGULAR', 'SENIORITY', 'Yard Foreman'],
    ['Moosonee Relief Board', 'TRM-MO', 'RELIEF', 'FIFO', 'Trainperson'],
    ['Northlander Assigned Crew', 'TRM-NB', 'ASSIGNED_JOB', 'SENIORITY', 'Assistant Conductor'],
  ];
  db.boards = defs.map(([name, tid, type, ordering, craft], i) => {
    const pool = db.employees.filter((e) => e.craft === craft && e.status !== 'INACTIVE');
    const members = sample(pool, Math.min(pool.length, int(7, 12)));
    if (ordering === 'SENIORITY') members.sort((a, b) => a.seniorityRank - b.seniorityRank);
    return {
      id: id('BRD', i + 1),
      name,
      terminalId: tid,
      terminalName: terminalName(tid),
      type,
      ordering,
      craft,
      status: 'ACTIVE' as const,
      updatedAt: iso(subDays(new Date(), int(0, 3))),
      members: members.map((e, idx) => {
        const dr = db.dutyRest.get(e.id)!;
        const q = db.qualificationRecords.filter((r) => r.employeeId === e.id);
        const qs: D.QualState = q.some((r) => r.expiresOn && r.expiresOn < day(base)) ? 'EXPIRED' : q.some((r) => r.expiresOn && r.expiresOn < day(addDays(base, 30))) ? 'EXPIRING' : 'VALID';
        return {
          employeeId: e.id,
          name: e.name,
          number: e.number,
          position: idx + 1,
          craft: e.craft,
          terminalName: e.homeTerminalName,
          availability: e.availability,
          restStatus: dr.state,
          qualificationStatus: qs,
          mileage: int(1800, 9400),
          overtimeHours: int(0, 46),
          availableAt: dr.projectedAvailableAt ?? (e.availability === 'AVAILABLE' ? iso(subDays(new Date(), 0)) : iso(addMinutes(new Date(), int(60, 900)))),
          lastAssignment: `${pick(db.trains).symbol} · ${day(subDays(base, int(0, 4)))}`,
        };
      }),
    };
  });
  for (const b of db.boards) {
    db.boardHistory.set(
      b.id,
      Array.from({ length: 12 }, (_, k) => {
        const m = pick(b.members);
        const from = int(1, b.members.length);
        const to = k % 4 === 0 ? null : int(1, b.members.length);
        return {
          at: iso(subDays(new Date(), k * 0.4 + rnd())),
          employeeName: m.name,
          from,
          to,
          reason: to === null ? 'Called for assignment — marked up on return' : pick(['Tied up at away terminal', 'Returned from rest', 'Booked off sick', 'Marked up after leave', 'Rotation after assignment']),
          actor: pick(['system', 'dispatcher-1', 'dispatcher-2']),
        };
      }),
    );
  }
}

function seedVacancies() {
  const statuses: D.VacancyStatus[] = ['OPEN', 'OPEN', 'OPEN', 'CALLING', 'CALLING', 'OPEN', 'ESCALATED', 'FILLED', 'FILLED', 'FILLED', 'UNFILLED', 'CANCELLED', 'OPEN', 'FILLED'];
  db.vacancies = statuses.map((status, i) => {
    const job = db.jobs[i % db.jobs.length];
    const board = db.boards.find((b) => b.terminalId === job.terminalId) ?? db.boards[0];
    const pos = pick(job.positions);
    const start = addMinutes(new Date(), [45, 90, 150, 30, 70, 300, 20, 600, -120, -400, -60, 900, 720, -30][i]);
    const filler = status === 'FILLED' ? pick(board.members) : null;
    return {
      id: id('VAC', i + 1),
      jobId: job.id,
      jobName: job.name,
      trainNumber: db.trains.find((t) => t.id === job.trainId)?.symbol,
      boardId: board.id,
      boardName: board.name,
      terminalId: job.terminalId,
      terminalName: terminalName(job.terminalId),
      position: pos,
      startAt: iso(start),
      expectedMinutes: job.durationMinutes,
      requiredQualifications: db.positions.find((p) => p.name === pos)?.requiredQualifications ?? ['CROR'],
      status,
      priority: i === 6 || i === 3 ? 'CRITICAL' : i % 3 === 0 ? 'HIGH' : i % 5 === 0 ? 'LOW' : 'NORMAL',
      reason: pick(['Regular incumbent booked sick', 'Vacation coverage', 'Crew relief — hours of service', 'Additional train ordered', 'Incumbent on training']),
      createdAt: iso(subDays(start, 0.3)),
      filledBy: filler?.name ?? null,
      activeCallId: null,
      escalationLevel: status === 'ESCALATED' ? 2 : 0,
    } satisfies D.Vacancy;
  });
}

export function eligibleFor(v: D.Vacancy): D.EligibleCandidate[] {
  const board = db.boards.find((b) => b.id === v.boardId);
  const members = board?.members ?? [];
  const list = members.map((m) => {
    const e = db.employees.find((x) => x.id === m.employeeId)!;
    const reasons: string[] = [];
    const dr = db.dutyRest.get(e.id);
    if (dr?.state === 'HARD_STOP') reasons.push('Hard stop: mandatory rest not complete (DUTY-REST v2026.3)');
    if (dr?.state === 'ON_DUTY' || dr?.state === 'WARNING') reasons.push('Currently on duty');
    if (e.availability === 'ON_LEAVE' || e.availability === 'BOOKED_OFF') reasons.push(`Unavailable: ${e.availability.replace('_', ' ').toLowerCase()}`);
    const missing = v.requiredQualifications.filter((q) => !e.qualifications.includes(q));
    if (missing.length) reasons.push(`Missing qualification: ${missing.join(', ')}`);
    if (m.qualificationStatus === 'EXPIRED') reasons.push('Qualification expired');
    if (dr?.projectedAvailableAt && new Date(dr.projectedAvailableAt) > new Date(v.startAt)) reasons.push('Projected availability after required start');
    return { m, e, reasons };
  });
  const ranked = [...list].sort((a, b) => a.reasons.length - b.reasons.length || a.m.position - b.m.position);
  let firstEligible = true;
  return ranked.map(({ m, e, reasons }, idx) => {
    const eligible = reasons.length === 0;
    const recommended = eligible && firstEligible;
    if (recommended) firstEligible = false;
    return {
      employeeId: e.id,
      name: e.name,
      number: e.number,
      rank: idx + 1,
      eligible,
      recommended,
      availability: e.availability,
      restStatus: m.restStatus,
      qualificationStatus: m.qualificationStatus,
      seniorityRank: e.seniorityRank,
      boardPosition: m.position,
      availableAt: m.availableAt,
      exclusionReasons: reasons,
      explanation: eligible
        ? `Position ${m.position} on ${board?.name} (${board?.ordering} ordering); qualified; rested.`
        : `Excluded — ${reasons[0]}`,
    };
  });
}

function seedCalls() {
  const outcomes: D.CallOutcome[] = ['NO_ANSWER', 'REFUSED', 'ACCEPTED', 'UNAVAILABLE', 'INVALID_NUMBER'];
  db.vacancies.forEach((v, i) => {
    if (!['CALLING', 'FILLED', 'UNFILLED', 'ESCALATED'].includes(v.status)) return;
    const cands = eligibleFor(v).filter((c) => c.eligible);
    const callStart = subDays(new Date(v.startAt), 0.08);
    const attempts: D.CallAttempt[] = [];
    const n = v.status === 'CALLING' ? int(1, 3) : v.status === 'FILLED' ? int(1, 3) : int(3, 4);
    for (let k = 0; k < Math.min(n, Math.max(cands.length, 1)); k++) {
      const c = cands[k] ?? eligibleFor(v)[k];
      if (!c) break;
      const last = k === n - 1;
      const outcome: D.CallOutcome | null =
        v.status === 'CALLING' && last ? null : v.status === 'FILLED' && last ? 'ACCEPTED' : pick(outcomes.filter((o) => o !== 'ACCEPTED'));
      const st = addMinutes(callStart, k * 12);
      attempts.push({
        id: nextId('att'),
        sequence: k + 1,
        employeeId: c.employeeId,
        employeeName: c.name,
        channel: pick(['SMS', 'VOICE', 'VOICE', 'IN_APP'] as const),
        startedAt: iso(st),
        deliveryStatus: outcome === 'INVALID_NUMBER' ? 'FAILED' : outcome ? 'DELIVERED' : 'SENT',
        outcome,
        respondedAt: outcome ? iso(addMinutes(st, int(1, 10))) : null,
        note: outcome === 'REFUSED' ? 'Declined — family commitment' : undefined,
        recordedBy: outcome ? 'system' : undefined,
      });
    }
    const call: D.Call = {
      id: id('CALL', i + 1),
      vacancyId: v.id,
      mode: i % 3 === 0 ? 'SUPERVISED' : 'AUTO',
      status: v.status === 'CALLING' ? 'IN_PROGRESS' : v.status === 'FILLED' ? 'ACCEPTED' : v.status === 'ESCALATED' ? 'ESCALATED' : 'EXHAUSTED',
      startedAt: iso(callStart),
      startedBy: 'dispatcher-1',
      vacancyLabel: `${v.trainNumber ?? v.jobName} · ${v.position}`,
      attempts,
      escalated: v.status === 'ESCALATED',
    };
    db.calls.push(call);
    v.activeCallId = call.id;
  });
  db.overrides = [
    { id: 'OVR-0001', callId: db.calls[0]?.id ?? 'CALL-0001', employeeId: 'emp-0007', employeeName: employeeName('emp-0007'), reasonCode: 'EMERGENCY', note: 'Only qualified engineer for Moosonee territory; requesting override of board order.', status: 'PENDING', requestedBy: 'dispatcher-1', requestedAt: iso(subDays(new Date(), 0.02)) },
    { id: 'OVR-0002', callId: db.calls[1]?.id ?? 'CALL-0002', employeeId: 'emp-0012', employeeName: employeeName('emp-0012'), reasonCode: 'BOARD_EXHAUSTED', note: 'Spareboard exhausted; employee rest projected complete 15 min before start.', status: 'PENDING', requestedBy: 'dispatcher-2', requestedAt: iso(subDays(new Date(), 0.05)), hardStop: true },
    { id: 'OVR-0003', callId: db.calls[2]?.id ?? 'CALL-0003', employeeId: 'emp-0021', employeeName: employeeName('emp-0021'), reasonCode: 'QUALIFICATION_EQUIVALENT', note: 'Equivalent equipment qualification on file.', status: 'APPROVED', requestedBy: 'dispatcher-1', requestedAt: iso(subDays(new Date(), 1.2)) },
  ];
}

function seedRules() {
  const defs: [string, D.RuleCategory, string, D.RuleOutcome, D.RuleCondition, D.RuleStatus][] = [
    ['Maximum on-duty time (24h)', 'DUTY_HOURS', 'MAX_DUTY', 'HARD_STOP', { field: 'onDutyRolling24h', operator: 'GT', threshold: 12, unit: 'HOURS' }, 'ACTIVE'],
    ['Minimum rest after max duty', 'REST_PERIOD', 'MIN_REST', 'HARD_STOP', { field: 'restAfterDuty', operator: 'LT', threshold: 10, unit: 'HOURS' }, 'ACTIVE'],
    ['Weekly duty limit (7d)', 'DUTY_HOURS', 'MAX_DUTY_7D', 'HARD_STOP', { field: 'onDutyRolling7d', operator: 'GT', threshold: 60, unit: 'HOURS' }, 'ACTIVE'],
    ['Approaching duty limit warning', 'DUTY_HOURS', 'DUTY_WARNING', 'WARNING', { field: 'timeToLimit', operator: 'LT', threshold: 120, unit: 'MINUTES' }, 'ACTIVE'],
    ['Spareboard first-in first-out', 'CALLING_ORDER', 'CALL_ORDER', 'INFO', { field: 'boardPosition', operator: 'GTE', threshold: 1, unit: 'RANK' }, 'ACTIVE'],
    ['Mileage cap per pay period', 'MILEAGE', 'MAX_MILEAGE', 'DEPRIORITIZE', { field: 'mileagePeriod', operator: 'GT', threshold: 3800, unit: 'MILES' }, 'SCHEDULED'],
    ['Overtime equalization threshold', 'OVERTIME', 'OT_EQUALIZE', 'DEPRIORITIZE', { field: 'overtimeDeviation', operator: 'GT', threshold: 15, unit: 'HOURS' }, 'APPROVED'],
    ['Territory qualification required', 'QUALIFICATIONS', 'REQ_TERRITORY', 'HARD_STOP', { field: 'territoryQualified', operator: 'EQ', threshold: 'false', unit: 'NONE' }, 'ACTIVE'],
    ['Maximum concurrent vacation (prime)', 'VACATION_ALLOCATION', 'MAX_CONCURRENT_VAC', 'REQUIRE_APPROVAL', { field: 'concurrentAbsences', operator: 'GT', threshold: 3, unit: 'COUNT' }, 'SIMULATED'],
    ['Book-off notice period', 'LEAVE', 'BOOKOFF_NOTICE', 'WARNING', { field: 'noticeBeforeStart', operator: 'LT', threshold: 4, unit: 'HOURS' }, 'DRAFT'],
    ['Seniority bid award order', 'JOB_BIDDING', 'BID_SENIORITY', 'INFO', { field: 'seniorityRank', operator: 'GTE', threshold: 1, unit: 'RANK' }, 'ACTIVE'],
    ['Availability mark-up window', 'AVAILABILITY', 'MARKUP_WINDOW', 'WARNING', { field: 'markupAfterLeave', operator: 'GT', threshold: 2, unit: 'HOURS' }, 'DRAFT'],
    ['Seniority date tie-break', 'SENIORITY', 'SEN_TIEBREAK', 'INFO', { field: 'seniorityDateEqual', operator: 'EQ', threshold: 'true', unit: 'NONE' }, 'ACTIVE'],
  ];
  db.rules = defs.map(([name, category, type, outcome, cond, status], i) => ({
    id: id('RULE', i + 1),
    name,
    category,
    type,
    scope: i % 4 === 1 ? 'TERMINAL:TRM-CO' : i % 5 === 2 ? 'CRAFT:Engineer' : 'GLOBAL',
    condition: { [cond.field]: cond.threshold },
    conditions: [cond],
    outcome,
    priority: (i % 5) + 1,
    effectiveFrom: status === 'SCHEDULED' ? day(addDays(base, 14)) : '2026-01-01',
    effectiveTo: null,
    status,
    version: status === 'ACTIVE' ? int(2, 5) : 1,
    createdBy: pick(['admin-1', 'supervisor-1']),
    createdAt: iso(subDays(new Date(), int(5, 200))),
    approvedBy: ['ACTIVE', 'APPROVED', 'SCHEDULED'].includes(status) ? 'supervisor-1' : null,
    approvedAt: ['ACTIVE', 'APPROVED', 'SCHEDULED'].includes(status) ? iso(subDays(new Date(), int(1, 60))) : null,
    description: `${name}. Outcome ${outcome.replace('_', ' ').toLowerCase()} when ${cond.field} ${cond.operator} ${cond.threshold} ${cond.unit.toLowerCase()}.`,
  }));
}

function seedLeave() {
  const types: D.LeaveType[] = ['PERSONAL', 'SICK', 'VACATION', 'BOOK_OFF', 'REST', 'BEREAVEMENT', 'TRAINING'];
  for (let i = 0; i < 34; i++) {
    const e = pick(db.employees);
    const from = addDays(base, int(-20, 45));
    const status: D.RequestStatus = i < 12 ? 'PENDING' : pick(['APPROVED', 'APPROVED', 'DENIED', 'CANCELLED'] as const);
    db.leave.push({
      id: id('LV', i + 1),
      employeeId: e.id,
      employeeName: e.name,
      type: pick(types),
      from: iso(addMinutes(from, 8 * 60)),
      to: iso(addDays(from, int(1, 6))),
      status,
      note: pick(['Family event', 'Medical appointment', 'Pre-planned vacation', 'Fatigue — requesting additional rest', 'Funeral', '']),
      submittedAt: iso(subDays(from < new Date() ? from : new Date(), int(2, 15))),
      decidedBy: status === 'PENDING' ? null : 'supervisor-1',
      decisionNote: status === 'DENIED' ? 'Concurrent absence limit reached for this period' : null,
    });
  }
  // Own requests for the sample employee
  db.leave.push(
    { id: 'LV-0901', employeeId: 'emp-0001', employeeName: employeeName('emp-0001'), type: 'VACATION', from: iso(addDays(base, 20)), to: iso(addDays(base, 27)), status: 'PENDING', note: 'Family trip', submittedAt: iso(subDays(new Date(), 3)) },
    { id: 'LV-0902', employeeId: 'emp-0001', employeeName: employeeName('emp-0001'), type: 'PERSONAL', from: iso(subDays(base, 12)), to: iso(subDays(base, 11)), status: 'APPROVED', note: '', submittedAt: iso(subDays(new Date(), 20)), decidedBy: 'supervisor-1' },
  );
}

function seedVacation() {
  const mk = (rid: string, craft: string, tid: string, status: D.VacationRun['status']): D.VacationRun => {
    const emps = db.employees.filter((e) => e.craft === craft).sort((a, b) => a.seniorityRank - b.seniorityRank).slice(0, 14);
    return {
      id: rid,
      craft,
      terminalId: tid,
      year: 2027,
      status,
      createdAt: iso(subDays(new Date(), int(1, 20))),
      allocations: emps.map((e, k) => {
        const s = addDays(new Date('2027-01-04'), (k * 3 + int(0, 30)) * 7);
        return {
          employeeId: e.id,
          employeeName: e.name,
          seniorityRank: e.seniorityRank,
          weeks: Array.from({ length: int(2, 4) }, (_, w) => ({ start: day(addDays(s, w * 7)), end: day(addDays(s, w * 7 + 6)), choice: k < 9 ? w + 1 : null })),
          preferenceHonouredPct: k < 9 ? 100 : int(40, 90),
          note: k >= 9 ? 'Lower-ranked choices allocated due to concurrent-absence limit in prime period' : undefined,
        };
      }),
      conflicts: status === 'PREVIEW' ? ['Week of 2027-07-26: 4 requested vs limit 3 (Prime summer)', '2 employees have no preferences on file — allocated by system'] : [],
    };
  };
  db.vacationRuns = [mk('VR-0001', 'Engineer', 'TRM-NB', 'PREVIEW'), mk('VR-0002', 'Conductor', 'TRM-CO', 'PUBLISHED')];
}

function seedBidding() {
  const jobsA = db.jobs.slice(0, 5).map((j) => j.id);
  const jobsB = db.jobs.slice(5, 10).map((j) => j.id);
  db.bidCycles = [
    { id: 'BID-2027-01', name: 'Spring 2027 general bid', jobIds: jobsA, opens: iso(subDays(new Date(), 3)), closes: iso(addDays(new Date(), 6)), status: 'OPEN', bidsSubmitted: 22, eligibleCount: 48 },
    { id: 'BID-2026-04', name: 'Winter 2026 Cochrane pool', jobIds: jobsB, opens: iso(subDays(new Date(), 25)), closes: iso(subDays(new Date(), 10)), status: 'AWARDS_PREVIEWED', bidsSubmitted: 31, eligibleCount: 35 },
    { id: 'BID-2026-03', name: 'Fall 2026 yard assignments', jobIds: db.jobs.slice(14, 18).map((j) => j.id), opens: iso(subDays(new Date(), 90)), closes: iso(subDays(new Date(), 75)), status: 'PUBLISHED', bidsSubmitted: 27, eligibleCount: 30 },
    { id: 'BID-2027-02', name: 'Northlander summer crew', jobIds: db.jobs.slice(2, 4).map((j) => j.id), opens: iso(addDays(new Date(), 20)), closes: iso(addDays(new Date(), 34)), status: 'DRAFT', bidsSubmitted: 0, eligibleCount: 18 },
  ];
  for (const c of db.bidCycles.slice(0, 3)) {
    const bidders = sample(db.employees.filter((e) => e.status === 'ACTIVE'), c.bidsSubmitted ?? 10);
    for (const e of bidders) db.bids.push({ cycleId: c.id, employeeId: e.id, employeeName: e.name, seniorityRank: e.seniorityRank, rankedJobIds: sample(c.jobIds, Math.min(3, c.jobIds.length)), submittedAt: iso(subDays(new Date(c.closes), rnd() * 5)), revisions: int(0, 2) });
  }
  db.bids.push({ cycleId: 'BID-2027-01', employeeId: 'emp-0001', employeeName: employeeName('emp-0001'), seniorityRank: 4, rankedJobIds: [jobsA[1], jobsA[0]], submittedAt: iso(subDays(new Date(), 1)), revisions: 1 });
  for (const c of db.bidCycles.filter((x) => x.status === 'AWARDS_PREVIEWED' || x.status === 'PUBLISHED')) db.awards.set(c.id, computeAwards(c));
}

export function computeAwards(c: D.BidCycle): D.BidAward[] {
  const bids = db.bids.filter((b) => b.cycleId === c.id).sort((a, b) => a.seniorityRank - b.seniorityRank);
  const taken = new Set<string>();
  const awarded = new Set<string>();
  const out: D.BidAward[] = [];
  for (const b of bids) {
    for (const [pi, jid] of b.rankedJobIds.entries()) {
      if (taken.has(jid) || awarded.has(b.employeeId)) continue;
      taken.add(jid);
      awarded.add(b.employeeId);
      out.push({ jobId: jid, jobName: db.jobs.find((j) => j.id === jid)?.name ?? jid, employeeId: b.employeeId, employeeName: b.employeeName, seniorityRank: b.seniorityRank, preferenceRank: pi + 1, explanation: `Senior-most qualified bidder (rank ${b.seniorityRank}); choice #${pi + 1}${pi > 0 ? ' — higher choices awarded to more senior bidders' : ''}.` });
      break;
    }
  }
  for (const jid of c.jobIds.filter((j) => !taken.has(j))) out.push({ jobId: jid, jobName: db.jobs.find((j) => j.id === jid)?.name ?? jid, employeeId: null, employeeName: null, seniorityRank: null, preferenceRank: null, explanation: 'No qualified bids — job will be filled by junior-most qualified employee (force assignment).' });
  return out;
}

function seedSchedule() {
  const kinds: D.Assignment['kind'][] = ['REGULAR', 'REGULAR', 'REGULAR', 'TEMPORARY', 'RELIEF', 'DEADHEAD', 'EXTRA'];
  for (let d = -7; d <= 21; d++) {
    for (const job of db.jobs) {
      if (rnd() < 0.35) continue;
      const [h, m] = job.startTime.split(':').map(Number);
      const start = addMinutes(addDays(base, d), h * 60 + m);
      const pos = pick(job.positions);
      const candidates = db.employees.filter((e) => db.positions.find((p) => p.name === pos)?.craft === e.craft);
      const e = rnd() < 0.08 ? null : pick(candidates.length ? candidates : db.employees);
      const kind = pick(kinds);
      const warnings: string[] = [];
      if (e && db.dutyRest.get(e.id)?.state === 'WARNING' && d === 0) warnings.push('Projected to exceed 24h duty window');
      if (!e) warnings.push('Uncovered — no employee assigned');
      if (e && rnd() < 0.04) warnings.push('Overlaps another assignment');
      db.assignments.push({
        id: nextId('ASG'),
        employeeId: e?.id ?? null,
        employeeName: e?.name ?? null,
        jobId: job.id,
        jobName: job.name,
        trainNumber: db.trains.find((t) => t.id === job.trainId)?.symbol,
        terminalId: job.terminalId,
        terminalName: terminalName(job.terminalId),
        position: pos,
        kind,
        start: iso(start),
        end: iso(addMinutes(start, job.durationMinutes ?? 480)),
        status: d < 0 ? 'COMPLETED' : d === 0 ? pick(['CONFIRMED', 'IN_PROGRESS'] as const) : pick(['PLANNED', 'CONFIRMED'] as const),
        recurrence: kind === 'REGULAR' ? 'FREQ=DAILY' : null,
        warnings,
      });
    }
  }
  // Ensure the sample employee has a schedule
  const me = db.employees[0];
  for (let d = -2; d <= 14; d += 2) {
    const job = db.jobs[d % 2 === 0 ? 4 : 5];
    const start = addMinutes(addDays(base, d), 6 * 60 + 30);
    db.assignments.push({ id: nextId('ASG'), employeeId: me.id, employeeName: me.name, jobId: job.id, jobName: job.name, trainNumber: db.trains.find((t) => t.id === job.trainId)?.symbol, terminalId: job.terminalId, terminalName: terminalName(job.terminalId), position: 'Locomotive Engineer', kind: d === 6 ? 'DEADHEAD' : 'REGULAR', start: iso(start), end: iso(addMinutes(start, 600)), status: d < 0 ? 'COMPLETED' : 'CONFIRMED', recurrence: null, warnings: [] });
  }
  db.templates = [
    { id: 'TPL-1', name: 'North Bay weekday yard', terminalId: 'TRM-NB', recurrence: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', active: true, slots: [{ jobName: 'North Bay Yard Job 1', position: 'Yard Foreman', start: '07:00', durationMinutes: 480 }, { jobName: 'North Bay Yard Job 1', position: 'Locomotive Engineer', start: '07:00', durationMinutes: 480 }, { jobName: 'North Bay Yard Job 2', position: 'Yard Foreman', start: '15:00', durationMinutes: 480 }] },
    { id: 'TPL-2', name: 'Polar Bear Express crew', terminalId: 'TRM-CO', recurrence: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA', active: true, slots: [{ jobName: 'Train PBX-421', position: 'Locomotive Engineer', start: '09:00', durationMinutes: 360 }, { jobName: 'Train PBX-421', position: 'Conductor', start: '09:00', durationMinutes: 360 }, { jobName: 'Train PBX-421', position: 'Assistant Conductor', start: '09:00', durationMinutes: 360 }] },
    { id: 'TPL-3', name: 'Northlander daily', terminalId: 'TRM-NB', recurrence: 'FREQ=DAILY', active: true, slots: [{ jobName: 'Train NLR-101', position: 'Locomotive Engineer', start: '07:30', durationMinutes: 480 }, { jobName: 'Train NLR-101', position: 'Conductor', start: '07:30', durationMinutes: 480 }] },
    { id: 'TPL-4', name: 'Winter work train', terminalId: 'TRM-EN', recurrence: 'FREQ=WEEKLY;BYDAY=TU,TH', active: false, slots: [{ jobName: 'Englehart Work Train', position: 'Locomotive Engineer', start: '06:00', durationMinutes: 600 }] },
  ];
}

function seedFeeds() {
  db.notices = [
    { id: 'NOT-0001', title: 'Winter operating bulletin 2026-12', body: 'Cold-weather air brake test procedures are in effect from December 15. Review GOI section 5 before your next tour of duty.', publishedAt: iso(subDays(new Date(), 2)), requiresAck: true, acknowledgedAt: null, severity: 'IMPORTANT' },
    { id: 'NOT-0002', title: 'Spring 2027 general bid now open', body: 'The spring general bid is open until the closing date shown in Job Bidding. Rank as many positions as you wish.', publishedAt: iso(subDays(new Date(), 3)), requiresAck: false, acknowledgedAt: null, severity: 'INFO' },
    { id: 'NOT-0003', title: 'Slow order — Island Falls Sub mile 142–147', body: 'Temporary slow order 25 mph due to track work. Expect extended running times on PBX trains.', publishedAt: iso(subDays(new Date(), 1)), requiresAck: true, acknowledgedAt: null, severity: 'CRITICAL' },
    { id: 'NOT-0004', title: 'Holiday schedule changes', body: 'Northlander service operates a holiday schedule December 24 – January 2.', publishedAt: iso(subDays(new Date(), 6)), requiresAck: false, acknowledgedAt: iso(subDays(new Date(), 5)), severity: 'INFO' },
  ];
  const actions: [D.ActivityItem['kind'], string, string][] = [
    ['CALL', 'accepted call for', 'NLR-101 · Conductor'],
    ['VACANCY', 'created vacancy', 'North Bay Yard Job 2 · Yard Foreman'],
    ['ASSIGNMENT', 'moved assignment', 'PBX-421 · Engineer to 09:30'],
    ['RULE', 'approved rule', 'Overtime equalization threshold v1'],
    ['LEAVE', 'approved leave for', 'M. Gagnon (Dec 28–29)'],
    ['EMPLOYEE', 'updated qualifications for', 'R. Côté'],
    ['SYSTEM', 'completed HR synchronization', '118 records processed'],
    ['CALL', 'escalated vacancy', 'TICO-312 · Engineer'],
    ['CALL', 'no answer from', 'L. Fortin (attempt 2)'],
  ];
  db.activity = Array.from({ length: 24 }, (_, k) => {
    const [kind, action, target] = actions[k % actions.length];
    return { id: nextId('act'), at: iso(subDays(new Date(), k * 0.03 + rnd() * 0.02)), actor: kind === 'SYSTEM' ? 'System' : pick(['Jordan Lefebvre', 'Priya Natarajan', 'Marc Tremblay', 'Automated caller']), action, target, kind };
  });
  db.notifications = [
    { id: 'N-1', title: 'Vacancy escalated', body: 'TICO-312 Engineer — no eligible crew after 4 attempts.', at: iso(subDays(new Date(), 0.01)), kind: 'VACANCY', severity: 'CRITICAL', read: false, href: '/vacancies/VAC-0007' },
    { id: 'N-2', title: 'Hard stop approaching', body: '3 on-duty employees are within 60 minutes of the 24h limit.', at: iso(subDays(new Date(), 0.02)), kind: 'COMPLIANCE', severity: 'WARNING', read: false, href: '/duty-rest' },
    { id: 'N-3', title: 'Override approval requested', body: 'Dispatcher requested an override on CALL-0004.', at: iso(subDays(new Date(), 0.04)), kind: 'APPROVAL', severity: 'WARNING', read: false, href: '/approvals' },
    { id: 'N-4', title: 'Call accepted', body: 'NLR-101 Conductor filled by M. Gagnon.', at: iso(subDays(new Date(), 0.06)), kind: 'CALL', severity: 'INFO', read: true, href: '/calling' },
    { id: 'N-5', title: 'Payroll export sent', body: 'Period Dec 1–15 acknowledged by payroll.', at: iso(subDays(new Date(), 0.5)), kind: 'SYSTEM', severity: 'INFO', read: true },
    { id: 'N-6', title: 'New notice published', body: 'Slow order — Island Falls Sub.', at: iso(subDays(new Date(), 1)), kind: 'NOTICE', severity: 'INFO', read: true },
  ];
}

function seedApprovals() {
  const kinds: [D.ApprovalKind, string, string][] = [
    ['LEAVE', 'Leave request — Personal (2 days)', 'PERSONAL_LEAVE'],
    ['TIME_RECORD', 'Manual time entry — Dec 22', 'MISSED_CLOCK'],
    ['RULE', 'Rule activation — Mileage cap per pay period v1', 'POLICY_CHANGE'],
    ['ASSIGNMENT_OVERRIDE', 'Assignment override — PBX-421 Engineer', 'OPERATIONAL_NEED'],
    ['VACATION', 'Vacation run publication — Engineers NB 2027', 'ANNUAL_ALLOCATION'],
    ['BID', 'Bid awards — Winter 2026 Cochrane pool', 'BID_AWARD'],
    ['CALL_OVERRIDE', 'Call override — out-of-order call', 'EMERGENCY'],
  ];
  db.approvals = Array.from({ length: 16 }, (_, k) => {
    const [kind, title, reason] = kinds[k % kinds.length];
    const e = pick(db.employees);
    const hardStop = kind === 'CALL_OVERRIDE' && k === 6;
    return {
      id: id('APR', k + 1),
      kind,
      title,
      requestedBy: pick(['Jordan Lefebvre (dispatcher-1)', 'Priya Natarajan (scheduler-1)', e.name]),
      employee: kind === 'RULE' || kind === 'VACATION' || kind === 'BID' ? null : e.name,
      submittedAt: iso(subDays(new Date(), k * 0.15 + rnd() * 0.1)),
      reasonCode: reason,
      explanation: pick(['Employee forgot to clock in at North Bay; supervisor confirmed start time by radio log.', 'Operational need — only qualified employee available for the territory.', 'Annual allocation preview reviewed; 2 conflicts resolved manually.', 'Requested by employee for family event.']),
      before: kind === 'TIME_RECORD' ? { onDuty: '—', offDuty: '2026-12-22 18:10' } : kind === 'ASSIGNMENT_OVERRIDE' ? { employee: 'Unassigned', start: '09:00' } : kind === 'RULE' ? { status: 'APPROVED', threshold: '—' } : null,
      after: kind === 'TIME_RECORD' ? { onDuty: '2026-12-22 06:00', offDuty: '2026-12-22 18:10' } : kind === 'ASSIGNMENT_OVERRIDE' ? { employee: e.name, start: '09:30' } : kind === 'RULE' ? { status: 'ACTIVE', threshold: '3800 miles' } : null,
      ruleVersion: kind === 'CALL_OVERRIDE' || kind === 'ASSIGNMENT_OVERRIDE' ? 'DUTY-REST v2026.3' : kind === 'RULE' ? 'MAX_MILEAGE v1' : null,
      level: k % 5 === 0 ? 2 : 1,
      levelsRequired: kind === 'RULE' || kind === 'VACATION' ? 2 : 1,
      status: k < 11 ? 'PENDING' : k === 11 ? 'ESCALATED' : pick(['APPROVED', 'DENIED'] as const),
      escalation: k === 11 ? 'Escalated to Manager — exceeded 4h SLA' : null,
      hardStop,
      history: [
        { at: iso(subDays(new Date(), k * 0.15 + 0.2)), actor: 'System', action: 'Submitted' },
        ...(k % 5 === 0 ? [{ at: iso(subDays(new Date(), k * 0.15 + 0.1)), actor: 'Marc Tremblay', action: 'Approved (level 1)', note: 'Verified with crew office' }] : []),
      ],
    };
  });
}

function seedAttendance() {
  for (let d = 0; d < 7; d++) {
    const date = subDays(base, d);
    for (const e of sample(db.employees, 26)) {
      const absent = rnd() < 0.07;
      const ordered = addMinutes(date, int(240, 900));
      const on = addMinutes(ordered, int(60, 120));
      const worked = absent ? 0 : int(360, 720);
      db.attendance.push({
        id: nextId('att'),
        employeeId: e.id,
        employeeName: e.name,
        date: day(date),
        orderedAt: absent ? null : iso(ordered),
        onDutyAt: absent ? null : iso(on),
        offDutyAt: absent ? null : iso(addMinutes(on, worked)),
        workedMinutes: worked,
        status: absent ? pick(['ABSENT', 'LEAVE', 'BOOKED_OFF'] as const) : rnd() < 0.06 ? 'LATE' : 'PRESENT',
        source: rnd() < 0.08 ? 'MANUAL' : 'SYSTEM',
        approval: d < 2 && rnd() < 0.25 ? 'PENDING' : 'APPROVED',
      });
      if (!absent && rnd() < 0.6) db.mileage.push({ id: nextId('mi'), employeeId: e.id, employeeName: e.name, date: day(date), trainNumber: pick(db.trains).symbol, miles: int(60, 260), approval: d < 2 && rnd() < 0.3 ? 'PENDING' : 'APPROVED' });
      if (!absent && worked > 600) db.overtime.push({ id: nextId('ot'), employeeId: e.id, employeeName: e.name, date: day(date), hours: Math.round(((worked - 480) / 60) * 10) / 10, reason: pick(['Train delayed — freight interference', 'Weather', 'Relief crew late', 'Switching extended']), approval: d < 2 ? 'PENDING' : 'APPROVED' });
    }
  }
  db.corrections = Array.from({ length: 6 }, (_, k) => {
    const e = pick(db.employees);
    const prev = addMinutes(subDays(base, k + 1), 6 * 60);
    return { id: nextId('tc'), employeeId: e.id, employeeName: e.name, recordDate: day(prev), field: pick(['ON_DUTY', 'OFF_DUTY', 'ORDER_TIME'] as const), previous: iso(prev), requested: iso(addMinutes(prev, pick([-30, -15, 20, 45]))), reason: pick(['Clock terminal offline', 'Delayed sign-off after inspection', 'Called earlier than recorded']), status: k < 4 ? 'PENDING' : 'APPROVED' };
  });
  db.payrollBatches = [
    { id: 'PAY-2026-24', from: '2026-12-01', to: '2026-12-15', records: 1843, status: 'ACKNOWLEDGED', createdAt: iso(subDays(new Date(), 8)), createdBy: 'manager-1' },
    { id: 'PAY-2026-23', from: '2026-11-16', to: '2026-11-30', records: 1790, status: 'ACKNOWLEDGED', createdAt: iso(subDays(new Date(), 23)), createdBy: 'manager-1' },
    { id: 'PAY-2026-22', from: '2026-11-01', to: '2026-11-15', records: 1812, status: 'FAILED', createdAt: iso(subDays(new Date(), 38)), createdBy: 'manager-1' },
  ];
}

function seedAdmin() {
  const roleList: D.RoleKey[] = ['ADMIN', 'DISPATCHER', 'DISPATCHER', 'SCHEDULER', 'SUPERVISOR', 'SUPERVISOR', 'MANAGER', 'EMPLOYEE', 'EMPLOYEE', 'EMPLOYEE', 'DISPATCHER', 'SCHEDULER', 'EMPLOYEE', 'MANAGER'];
  const names = ['Alex Morgan', 'Jordan Lefebvre', 'Casey Doucette', 'Priya Natarajan', 'Marc Tremblay', 'Erin Cormier', 'Sarah Whitfield', 'Daniel Bouchard', 'Marie Gagnon', 'Luc Roy', 'Sam Okafor', 'Rita Hamel', 'Jacob Kerr', 'Grace Lindqvist'];
  db.users = names.map((n, k) => ({
    id: id('USR', k + 1),
    name: n,
    email: `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@ontc.example`,
    roles: k === 4 ? ['SUPERVISOR', 'DISPATCHER'] : [roleList[k]],
    terminals: k % 3 === 0 ? ['ALL'] : [pick(db.terminals).code],
    status: k === 12 ? 'DISABLED' : k === 13 ? 'INVITED' : 'ACTIVE',
    lastSignIn: k === 13 ? null : iso(subDays(new Date(), rnd() * 6)),
    source: k === 11 ? 'LOCAL' : 'ENTRA_ID',
  }));
  db.templatesNotif = [
    { id: 'TPL-SMS-CALL', name: 'Crew call — SMS', channel: 'SMS', event: 'call.attempt', body: 'ONTC CrewRail: {{employee.firstName}}, you are called for {{vacancy.job}} ({{vacancy.position}}) on-duty {{vacancy.startAt}} at {{terminal.name}}. Reply 1 to ACCEPT, 2 to DECLINE within {{call.responseMinutes}} min.', fields: ['employee.firstName', 'vacancy.job', 'vacancy.position', 'vacancy.startAt', 'terminal.name', 'call.responseMinutes'], updatedAt: iso(subDays(new Date(), 12)), active: true },
    { id: 'TPL-VOICE-CALL', name: 'Crew call — Voice', channel: 'VOICE', event: 'call.attempt', body: 'This is Ontario Northland crew calling for {{employee.firstName}}. You are called for {{vacancy.job}} as {{vacancy.position}}, on duty at {{vacancy.startAt}}. Press 1 to accept, 2 to decline.', fields: ['employee.firstName', 'vacancy.job', 'vacancy.position', 'vacancy.startAt'], updatedAt: iso(subDays(new Date(), 30)), active: true },
    { id: 'TPL-EMAIL-CALL', name: 'Crew call — Email', channel: 'EMAIL', event: 'call.attempt', subject: 'CrewRail call: {{vacancy.job}} {{vacancy.startAt}}', body: 'Hello {{employee.firstName}},\n\nYou have been called for {{vacancy.job}} ({{vacancy.position}}), on duty {{vacancy.startAt}} at {{terminal.name}}.\n\nRespond in the CrewRail app within {{call.responseMinutes}} minutes.', fields: ['employee.firstName', 'vacancy.job', 'vacancy.position', 'vacancy.startAt', 'terminal.name', 'call.responseMinutes'], updatedAt: iso(subDays(new Date(), 45)), active: true },
    { id: 'TPL-APP-CALL', name: 'Crew call — In-app', channel: 'IN_APP', event: 'call.attempt', body: 'Called: {{vacancy.job}} · {{vacancy.position}} · {{vacancy.startAt}}', fields: ['vacancy.job', 'vacancy.position', 'vacancy.startAt'], updatedAt: iso(subDays(new Date(), 45)), active: true },
    { id: 'TPL-SMS-LEAVE', name: 'Leave decision — SMS', channel: 'SMS', event: 'leave.decided', body: 'ONTC CrewRail: your {{leave.type}} request for {{leave.from}}–{{leave.to}} was {{leave.decision}}.', fields: ['leave.type', 'leave.from', 'leave.to', 'leave.decision'], updatedAt: iso(subDays(new Date(), 60)), active: true },
    { id: 'TPL-EMAIL-QUAL', name: 'Qualification expiry — Email', channel: 'EMAIL', event: 'qualification.expiring', subject: 'Action required: {{qualification.name}} expires {{qualification.expiresOn}}', body: 'Hello {{employee.firstName}},\n\nYour {{qualification.name}} expires on {{qualification.expiresOn}}. Please book requalification with your supervisor.', fields: ['employee.firstName', 'qualification.name', 'qualification.expiresOn'], updatedAt: iso(subDays(new Date(), 90)), active: true },
  ];
  db.notificationLog = Array.from({ length: 40 }, (_, k) => {
    const st = k % 9 === 0 ? 'FAILED' : k % 7 === 0 ? 'QUEUED' : pick(['DELIVERED', 'DELIVERED', 'SENT'] as const);
    const t = pick(db.templatesNotif);
    return { id: nextId('nl'), at: iso(subDays(new Date(), k * 0.05)), channel: t.channel, recipient: t.channel === 'EMAIL' ? `${pick(FIRST).toLowerCase()}@ontc.example` : `+1 705 ••• ${int(1000, 9999)}`, template: t.name, status: st, error: st === 'FAILED' ? pick(['Carrier rejected: invalid number', 'Mailbox unavailable', 'Gateway timeout']) : null, attempts: st === 'FAILED' ? 3 : 1 };
  });
  db.settings = { organizationName: 'Ontario Northland Transportation Commission', operatingTimezone: 'America/Toronto', defaultTerminalId: 'TRM-NB', callResponseWindowMinutes: 10, escalationContacts: ['crew.office@ontc.example', 'operations.manager@ontc.example'], sessionTimeoutMinutes: 30, maskSensitiveData: true, supportEmail: 'crewrail.support@ontc.example' };
  db.retention = [
    { id: 'RET-1', dataset: 'Crew call recordings & logs', retentionYears: 7, basis: 'Regulatory record-keeping', action: 'ARCHIVE' },
    { id: 'RET-2', dataset: 'Duty & rest records', retentionYears: 7, basis: 'Railway safety regulation', action: 'ARCHIVE' },
    { id: 'RET-3', dataset: 'Medical qualification evidence', retentionYears: 3, basis: 'Privacy minimisation', action: 'DELETE' },
    { id: 'RET-4', dataset: 'Audit events', retentionYears: 10, basis: 'Internal audit policy', action: 'ARCHIVE' },
    { id: 'RET-5', dataset: 'Terminated employee profiles', retentionYears: 7, basis: 'Employment records', action: 'ANONYMIZE' },
    { id: 'RET-6', dataset: 'Notification delivery logs', retentionYears: 2, basis: 'Operational need', action: 'DELETE' },
  ];
  db.holds = [
    { id: 'LH-1', name: 'Incident 2026-0419 investigation', scope: 'Calls, duty/rest, audit — Cochrane, Apr 2026', placedBy: 'Legal counsel', placedAt: iso(subDays(new Date(), 200)), status: 'ACTIVE' },
    { id: 'LH-2', name: 'Grievance G-2025-112', scope: 'Seniority & bidding records — Engineers', placedBy: 'Labour relations', placedAt: iso(subDays(new Date(), 320)), status: 'RELEASED' },
  ];
  db.privacyRequests = [
    { id: 'PR-1', kind: 'ACCESS', employeeName: 'Luc Roy', submittedAt: iso(subDays(new Date(), 5)), dueAt: iso(addDays(new Date(), 25)), status: 'IN_REVIEW', detail: 'Copy of all call records for 2026' },
    { id: 'PR-2', kind: 'CORRECTION', employeeName: 'Marie Gagnon', submittedAt: iso(subDays(new Date(), 2)), dueAt: iso(addDays(new Date(), 28)), status: 'RECEIVED', detail: 'Seniority date recorded incorrectly' },
    { id: 'PR-3', kind: 'EXPORT', employeeName: 'Ryan Fortin', submittedAt: iso(subDays(new Date(), 40)), dueAt: iso(subDays(new Date(), 10)), status: 'COMPLETED', detail: 'Export personal profile & qualifications' },
  ];
}

function seedIntegrations() {
  const mk = (key: D.IntegrationKey, name: string, description: string, status: D.Integration['status'], score: number, config: D.Integration['config']): D.Integration => ({
    key, name, description, status,
    lastSyncAt: status === 'NOT_CONFIGURED' ? null : iso(subDays(new Date(), rnd() * 0.1)),
    nextSyncAt: status === 'NOT_CONFIGURED' ? null : iso(addMinutes(new Date(), int(5, 55))),
    processed24h: status === 'NOT_CONFIGURED' ? 0 : int(200, 4000),
    rejected24h: status === 'DEGRADED' ? int(12, 40) : int(0, 4),
    errors24h: status === 'DEGRADED' ? int(3, 9) : 0,
    healthScore: score,
    config,
  });
  db.integrations = [
    mk('ENTRA_ID', 'Microsoft Entra ID', 'Single sign-on, MFA and app-role assignment', 'CONNECTED', 100, { tenant: 'ontc.onmicrosoft.com', appRoles: 'CrewRail.*', groupSync: true }),
    mk('HR', 'HR System', 'Employee master, status and organisation data', 'CONNECTED', 97, { schedule: 'Every 1h', mode: 'Delta', endpoint: 'hr-api (configured server-side)' }),
    mk('TIME_ATTENDANCE', 'Time and Attendance', 'Clock events and time-record reconciliation', 'DEGRADED', 72, { schedule: 'Every 15 min', mode: 'Push', endpoint: 'ta-gateway (configured server-side)' }),
    mk('PAYROLL', 'Payroll', 'Outbound payroll events (no salary processing in CrewRail)', 'CONNECTED', 95, { schedule: 'Semi-monthly', format: 'CSV over SFTP', endpoint: 'payroll-sftp (configured server-side)' }),
    mk('ERP', 'ERP', 'Future connection for cost and job data', 'NOT_CONFIGURED', 0, { mode: 'Not set up' }),
    mk('NOTIFICATION_GATEWAY', 'Notification Gateway', 'SMS, voice and email delivery for crew calling', 'CONNECTED', 99, { smsProvider: 'Configured server-side', voiceProvider: 'Configured server-side', fallbackChannel: 'EMAIL' }),
  ];
  db.mappings.set('HR', [
    { source: 'employee_id', target: 'externalId', transform: 'TRIM', required: true },
    { source: 'full_name', target: 'name', transform: 'TRIM', required: true },
    { source: 'job_class', target: 'craft', transform: 'LOOKUP', required: true },
    { source: 'seniority_dt', target: 'seniorityDate', transform: 'DATE_ISO', required: true },
    { source: 'emp_status', target: 'status', transform: 'UPPERCASE', required: true },
    { source: 'work_email', target: 'email', transform: 'TRIM', required: false },
    { source: 'home_loc', target: 'homeTerminalId', transform: 'LOOKUP', required: false },
  ]);
  db.mappings.set('TIME_ATTENDANCE', [
    { source: 'badge_no', target: 'employeeNumber', transform: 'TRIM', required: true },
    { source: 'punch_in', target: 'onDuty', transform: 'DATE_ISO', required: true },
    { source: 'punch_out', target: 'offDuty', transform: 'DATE_ISO', required: true },
  ]);
  db.mappings.set('PAYROLL', [
    { source: 'employeeNumber', target: 'EMPNO', transform: 'NONE', required: true },
    { source: 'code', target: 'EARN_CODE', transform: 'UPPERCASE', required: true },
    { source: 'hours', target: 'HOURS', transform: 'NONE', required: true },
    { source: 'miles', target: 'MILES', transform: 'NONE', required: false },
  ]);
  db.mappings.set('NOTIFICATION_GATEWAY', [{ source: 'contactPreferences.primary', target: 'channel', transform: 'NONE', required: true }]);
  db.mappings.set('ENTRA_ID', [{ source: 'roles', target: 'CrewRail role', transform: 'LOOKUP', required: true }]);
  for (const i of db.integrations.filter((x) => x.status !== 'NOT_CONFIGURED')) {
    for (let k = 0; k < 10; k++) {
      const st = subDays(new Date(), k * 0.1 + 0.02);
      const status: D.SyncRun['status'] = i.status === 'DEGRADED' && k % 3 === 0 ? 'PARTIAL' : k === 7 && i.key === 'HR' ? 'FAILED' : 'SUCCESS';
      db.syncRuns.push({ id: nextId('run'), integration: i.key, startedAt: iso(st), finishedAt: iso(addMinutes(st, int(1, 6))), processed: int(40, 500), rejected: status === 'PARTIAL' ? int(3, 15) : status === 'FAILED' ? 0 : int(0, 2), status });
    }
  }
  db.failedMessages = [
    { id: 'FM-1', integration: 'TIME_ATTENDANCE', at: iso(subDays(new Date(), 0.05)), reference: 'punch ON14567 2026-12-23T06:02', error: 'Unknown employee number', attempts: 3, status: 'FAILED' },
    { id: 'FM-2', integration: 'TIME_ATTENDANCE', at: iso(subDays(new Date(), 0.08)), reference: 'punch ON10512 2026-12-23T18:44', error: 'Off-duty precedes on-duty', attempts: 1, status: 'FAILED' },
    { id: 'FM-3', integration: 'HR', at: iso(subDays(new Date(), 0.7)), reference: 'EXT-2231 status update', error: 'Craft code "LOCO2" not mapped', attempts: 2, status: 'FAILED' },
    { id: 'FM-4', integration: 'NOTIFICATION_GATEWAY', at: iso(subDays(new Date(), 0.12)), reference: 'SMS att-9021', error: 'Carrier rejected: invalid number', attempts: 3, status: 'FAILED' },
    { id: 'FM-5', integration: 'PAYROLL', at: iso(subDays(new Date(), 38)), reference: 'Batch PAY-2026-22', error: 'SFTP connection reset', attempts: 5, status: 'RETRY_QUEUED' },
  ];
  db.savedReports = [
    { id: 'SR-1', name: 'Weekly refusals by terminal', dataset: 'calls', columns: ['terminal', 'outcome', 'count'], groupBy: 'terminal', aggregation: 'COUNT', measure: null, chart: 'BAR', filters: [{ field: 'outcome', op: 'eq', value: 'REFUSED' }], schedule: { frequency: 'WEEKLY', recipients: ['operations.manager@ontc.example'], format: 'XLSX' }, createdBy: 'manager-1', updatedAt: iso(subDays(new Date(), 4)) },
    { id: 'SR-2', name: 'Overtime by craft', dataset: 'overtime', columns: ['craft', 'hours'], groupBy: 'craft', aggregation: 'SUM', measure: 'hours', chart: 'BAR', filters: [], schedule: null, createdBy: 'manager-1', updatedAt: iso(subDays(new Date(), 10)) },
    { id: 'SR-3', name: 'Qualification expiries next 90 days', dataset: 'qualifications', columns: ['employee', 'qualification', 'expiresOn'], groupBy: null, aggregation: null, measure: null, chart: 'TABLE', filters: [{ field: 'daysToExpiry', op: 'lte', value: '90' }], schedule: { frequency: 'MONTHLY', recipients: ['crew.office@ontc.example'], format: 'PDF' }, createdBy: 'supervisor-1', updatedAt: iso(subDays(new Date(), 22)) },
  ];
}

function seedAudit() {
  const types = ['EMPLOYEE_UPDATED', 'SENIORITY_CHANGED', 'QUALIFICATIONS_CHANGED', 'VACANCY_CREATED', 'CALL_STARTED', 'CALL_OUTCOME_RECORDED', 'OVERRIDE_REQUESTED', 'OVERRIDE_APPROVED', 'RULE_DRAFTED', 'RULE_APPROVED', 'LEAVE_DECIDED', 'BOARD_MEMBER_ADDED', 'BID_AWARDS_PUBLISHED', 'VACATION_RUN_PUBLISHED', 'USER_ROLE_CHANGED', 'SIGN_IN'];
  db.audit = Array.from({ length: 120 }, (_, k) => {
    const t = types[k % types.length];
    const e = pick(db.employees);
    return {
      id: nextId('aud'),
      at: iso(subDays(new Date(), k * 0.09 + rnd() * 0.05)),
      actor: pick(['admin-1', 'dispatcher-1', 'dispatcher-2', 'supervisor-1', 'scheduler-1', 'system']),
      eventType: t,
      entityType: t.split('_')[0],
      entityId: t.startsWith('RULE') ? pick(db.rules).id : t.startsWith('VACANCY') || t.startsWith('CALL') ? pick(db.vacancies).id : e.id,
      employee: ['RULE_DRAFTED', 'RULE_APPROVED', 'USER_ROLE_CHANGED', 'SIGN_IN'].includes(t) ? null : e.name,
      ruleVersion: t.includes('CALL') || t.includes('OVERRIDE') ? 'DUTY-REST v2026.3' : t.startsWith('RULE') ? `v${int(1, 4)}` : null,
      previousValue: t === 'SENIORITY_CHANGED' ? { seniorityRank: e.seniorityRank + 1 } : t === 'LEAVE_DECIDED' ? { status: 'PENDING' } : t === 'USER_ROLE_CHANGED' ? { roles: ['DISPATCHER'] } : null,
      newValue: t === 'SENIORITY_CHANGED' ? { seniorityRank: e.seniorityRank } : t === 'LEAVE_DECIDED' ? { status: 'APPROVED' } : t === 'USER_ROLE_CHANGED' ? { roles: ['DISPATCHER', 'SUPERVISOR'] } : t === 'CALL_OUTCOME_RECORDED' ? { outcome: pick(['ACCEPTED', 'REFUSED', 'NO_ANSWER']) } : null,
      reason: pick([null, 'Operational need', 'Roster correction', 'Employee request', 'Annual allocation']),
      approver: t.includes('APPROVED') || t.includes('PUBLISHED') ? 'supervisor-1' : null,
      explanation: t.startsWith('CALL') ? 'Candidate sequence generated by calling service from board order and eligibility.' : null,
    };
  }).sort((a, b) => b.at.localeCompare(a.at));
}

let seeded = false;
export function ensureSeeded() {
  if (seeded) return;
  seeded = true;
  seedOrg();
  seedEmployees();
  seedTrainsJobs();
  seedDutyRest();
  seedBoards();
  seedVacancies();
  seedCalls();
  seedRules();
  seedLeave();
  seedVacation();
  seedBidding();
  seedSchedule();
  seedFeeds();
  seedApprovals();
  seedAttendance();
  seedAdmin();
  seedIntegrations();
  seedAudit();
  for (const t of db.terminals) {
    t.yardCount = db.yards.filter((y) => y.terminalId === t.id).length;
    t.employeeCount = db.employees.filter((e) => e.homeTerminalId === t.id).length;
  }
}

export const helpers = { int, pick, rnd, iso, day, addMinutes, addDays, subDays };

// Local to this mock session. No live acknowledgement contract exists.
const receipts = new Map<string, string>();

export function acknowledgeAssignment(id: string, start: string, end: string) {
  const assignment = db.assignments.find((item) => item.id === id);
  if (!assignment || assignment.status === 'CANCELLED' || assignment.start !== start ||
      assignment.end !== end || Date.parse(end) <= Date.now()) {
    throw new Error('Assignment changed or expired. Refresh your schedule.');
  }
  const key = JSON.stringify([assignment.employeeId, id, start, end]);
  const at = receipts.get(key) ?? new Date().toISOString();
  receipts.set(key, at);
  return at;
}

export function assignmentReceipt(item: D.Assignment) {
  return receipts.get(JSON.stringify([item.employeeId, item.id, item.start, item.end]));
}
