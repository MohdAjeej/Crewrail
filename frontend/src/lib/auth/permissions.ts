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
  'ops:read': 'View operational events',
  'ops:write': 'Record operational events',
  'leave:write': 'Record absence and leave for employees',
  'coach:read': 'View motor coach operations',
  'coach:write': 'Manage motor coach operations',
  'safety:read': 'View rail safety records',
  'safety:report': 'Report safety occurrences',
  'safety:manage': 'Manage incidents, investigations and actions',
  'regulatory:read': 'View regulatory certificates',
  'regulatory:write': 'Manage regulatory certificates',
  'training:read': 'View training records',
  'training:write': 'Manage training records',
  'groups:read': 'View other workforce groups',
  'groups:write': 'Schedule other workforce groups',
  'analytics:read': 'View advanced workforce analytics',
  'analytics:plan': 'Create planning scenarios',
  'self:read': 'Self-service: view own data',
  'self:write': 'Self-service: submit requests',
} as const;

export type Permission = keyof typeof PERMISSIONS | 'authenticated';

export const PERMISSION_GROUPS: { group: string; keys: (keyof typeof PERMISSIONS)[]; /** Shown only while this optional module is on. */ module?: string }[] = [
  { group: 'Operations', keys: ['dashboard:view', 'ops:read', 'ops:write', 'controlroom:access', 'vacancies:read', 'vacancies:write', 'calls:read', 'calls:initiate', 'calls:record', 'calls:override:request', 'calls:override:approve', 'offline:access'] },
  { group: 'Workforce', keys: ['employees:read', 'employees:write', 'employees:import', 'pii:view', 'boards:read', 'boards:write', 'seniority:read', 'seniority:write', 'qualifications:read', 'qualifications:write', 'qualifications:verify', 'qualifications:sensitive'] },
  { group: 'Planning', keys: ['masterdata:read', 'masterdata:write', 'schedule:read', 'schedule:write', 'leave:read', 'leave:write', 'leave:approve', 'vacation:admin', 'vacation:publish', 'bidding:read', 'bidding:admin', 'bidding:publish'] },
  { group: 'Compliance & time', keys: ['dutyrest:read', 'time:write', 'rules:read', 'rules:write', 'rules:simulate', 'rules:approve', 'attendance:read', 'attendance:write', 'attendance:approve', 'payroll:export', 'approvals:read', 'approvals:decide'] },
  { group: 'Insight', keys: ['reports:read', 'reports:write', 'reports:export', 'audit:read'] },
  { group: 'Administration', keys: ['admin:users', 'admin:roles', 'admin:settings', 'admin:notifications', 'privacy:admin', 'integrations:read', 'integrations:admin'] },
  { group: 'Motor coach (optional)', module: 'motor-coach', keys: ['coach:read', 'coach:write'] },
  { group: 'Rail safety (optional)', module: 'rail-safety', keys: ['safety:read', 'safety:report', 'safety:manage'] },
  { group: 'Regulatory compliance (optional)', module: 'regulatory', keys: ['regulatory:read', 'regulatory:write'] },
  { group: 'Training (optional)', module: 'training', keys: ['training:read', 'training:write'] },
  { group: 'Workforce groups (optional)', module: 'workforce-groups', keys: ['groups:read', 'groups:write'] },
  { group: 'Advanced analytics (optional)', module: 'analytics', keys: ['analytics:read', 'analytics:plan'] },
  { group: 'Self-service', keys: ['self:read', 'self:write'] },
];

const all = Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[];

/** Which UI each backend role sees. Display only: the backend authorises every request. */
export const ROLE_PERMISSIONS: Record<RoleKey, (keyof typeof PERMISSIONS)[]> = {
  ADMIN: all.filter((p) => !p.startsWith('self:')),
  DISPATCHER: [
    'dashboard:view', 'controlroom:access', 'employees:read', 'masterdata:read', 'boards:read', 'seniority:read', 'qualifications:read',
    'schedule:read', 'vacancies:read', 'vacancies:write', 'calls:read', 'calls:initiate', 'calls:record', 'calls:override:request',
    'dutyrest:read', 'time:write', 'leave:read', 'reports:read', 'offline:access', 'pii:view',
    'ops:read', 'ops:write', 'leave:write', 'coach:read', 'coach:write', 'safety:read', 'safety:report', 'training:read', 'groups:read',
  ],
  SCHEDULER: [
    'dashboard:view', 'employees:read', 'masterdata:read', 'masterdata:write', 'boards:read', 'boards:write', 'seniority:read', 'qualifications:read',
    'schedule:read', 'schedule:write', 'vacancies:read', 'vacancies:write', 'dutyrest:read', 'leave:read', 'vacation:admin',
    'bidding:read', 'bidding:admin', 'attendance:read', 'reports:read', 'offline:access',
    'ops:read', 'leave:write', 'coach:read', 'coach:write', 'training:read', 'regulatory:read', 'groups:read', 'groups:write',
  ],
  SUPERVISOR: [
    'dashboard:view', 'controlroom:access', 'employees:read', 'boards:read', 'seniority:read', 'qualifications:read', 'qualifications:verify',
    'qualifications:sensitive', 'schedule:read', 'vacancies:read', 'vacancies:write', 'calls:read', 'calls:override:approve', 'dutyrest:read',
    'rules:read', 'rules:simulate', 'rules:approve', 'leave:read', 'leave:approve', 'vacation:admin', 'vacation:publish', 'attendance:read',
    'attendance:approve', 'bidding:read', 'bidding:publish', 'approvals:read', 'approvals:decide', 'reports:read', 'audit:read', 'pii:view', 'offline:access',
    'ops:read', 'ops:write', 'leave:write', 'coach:read', 'safety:read', 'safety:report', 'safety:manage', 'regulatory:read', 'regulatory:write', 'training:read', 'training:write', 'groups:read', 'analytics:read',
  ],
  MANAGER: [
    'dashboard:view', 'employees:read', 'boards:read', 'seniority:read', 'qualifications:read', 'schedule:read', 'vacancies:read', 'calls:read',
    'dutyrest:read', 'rules:read', 'rules:approve', 'leave:read', 'attendance:read', 'payroll:export', 'bidding:read', 'bidding:publish',
    'approvals:read', 'approvals:decide', 'reports:read', 'reports:write', 'reports:export', 'audit:read', 'integrations:read',
    'ops:read', 'coach:read', 'safety:read', 'regulatory:read', 'training:read', 'groups:read', 'analytics:read', 'analytics:plan',
  ],
  EMPLOYEE: ['self:read', 'self:write'],
};

