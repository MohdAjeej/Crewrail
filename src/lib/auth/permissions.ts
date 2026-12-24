import type { RoleKey } from '@/types/domain';

/**
 * Permission catalogue used for UI gating only. The backend remains authoritative:
 * every protected request is re-authorised server-side, and a 403 is surfaced to the user.
 */
export const PERMISSIONS = {
  'dashboard:view': 'View operational dashboards',
  'employees:read': 'View employees',
  'employees:write': 'Create / edit employees',
  'employees:import': 'Import employees',
  'pii:view': 'View unmasked personal contact data',
  'masterdata:read': 'View master data',
  'masterdata:write': 'Manage master data',
  'boards:read': 'View crew boards',
  'boards:write': 'Manage crew boards',
  'seniority:read': 'View seniority rosters',
  'seniority:write': 'Edit seniority',
  'qualifications:read': 'View qualifications',
  'qualifications:write': 'Manage qualifications',
  'qualifications:verify': 'Verify qualification evidence',
  'qualifications:sensitive': 'View medical / sensitive qualifications',
  'schedule:read': 'View schedules',
  'schedule:write': 'Create / modify assignments',
  'controlroom:access': 'Use dispatcher control room',
  'vacancies:read': 'View vacancies',
  'vacancies:write': 'Create / cancel vacancies',
  'calls:read': 'View crew calls',
  'calls:initiate': 'Initiate crew calls',
  'calls:record': 'Record call outcomes',
  'calls:override:request': 'Request call overrides',
  'calls:override:approve': 'Approve call overrides',
  'dutyrest:read': 'View duty & rest compliance',
  'time:write': 'Record duty time',
  'rules:read': 'View business rules',
  'rules:write': 'Draft business rules',
  'rules:simulate': 'Simulate business rules',
  'rules:approve': 'Approve / schedule rules',
  'leave:read': 'View leave',
  'leave:approve': 'Approve leave',
  'vacation:admin': 'Administer vacation allocation',
  'vacation:publish': 'Publish / reverse vacation runs',
  'attendance:read': 'View attendance, mileage & overtime',
  'attendance:write': 'Enter / correct time',
  'attendance:approve': 'Approve time records',
  'payroll:export': 'Payroll export',
  'bidding:read': 'View job bidding',
  'bidding:admin': 'Administer bid cycles',
  'bidding:publish': 'Approve & publish awards',
  'approvals:read': 'View approval queue',
  'approvals:decide': 'Decide approvals',
  'reports:read': 'View reports',
  'reports:write': 'Build / save reports',
  'reports:export': 'Export reports',
  'audit:read': 'View audit logs',
  'admin:users': 'Manage users',
  'admin:roles': 'Manage roles & permissions',
  'admin:settings': 'Organisation settings',
  'admin:notifications': 'Notification management',
  'privacy:admin': 'Privacy administration',
  'integrations:read': 'View integrations',
  'integrations:admin': 'Configure integrations',
  'offline:access': 'Offline continuity tools',
  'self:read': 'Self-service: view own data',
  'self:write': 'Self-service: submit requests',
} as const;

export type Permission = keyof typeof PERMISSIONS | 'authenticated';

export const PERMISSION_GROUPS: { group: string; keys: (keyof typeof PERMISSIONS)[] }[] = [
  { group: 'Operations', keys: ['dashboard:view', 'controlroom:access', 'vacancies:read', 'vacancies:write', 'calls:read', 'calls:initiate', 'calls:record', 'calls:override:request', 'calls:override:approve', 'offline:access'] },
  { group: 'Workforce', keys: ['employees:read', 'employees:write', 'employees:import', 'pii:view', 'boards:read', 'boards:write', 'seniority:read', 'seniority:write', 'qualifications:read', 'qualifications:write', 'qualifications:verify', 'qualifications:sensitive'] },
  { group: 'Planning', keys: ['masterdata:read', 'masterdata:write', 'schedule:read', 'schedule:write', 'leave:read', 'leave:approve', 'vacation:admin', 'vacation:publish', 'bidding:read', 'bidding:admin', 'bidding:publish'] },
  { group: 'Compliance & time', keys: ['dutyrest:read', 'time:write', 'rules:read', 'rules:write', 'rules:simulate', 'rules:approve', 'attendance:read', 'attendance:write', 'attendance:approve', 'payroll:export', 'approvals:read', 'approvals:decide'] },
  { group: 'Insight', keys: ['reports:read', 'reports:write', 'reports:export', 'audit:read'] },
  { group: 'Administration', keys: ['admin:users', 'admin:roles', 'admin:settings', 'admin:notifications', 'privacy:admin', 'integrations:read', 'integrations:admin'] },
  { group: 'Self-service', keys: ['self:read', 'self:write'] },
];

const all = Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[];

