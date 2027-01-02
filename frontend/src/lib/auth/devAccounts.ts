import type { RoleKey } from '@/types/domain';

/** Synthetic accounts from the backend's Postman collection. Only imported by the development sign-in form and tests. */
export const DEV_ACCOUNTS: Record<RoleKey, { username: string; name: string }> = {
  ADMIN: { username: 'admin@ontc.ca', name: 'ONTC System Admin' },
  DISPATCHER: { username: 'dispatcher@ontc.ca', name: 'ONTC Dispatcher' },
  SCHEDULER: { username: 'scheduler@ontc.ca', name: 'ONTC Scheduler' },
  SUPERVISOR: { username: 'supervisor@ontc.ca', name: 'ONTC Supervisor' },
  MANAGER: { username: 'manager@ontc.ca', name: 'ONTC Manager' },
  EMPLOYEE: { username: 'employee@ontc.ca', name: 'ONTC Employee' },
};
