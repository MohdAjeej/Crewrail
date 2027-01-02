import { useMemo } from 'react';
import { usePermission } from '@/lib/auth/store';
import type { Employee } from '@/types/domain';
import { useEmployees } from './api';

/** Several backend records carry only an employee ID. Looks the employee up in the list this user may read. */
export function useEmployeeLookup(needed = true) {
  const allowed = usePermission('employees:read');
  const { data } = useEmployees(needed && allowed);
  return useMemo(() => new Map<string, Employee>((data ?? []).flatMap((e) => [[e.id, e] as const, ...(e.number ? [[e.number, e] as const] : [])])), [data]);
}

/** Replaces a missing name (shown as the ID until now) with the real one. */
export const withName = <T extends { employeeId: string | null; employeeName?: string | null }>(r: T, names: Map<string, Employee>): T => {
  const e = !r.employeeName || r.employeeName === r.employeeId ? names.get(r.employeeId ?? '') : undefined;
  return e?.name ? { ...r, employeeName: e.name } : r;
};
