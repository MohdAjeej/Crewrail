import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { request } from '@/lib/api/client';
import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { Assignment, AttendanceRecord, Employee, EmployeeHistoryEntry, EmployeeInput, LeaveRequest } from '@/types/domain';

/** Adapter: backend returns { id, number, name, craft, seniorityDate, seniorityRank, qualifications }; extra fields are optional. */
export function normalizeEmployee(input: object): Employee {
  const raw = input as Partial<Employee> & Record<string, unknown>;
  return {
    id: String(raw.id ?? raw.number ?? ''),
    number: String(raw.number ?? raw.employeeNumber ?? ''),
    name: String(raw.name ?? ''),
    craft: String(raw.craft ?? ''),
    seniorityDate: String(raw.seniorityDate ?? ''),
    seniorityRank: Number(raw.seniorityRank ?? 0),
    qualifications: Array.isArray(raw.qualifications) ? (raw.qualifications as string[]) : [],
    email: raw.email,
    phone: raw.phone,
    designation: raw.designation,
    homeTerminalId: raw.homeTerminalId,
    homeTerminalName: raw.homeTerminalName,
    joiningDate: raw.joiningDate,
    status: raw.status ?? 'ACTIVE',
    availability: raw.availability ?? 'AVAILABLE',
    contactPreferences: raw.contactPreferences,
    restrictions: Array.isArray(raw.restrictions) ? raw.restrictions : [],
  };
}

export const useEmployees = () => useApiList<Employee>(['employees'], 'employees.list', { map: normalizeEmployee, staleTime: 60_000 });
export const useEmployee = (id?: string) => useApiItem<Employee>(['employees', id], 'employees.get', { params: { id: id ?? '' }, map: normalizeEmployee, enabled: !!id });
export const useEmployeeHistory = (id: string) => useApiList<EmployeeHistoryEntry>(['employees', id, 'history'], 'employees.history', { params: { id } });
export const useEmployeeAssignments = (id: string) => useApiList<Assignment>(['employees', id, 'assignments'], 'employees.assignments', { params: { id } });
export const useEmployeeAttendance = (id: string) => useApiList<AttendanceRecord>(['employees', id, 'attendance'], 'employees.attendance', { params: { id } });
export const useEmployeeLeave = (id: string) => useApiList<LeaveRequest>(['employees', id, 'leave'], 'employees.leave', { params: { id } });
export const useEmployeeBoards = (id: string) => useApiList<{ boardId: string; boardName: string; position: number; type: string; total?: number }>(['employees', id, 'boards'], 'employees.boards', { params: { id } });

/**
 * Save employee. Uses the available backend endpoints where they exist:
 * create → POST /api/employees; seniority → PUT …/seniority; qualifications → PUT …/qualifications;
 * remaining profile fields → PUT /api/employees/:id (proposed).
 */
export function useSaveEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ original, values, reason, effectiveFrom }: { original?: Employee; values: EmployeeInput; reason?: string; effectiveFrom?: string }) => {
      if (!original) return normalizeEmployee(await request<Employee>('employees.create', { body: values }));
      const id = original.id;
      if (values.seniorityDate !== original.seniorityDate || values.seniorityRank !== original.seniorityRank)
        await request('employees.updateSeniority', { params: { id }, body: { seniorityDate: values.seniorityDate, seniorityRank: values.seniorityRank } });
      if ([...values.qualifications].sort().join() !== [...original.qualifications].sort().join())
        await request('employees.updateQualifications', { params: { id }, body: { qualifications: values.qualifications } });
      const { seniorityDate: _sd, seniorityRank: _sr, qualifications: _q, ...rest } = values;
      const changed = Object.entries(rest).some(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify((original as unknown as Record<string, unknown>)[k] ?? null));
      if (changed) await request('employees.update', { params: { id }, body: { ...rest, reason, effectiveFrom } });
      return normalizeEmployee(await request<Employee>('employees.get', { params: { id } }));
    },
    onSuccess: (e, v) => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      toast.success(v.original ? `${e.name} updated` : `${e.name} created`);
    },
  });
}

export const useBulkImport = () =>
  useApiMutation<{ processed?: number; rejected?: number; errors?: { row: number; message: string }[] }>('integration.bulkEmployees', { invalidate: [['employees']] });