type UiPermission = keyof typeof PERMISSIONS;
/** Backend permission → the UI it opens. Keys are those of GET /v1/auth/roles; what each one guards comes from the backend's controllers. */
export const BACKEND_PERMISSIONS: Record<string, UiPermission[]> = {
  'dashboard.read': ['dashboard:view'],
  'employees.read': ['employees:read', 'seniority:read', 'qualifications:read'],
  'employees.create': ['employees:write'],
  'employees.update': ['employees:write', 'seniority:write', 'qualifications:write'],
  'org.read': ['masterdata:read', 'boards:read'],
  'org.manage': ['masterdata:write', 'boards:write'],
  'schedules.read': ['schedule:read'],
  'schedules.manage': ['schedule:write'],
  'vacancies.read': ['vacancies:read'],
  'vacancies.manage': ['vacancies:write'],
  'crew-calling.execute': ['calls:read', 'calls:initiate', 'calls:record'],
  'crew-calling.override': ['calls:override:request'],
  'crew-calling.approve-override': ['calls:read', 'calls:override:approve'],
  'duty-rest.read': ['dutyrest:read'],
  'duty-rest.record': ['time:write'],
  'rules.read': ['rules:read'],
  'rules.configure': ['rules:write', 'rules:simulate'],
  'rules.approve': ['rules:approve'],
  'leave.read': ['leave:read'],
  'leave.approve': ['leave:approve'],
  'vacation.manage': ['vacation:admin', 'vacation:publish'],
  'bidding.manage': ['bidding:read', 'bidding:admin', 'bidding:publish'],
  'integrations.manage': ['employees:import', 'payroll:export', 'integrations:read', 'integrations:admin'],
  'reports.read': ['reports:read'],
  'reports.export': ['reports:export'],
  'audit.read': ['audit:read'],
  'self-service.access': ['self:read', 'self:write'],
};
/** UI permissions the backend decides. The others have no backend counterpart and follow the role table. */
const BACKEND_GOVERNED = new Set<string>(Object.values(BACKEND_PERMISSIONS).flat());

/**
 * UI permissions for one role, given the keys the backend granted. Returns undefined when no list was
 * sent, so the caller falls back to the role table. Unknown keys grant nothing.
 */
export function resolvePermissions(granted: string[] | undefined, role: RoleKey): string[] | undefined {
  if (!granted) return undefined;
  // A backend that already speaks the UI's own keys (the mock does) has given the complete answer.
  const own = granted.filter((p) => Object.hasOwn(PERMISSIONS, p));
  if (own.length) return own;
  const mapped = granted.flatMap((p) => (Object.hasOwn(BACKEND_PERMISSIONS, p) ? BACKEND_PERMISSIONS[p] : []));
  return [...new Set([...mapped, ...ROLE_PERMISSIONS[role].filter((p) => !BACKEND_GOVERNED.has(p))])];
}

export interface RoleMeta {
  key: RoleKey;
  label: string;
  description: string;
  home: string;
}

export const ROLES: Record<RoleKey, RoleMeta> = {
  ADMIN: { key: 'ADMIN', label: 'System Administrator', description: 'Full configuration, users, integrations and audit', home: '/admin/dashboard' },
  DISPATCHER: { key: 'DISPATCHER', label: 'Crew Caller / Dispatcher', description: 'Live vacancies, eligible crew and crew calling', home: '/dispatcher/dashboard' },
  SCHEDULER: { key: 'SCHEDULER', label: 'Scheduler', description: 'Assignments, boards, templates and vacation', home: '/scheduler/dashboard' },
  SUPERVISOR: { key: 'SUPERVISOR', label: 'Supervisor', description: 'Approvals, exceptions and overrides', home: '/supervisor/dashboard' },
  MANAGER: { key: 'MANAGER', label: 'Manager', description: 'Analytics, reports and performance', home: '/manager/dashboard' },
  EMPLOYEE: { key: 'EMPLOYEE', label: 'Railway Employee', description: 'My schedule, calls, leave and bids', home: '/me' },
};

export const ROLE_ORDER: RoleKey[] = ['ADMIN', 'DISPATCHER', 'SCHEDULER', 'SUPERVISOR', 'MANAGER', 'EMPLOYEE'];
