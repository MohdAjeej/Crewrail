import { lazy, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { AppShell } from './shell/AppShell';
import { RequireAuth, RequirePermission, RoleHome } from './guards';
import type { Permission } from '@/lib/auth/permissions';
import { env, type OptionalModule } from '@/lib/env';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { AuthCallbackPage, LogoutPage, NotFoundPage, SessionExpiredPage, AccessDeniedPage } from '@/features/auth/pages/StatusPages';

// Route-level code splitting: every feature page is its own chunk.
function L<M extends Record<string, unknown>>(loader: () => Promise<M>, name: keyof M & string) {
  return lazy(() => loader().then((m) => ({ default: m[name] as ComponentType })));
}

const P = {
  AdminDashboard: L(() => import('@/features/dashboards/pages/AdminDashboard'), 'AdminDashboard'),
  DispatcherDashboard: L(() => import('@/features/dashboards/pages/RoleDashboards'), 'DispatcherDashboard'),
  SchedulerDashboard: L(() => import('@/features/dashboards/pages/RoleDashboards'), 'SchedulerDashboard'),
  SupervisorDashboard: L(() => import('@/features/approvals/pages/SupervisorDashboard'), 'SupervisorDashboard'),
  ManagerDashboard: L(() => import('@/features/reports/pages/ManagerDashboard'), 'ManagerDashboard'),
  Employees: L(() => import('@/features/employees/pages/EmployeesPage'), 'EmployeesPage'),
  EmployeeProfile: L(() => import('@/features/employees/pages/EmployeeProfilePage'), 'EmployeeProfilePage'),
  MasterData: L(() => import('@/features/master-data/pages/MasterDataPage'), 'MasterDataPage'),
  Boards: L(() => import('@/features/boards/pages/BoardsPage'), 'BoardsPage'),
  BoardDetail: L(() => import('@/features/boards/pages/BoardDetailPage'), 'BoardDetailPage'),
  Seniority: L(() => import('@/features/seniority/pages/SeniorityPage'), 'SeniorityPage'),
  Qualifications: L(() => import('@/features/qualifications/pages/QualificationsPage'), 'QualificationsPage'),
  Scheduling: L(() => import('@/features/scheduling/pages/SchedulingPage'), 'SchedulingPage'),
  ControlRoom: L(() => import('@/features/control-room/pages/ControlRoomPage'), 'ControlRoomPage'),
  Vacancies: L(() => import('@/features/vacancies/pages/VacanciesPage'), 'VacanciesPage'),
  VacancyDetail: L(() => import('@/features/vacancies/pages/VacancyDetailPage'), 'VacancyDetailPage'),
  Calling: L(() => import('@/features/calling/pages/CallingPage'), 'CallingPage'),
  CallDetail: L(() => import('@/features/calling/pages/CallDetailPage'), 'CallDetailPage'),
  DutyRest: L(() => import('@/features/duty-rest/pages/DutyRestPage'), 'DutyRestPage'),
  EmployeeDutyRest: L(() => import('@/features/duty-rest/pages/EmployeeDutyRestPage'), 'EmployeeDutyRestPage'),
  Rules: L(() => import('@/features/rules/pages/RulesPage'), 'RulesPage'),
  RuleEditor: L(() => import('@/features/rules/pages/RuleEditorPage'), 'RuleEditorPage'),
  RuleDetail: L(() => import('@/features/rules/pages/RuleDetailPage'), 'RuleDetailPage'),
  Leave: L(() => import('@/features/leave/pages/LeavePage'), 'LeavePage'),
  Vacation: L(() => import('@/features/leave/pages/VacationAdminPage'), 'VacationAdminPage'),
  Attendance: L(() => import('@/features/attendance/pages/AttendancePage'), 'AttendancePage'),
  Bidding: L(() => import('@/features/bidding/pages/BiddingPage'), 'BiddingPage'),
  BidCycle: L(() => import('@/features/bidding/pages/BidCyclePage'), 'BidCyclePage'),
  Approvals: L(() => import('@/features/approvals/pages/ApprovalsPage'), 'ApprovalsPage'),
  Reports: L(() => import('@/features/reports/pages/ReportsPage'), 'ReportsPage'),
  ReportView: L(() => import('@/features/reports/pages/ReportViewPage'), 'ReportViewPage'),
  ReportBuilder: L(() => import('@/features/reports/pages/ReportBuilderPage'), 'ReportBuilderPage'),
  Users: L(() => import('@/features/admin/pages/UsersRolesPage'), 'UsersRolesPage'),
  NotificationsAdmin: L(() => import('@/features/admin/pages/NotificationsAdminPage'), 'NotificationsAdminPage'),
  Organization: L(() => import('@/features/admin/pages/OrganizationPage'), 'OrganizationPage'),
  Audit: L(() => import('@/features/admin/pages/AuditLogPage'), 'AuditLogPage'),
  Privacy: L(() => import('@/features/admin/pages/PrivacyPage'), 'PrivacyPage'),
  Integrations: L(() => import('@/features/integrations/pages/IntegrationsPage'), 'IntegrationsPage'),
  IntegrationDetail: L(() => import('@/features/integrations/pages/IntegrationDetailPage'), 'IntegrationDetailPage'),
  Offline: L(() => import('@/features/offline/pages/OfflinePage'), 'OfflinePage'),
  MyHome: L(() => import('@/features/self-service/pages/MyHome'), 'MyHome'),
  MySchedule: L(() => import('@/features/self-service/pages/MySchedule'), 'MySchedule'),
  MyCalls: L(() => import('@/features/self-service/pages/MyCalls'), 'MyCalls'),
  MyBoard: L(() => import('@/features/self-service/pages/MyBoard'), 'MyBoard'),
  MyDutyRest: L(() => import('@/features/self-service/pages/MyDutyRest'), 'MyDutyRest'),
  MyLeave: L(() => import('@/features/self-service/pages/MyLeave'), 'MyLeave'),
  MyVacation: L(() => import('@/features/self-service/pages/MyVacation'), 'MyVacation'),
  MyBids: L(() => import('@/features/self-service/pages/MyBids'), 'MyBids'),
  MyNotices: L(() => import('@/features/self-service/pages/MyNotices'), 'MyNotices'),
  MyProfile: L(() => import('@/features/self-service/pages/MyProfile'), 'MyProfile'),
  Operations: L(() => import('@/features/operations/OperationsPage'), 'OperationsPage'),
  DutyExceptions: L(() => import('@/features/duty-rest/pages/DutyExceptionsPage'), 'DutyExceptionsPage'),
  StaffingForecast: L(() => import('@/features/reports/pages/StaffingForecastPage'), 'StaffingForecastPage'),
  DataExports: L(() => import('@/features/service/DataExportsPage'), 'DataExportsPage'),
  ServiceInfo: L(() => import('@/features/service/ServiceInfoPage'), 'ServiceInfoPage'),
  MyRestRequests: L(() => import('@/features/self-service/pages/MyLeave'), 'MyRestRequests'),
  MyAvailability: L(() => import('@/features/self-service/pages/MyRecords'), 'MyAvailability'),
  MyQualifications: L(() => import('@/features/self-service/pages/MyRecords'), 'MyQualifications'),
  MyPrivacy: L(() => import('@/features/self-service/pages/MyRecords'), 'MyPrivacy'),
  MotorCoach: L(() => import('@/features/optional/pages'), 'MotorCoachPage'),
  Safety: L(() => import('@/features/optional/pages'), 'SafetyPage'),
  Regulatory: L(() => import('@/features/optional/pages'), 'RegulatoryPage'),
  Training: L(() => import('@/features/optional/pages'), 'TrainingPage'),
  WorkforceGroups: L(() => import('@/features/optional/pages'), 'WorkforceGroupsPage'),
  Analytics: L(() => import('@/features/optional/AnalyticsPage'), 'AnalyticsPage'),
};

type Def = [path: string, Page: ComponentType, permission?: Permission | Permission[]];

const protectedRoutes: Def[] = [
  ['admin/dashboard', P.AdminDashboard, 'admin:settings'],
  ['dispatcher/dashboard', P.DispatcherDashboard, 'controlroom:access'],
  ['scheduler/dashboard', P.SchedulerDashboard, 'schedule:write'],
  ['supervisor/dashboard', P.SupervisorDashboard, 'approvals:decide'],
  ['manager/dashboard', P.ManagerDashboard, 'reports:read'],
  ['employees', P.Employees, 'employees:read'],
  ['employees/:id', P.EmployeeProfile, 'employees:read'],
  ['master', P.MasterData, 'masterdata:read'],
  ['master/:entity', P.MasterData, 'masterdata:read'],
  ['boards', P.Boards, 'boards:read'],
  ['boards/:id', P.BoardDetail, 'boards:read'],
  ['seniority', P.Seniority, 'seniority:read'],
  ['qualifications', P.Qualifications, 'qualifications:read'],
  ['scheduling', P.Scheduling, 'schedule:read'],
  ['control-room', P.ControlRoom, 'controlroom:access'],
  ['operations', P.Operations, 'ops:read'],
  ['operations/:tab', P.Operations, 'ops:read'],
  ['vacancies', P.Vacancies, 'vacancies:read'],
  ['vacancies/:id', P.VacancyDetail, 'vacancies:read'],
  ['calling', P.Calling, 'calls:read'],
  ['calling/:id', P.CallDetail, 'calls:read'],
  ['duty-rest', P.DutyRest, 'dutyrest:read'],
  ['duty-rest/exceptions', P.DutyExceptions, 'dutyrest:read'],
  ['duty-rest/:employeeId', P.EmployeeDutyRest, 'dutyrest:read'],
  ['rules', P.Rules, 'rules:read'],
  ['rules/new', P.RuleEditor, 'rules:write'],
  ['rules/:id', P.RuleDetail, 'rules:read'],
  ['rules/:id/edit', P.RuleEditor, 'rules:write'],
  ['leave', P.Leave, 'leave:read'],
  ['vacation', P.Vacation, 'vacation:admin'],
  ['attendance', P.Attendance, 'attendance:read'],
  ['bidding', P.Bidding, 'bidding:read'],
  ['bidding/:id', P.BidCycle, 'bidding:read'],
  ['approvals', P.Approvals, 'approvals:read'],
  ['reports', P.Reports, 'reports:read'],
  ['reports/builder', P.ReportBuilder, 'reports:write'],
  ['reports/forecast', P.StaffingForecast, 'reports:read'],
  ['reports/:key', P.ReportView, 'reports:read'],
  ['admin/users', P.Users, ['admin:users', 'admin:roles']],
  ['admin/notifications', P.NotificationsAdmin, 'admin:notifications'],
  ['admin/organization', P.Organization, 'admin:settings'],
  ['admin/audit', P.Audit, 'audit:read'],
  ['admin/privacy', P.Privacy, 'privacy:admin'],
  ['integrations', P.Integrations, 'integrations:read'],
  ['integrations/:key', P.IntegrationDetail, 'integrations:read'],
  ['offline', P.Offline, 'offline:access'],
  ['data-exports', P.DataExports, 'reports:export'],
  ['service', P.ServiceInfo, 'authenticated'],
  ['me', P.MyHome, 'self:read'],
  ['me/schedule', P.MySchedule, 'self:read'],
  ['me/calls', P.MyCalls, 'self:read'],
  ['me/board', P.MyBoard, 'self:read'],
  ['me/duty-rest', P.MyDutyRest, 'self:read'],
  ['me/leave', P.MyLeave, 'self:read'],
  ['me/vacation', P.MyVacation, 'self:read'],
  ['me/bids', P.MyBids, 'self:read'],
  ['me/notices', P.MyNotices, 'self:read'],
  ['me/profile', P.MyProfile, 'self:read'],
  ['me/rest', P.MyRestRequests, 'self:read'],
  ['me/availability', P.MyAvailability, 'self:read'],
  ['me/qualifications', P.MyQualifications, 'self:read'],
  ['me/privacy', P.MyPrivacy, 'self:read'],
];

/** Routes of the optional modules. A module that is switched off has no route at all. */
const moduleRoutes: Record<OptionalModule, Def[]> = {
  'motor-coach': [
    ['motor-coach', P.MotorCoach, 'coach:read'],
    ['motor-coach/:tab', P.MotorCoach, 'coach:read'],
  ],
  'rail-safety': [
    ['safety', P.Safety, 'safety:read'],
    ['safety/:tab', P.Safety, 'safety:read'],
  ],
  'regulatory': [
    ['regulatory', P.Regulatory, 'regulatory:read'],
    ['regulatory/:tab', P.Regulatory, 'regulatory:read'],
  ],
  'training': [
    ['training', P.Training, 'training:read'],
    ['training/:tab', P.Training, 'training:read'],
  ],
  'workforce-groups': [
    ['workforce-groups', P.WorkforceGroups, 'groups:read'],
    ['workforce-groups/:tab', P.WorkforceGroups, 'groups:read'],
  ],
  'analytics': [
    ['analytics', P.Analytics, 'analytics:read'],
    ['analytics/:tab', P.Analytics, 'analytics:read'],
  ],
};


const guard = (Page: ComponentType, permission?: Permission | Permission[]): ReactNode => (
  <RequirePermission permission={permission}>
    <Page />
  </RequirePermission>
);

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  { path: '/session-expired', element: <SessionExpiredPage /> },
  { path: '/access-denied', element: <AccessDeniedPage /> },
  { path: '/logout', element: <LogoutPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <RoleHome /> },
      { path: 'dashboard', element: <RoleHome /> },
      { path: 'admin', element: <Navigate to="/admin/dashboard" replace /> },
      ...[...protectedRoutes, ...env.optionalModules.flatMap((m) => moduleRoutes[m])].map(([path, Page, perm]) => ({ path, element: guard(Page, perm) })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
export { protectedRoutes };