/** Fallback role→permission table, used only until GET /v1/me/session supplies effective permissions. */
export const ROLE_PERMISSIONS: Record<RoleKey, (keyof typeof PERMISSIONS)[]> = {
  ADMIN: all.filter((p) => !p.startsWith('self:')),
  DISPATCHER: [
    'dashboard:view', 'controlroom:access', 'employees:read', 'masterdata:read', 'boards:read', 'seniority:read', 'qualifications:read',
    'schedule:read', 'vacancies:read', 'vacancies:write', 'calls:read', 'calls:initiate', 'calls:record', 'calls:override:request',
    'dutyrest:read', 'time:write', 'leave:read', 'reports:read', 'offline:access', 'pii:view',
  ],
  SCHEDULER: [
    'dashboard:view', 'employees:read', 'masterdata:read', 'masterdata:write', 'boards:read', 'boards:write', 'seniority:read', 'qualifications:read',
    'schedule:read', 'schedule:write', 'vacancies:read', 'vacancies:write', 'dutyrest:read', 'leave:read', 'vacation:admin',
    'bidding:read', 'bidding:admin', 'attendance:read', 'reports:read', 'offline:access',
  ],
  SUPERVISOR: [
    'dashboard:view', 'controlroom:access', 'employees:read', 'boards:read', 'seniority:read', 'qualifications:read', 'qualifications:verify',
    'qualifications:sensitive', 'schedule:read', 'vacancies:read', 'vacancies:write', 'calls:read', 'calls:override:approve', 'dutyrest:read',
    'rules:read', 'rules:simulate', 'rules:approve', 'leave:read', 'leave:approve', 'vacation:admin', 'vacation:publish', 'attendance:read',
    'attendance:approve', 'bidding:read', 'bidding:publish', 'approvals:read', 'approvals:decide', 'reports:read', 'audit:read', 'pii:view', 'offline:access',
  ],
  MANAGER: [
    'dashboard:view', 'employees:read', 'boards:read', 'seniority:read', 'qualifications:read', 'schedule:read', 'vacancies:read', 'calls:read',
    'dutyrest:read', 'rules:read', 'rules:approve', 'leave:read', 'attendance:read', 'payroll:export', 'bidding:read', 'bidding:publish',
    'approvals:read', 'approvals:decide', 'reports:read', 'reports:write', 'reports:export', 'audit:read', 'integrations:read',
  ],
  EMPLOYEE: ['self:read', 'self:write'],
};

export interface RoleMeta {
  key: RoleKey;
  label: string;
  description: string;
  home: string;
  actorId: string;
  sampleName: string;
}

export const ROLES: Record<RoleKey, RoleMeta> = {
  ADMIN: { key: 'ADMIN', label: 'System Administrator', description: 'Full configuration, users, integrations and audit', home: '/admin/dashboard', actorId: 'admin-1', sampleName: 'Alex Morgan' },
  DISPATCHER: { key: 'DISPATCHER', label: 'Crew Caller / Dispatcher', description: 'Live vacancies, eligible crew and crew calling', home: '/dispatcher/dashboard', actorId: 'dispatcher-1', sampleName: 'Jordan Lefebvre' },
  SCHEDULER: { key: 'SCHEDULER', label: 'Scheduler', description: 'Assignments, boards, templates and vacation', home: '/scheduler/dashboard', actorId: 'scheduler-1', sampleName: 'Priya Natarajan' },
  SUPERVISOR: { key: 'SUPERVISOR', label: 'Supervisor', description: 'Approvals, exceptions and overrides', home: '/supervisor/dashboard', actorId: 'supervisor-1', sampleName: 'Marc Tremblay' },
  MANAGER: { key: 'MANAGER', label: 'Manager', description: 'Analytics, reports and performance', home: '/manager/dashboard', actorId: 'manager-1', sampleName: 'Sarah Whitfield' },
  EMPLOYEE: { key: 'EMPLOYEE', label: 'Railway Employee', description: 'My schedule, calls, leave and bids', home: '/me', actorId: 'emp-0001', sampleName: 'Daniel Bouchard' },
};

export const ROLE_ORDER: RoleKey[] = ['ADMIN', 'DISPATCHER', 'SCHEDULER', 'SUPERVISOR', 'MANAGER', 'EMPLOYEE'];

/** Map Entra ID app-role claim values (e.g. "CrewRail.Dispatcher") to CrewRail roles. */
export function mapEntraRoles(claims: unknown): RoleKey[] {
  const list = Array.isArray(claims) ? claims.map(String) : [];
  const out = new Set<RoleKey>();
  for (const c of list) {
    const v = c.toUpperCase();
    if (v.includes('ADMIN')) out.add('ADMIN');
    else if (v.includes('DISPATCH') || v.includes('CALLER')) out.add('DISPATCHER');
    else if (v.includes('SCHEDUL')) out.add('SCHEDULER');
    else if (v.includes('SUPERVIS')) out.add('SUPERVISOR');
    else if (v.includes('MANAG')) out.add('MANAGER');
    else if (v.includes('EMPLOYEE') || v.includes('CREW')) out.add('EMPLOYEE');
  }
  return ROLE_ORDER.filter((r) => out.has(r));
}
