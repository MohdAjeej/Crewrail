import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, RadioTower, ClipboardList, PhoneCall, HeartPulse, CheckSquare, Users, ListOrdered, Medal, BadgeCheck, CalendarRange,
  CalendarOff, Palmtree, Gavel, Clock, Database, Workflow, BarChart3, ScrollText, ShieldCheck, Bell, Building2, Lock, PlugZap, WifiOff,
  Home, CalendarDays, Megaphone, UserCircle, Briefcase, Activity, Archive, BrainCircuit, Bus, CalendarCheck, GraduationCap, MoonStar, ServerCog, ShieldAlert, TrendingUp, UserLock, UsersRound, FileBadge,
} from 'lucide-react';
import type { Permission } from '@/lib/auth/permissions';
import type { RoleKey } from '@/types/domain';
import { ROLES } from '@/lib/auth/permissions';
import { moduleEnabled } from '@/lib/env';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission | Permission[];
  end?: boolean;
  badgeKey?: 'vacancies' | 'approvals' | 'calls';
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Optional modules. An entry shows only while its module is switched on (VITE_OPTIONAL_MODULES). */
const OPTIONAL_NAV: (NavItem & { module: string })[] = [
  { module: 'motor-coach', label: 'Motor coach', to: '/motor-coach', icon: Bus, permission: 'coach:read' },
  { module: 'rail-safety', label: 'Rail safety', to: '/safety', icon: ShieldAlert, permission: 'safety:read' },
  { module: 'regulatory', label: 'Regulatory', to: '/regulatory', icon: FileBadge, permission: 'regulatory:read' },
  { module: 'training', label: 'Training', to: '/training', icon: GraduationCap, permission: 'training:read' },
  { module: 'workforce-groups', label: 'Workforce groups', to: '/workforce-groups', icon: UsersRound, permission: 'groups:read' },
  { module: 'analytics', label: 'Workforce analytics', to: '/analytics', icon: BrainCircuit, permission: 'analytics:read' },
];

export function staffNav(role: RoleKey): NavGroup[] {
  return [
    {
      label: 'Operations',
      items: [
        { label: 'Dashboard', to: ROLES[role].home, icon: LayoutDashboard, end: true },
        { label: 'Control room', to: '/control-room', icon: RadioTower, permission: 'controlroom:access' },
        { label: 'Operational updates', to: '/operations', icon: Activity, permission: 'ops:read' },
        { label: 'Vacancies', to: '/vacancies', icon: ClipboardList, permission: 'vacancies:read', badgeKey: 'vacancies' },
        { label: 'Crew calling', to: '/calling', icon: PhoneCall, permission: 'calls:read', badgeKey: 'calls' },
        { label: 'Duty & rest', to: '/duty-rest', icon: HeartPulse, permission: 'dutyrest:read' },
        { label: 'Approvals', to: '/approvals', icon: CheckSquare, permission: 'approvals:read', badgeKey: 'approvals' },
      ],
    },
    {
      label: 'Workforce',
      items: [
        { label: 'Employees', to: '/employees', icon: Users, permission: 'employees:read' },
        { label: 'Crew boards', to: '/boards', icon: ListOrdered, permission: 'boards:read' },
        { label: 'Seniority', to: '/seniority', icon: Medal, permission: 'seniority:read' },
        { label: 'Qualifications', to: '/qualifications', icon: BadgeCheck, permission: 'qualifications:read' },
      ],
    },
    {
      label: 'Planning',
      items: [
        { label: 'Scheduling', to: '/scheduling', icon: CalendarRange, permission: 'schedule:read' },
        { label: 'Leave & availability', to: '/leave', icon: CalendarOff, permission: 'leave:read' },
        { label: 'Vacation', to: '/vacation', icon: Palmtree, permission: 'vacation:admin' },
        { label: 'Job bidding', to: '/bidding', icon: Gavel, permission: 'bidding:read' },
        { label: 'Time & attendance', to: '/attendance', icon: Clock, permission: 'attendance:read' },
      ],
    },
    {
      label: 'Configuration',
      items: [
        { label: 'Master data', to: '/master', icon: Database, permission: 'masterdata:read' },
        { label: 'Business rules', to: '/rules', icon: Workflow, permission: 'rules:read' },
      ],
    },
    { label: 'Modules', items: OPTIONAL_NAV.filter((i) => moduleEnabled(i.module)) },
    {
      label: 'Insight',
      items: [
        { label: 'Reports', to: '/reports', icon: BarChart3, permission: 'reports:read', end: true },
        { label: 'Staffing forecast', to: '/reports/forecast', icon: TrendingUp, permission: 'reports:read' },
        { label: 'Data exports', to: '/data-exports', icon: Archive, permission: 'reports:export' },
        { label: 'Audit log', to: '/admin/audit', icon: ScrollText, permission: 'audit:read' },
      ],
    },
    {
      label: 'Administration',
      items: [
        { label: 'Users & roles', to: '/admin/users', icon: ShieldCheck, permission: ['admin:users', 'admin:roles'] },
        { label: 'Notifications', to: '/admin/notifications', icon: Bell, permission: 'admin:notifications' },
        { label: 'Organization', to: '/admin/organization', icon: Building2, permission: 'admin:settings' },
        { label: 'Privacy', to: '/admin/privacy', icon: Lock, permission: 'privacy:admin' },
        { label: 'Integrations', to: '/integrations', icon: PlugZap, permission: 'integrations:read' },
      ],
    },
    {
      label: 'Continuity',
      items: [
        { label: 'Offline & outage', to: '/offline', icon: WifiOff, permission: 'offline:access' },
        { label: 'Service information', to: '/service', icon: ServerCog },
      ],
    },
  ];
}

export const employeeNav: NavGroup[] = [
  {
    label: 'My work',
    items: [
      { label: 'Home', to: '/me', icon: Home, end: true },
      { label: 'My schedule', to: '/me/schedule', icon: CalendarDays },
      { label: 'Call-outs', to: '/me/calls', icon: PhoneCall },
      { label: 'Board position', to: '/me/board', icon: ListOrdered },
      { label: 'Duty & rest', to: '/me/duty-rest', icon: HeartPulse },
    ],
  },
  {
    label: 'Requests',
    items: [
      { label: 'Leave & book-off', to: '/me/leave', icon: CalendarOff },
      { label: 'Rest requests', to: '/me/rest', icon: MoonStar },
      { label: 'My availability', to: '/me/availability', icon: CalendarCheck },
      { label: 'Vacation preferences', to: '/me/vacation', icon: Palmtree },
      { label: 'Job bidding', to: '/me/bids', icon: Briefcase },
    ],
  },
  {
    label: 'Me',
    items: [
      { label: 'Notices', to: '/me/notices', icon: Megaphone },
      { label: 'Qualifications', to: '/me/qualifications', icon: BadgeCheck },
      { label: 'Profile & contact', to: '/me/profile', icon: UserCircle },
      { label: 'My information', to: '/me/privacy', icon: UserLock },
      { label: 'Service information', to: '/service', icon: ServerCog },
    ],
  },
];

export const employeeBottomNav: NavItem[] = [
  { label: 'Home', to: '/me', icon: Home, end: true },
  { label: 'Schedule', to: '/me/schedule', icon: CalendarDays },
  { label: 'Calls', to: '/me/calls', icon: PhoneCall },
  { label: 'Leave', to: '/me/leave', icon: CalendarOff },
  { label: 'Profile', to: '/me/profile', icon: UserCircle },
];
