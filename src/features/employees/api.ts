import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { endpointAvailable, request } from '@/lib/api/client';
import { numberOrNull, sendOnce, useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import { employeePayload, qualificationsPayload, seniorityPayload } from '@/lib/api/payloads';
import type { Assignment, AttendanceRecord, Employee, EmployeeHistoryEntry, EmployeeInput, LeaveRequest } from '@/types/domain';

/** Adapter: backend returns { id, number, name, craft, seniorityDate, seniorityRank, qualifications }; extra fields are optional. */
export function normalizeEmployee(input: object): Employee {
  const raw = input as Partial<Employee> & Record<string, unknown>;
  return {
    id: String(raw.id ?? ''),
    number: String(raw.number ?? raw.employeeNumber ?? ''),
    name: String(raw.name ?? ''),
    craft: String(raw.craft ?? ''),
    seniorityDate: String(raw.seniorityDate ?? ''),
    seniorityRank: numberOrNull(raw.seniorityRank),
    qualifications: Array.isArray(raw.qualifications) ? (raw.qualifications as string[]) : [],
    email: raw.email,
    phone: raw.phone,
    designation: raw.designation,
    homeTerminalId: raw.homeTerminalId,
    homeTerminalName: raw.homeTerminalName,
    joiningDate: raw.joiningDate,
    status: raw.status ?? 'UNKNOWN',
    availability: raw.availability ?? 'UNKNOWN',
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
 * remaining profile fields → PUT /api/employees/:id (proposed, so skipped while the backend lacks it).
 */
export const PROFILE_UPDATE_AVAILABLE = endpointAvailable('employees.update');
export function useSaveEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { original?: Employee; values: EmployeeInput; reason?: string; effectiveFrom?: string }) => sendOnce('employees.save', vars, async () => {
      const { original, values, reason, effectiveFrom } = vars;
      if (!original) return normalizeEmployee(await request<Employee>('employees.create', { body: employeePayload({ ...values, seniorityRank: values.seniorityRank as number }) }));
      const id = original.id;
      if (values.seniorityRank != null && (values.seniorityDate !== original.seniorityDate || values.seniorityRank !== original.seniorityRank))
        await request('employees.updateSeniority', { params: { id }, body: seniorityPayload({ seniorityDate: values.seniorityDate, seniorityRank: values.seniorityRank }) });
      if ([...values.qualifications].sort().join() !== [...original.qualifications].sort().join())
        await request('employees.updateQualifications', { params: { id }, body: qualificationsPayload(values.qualifications) });
      const { seniorityDate: _sd, seniorityRank: _sr, qualifications: _q, ...rest } = values;
      const changed = Object.entries(rest).some(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify((original as unknown as Record<string, unknown>)[k] ?? null));
      if (changed && PROFILE_UPDATE_AVAILABLE) await request('employees.update', { params: { id }, body: { ...rest, reason, effectiveFrom } });
      return normalizeEmployee(await request<Employee>('employees.get', { params: { id } }));
    }),
    // Also refresh after a failure: seniority may have been saved before qualifications failed.
    onSettled: () => ['employees', 'boards', 'vacancies', 'seniority', 'dashboard'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] })),
    onSuccess: (e, v) => {
      toast.success(v.original ? `${e.name} updated` : `${e.name} created`);
    },
  });
}

export interface ImportResult {
  /** null when the backend did not report the count. */
  processed: number | null;
  rejected: number | null;
  errors: string[];
}
/** The collection has no response example, so only fields that are really present are reported. */
export function normalizeImportResult(raw: unknown): ImportResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(r.errors) ? r.errors : Array.isArray(r.rejected) ? r.rejected : [];
  const errors = list.map((e) => {
    if (e === null || typeof e !== 'object') return String(e);
    const o = e as Record<string, unknown>;
    const where = o.externalId ?? (o.row !== undefined ? `Row ${String(o.row)}` : undefined);
    const why = o.message ?? o.error ?? o.reason ?? JSON.stringify(o);
    return [where, why].filter((x) => x !== undefined).map(String).join(': ');
  });
  return { processed: numberOrNull(r.processed), rejected: Array.isArray(r.rejected) ? r.rejected.length : numberOrNull(r.rejected), errors };
}
export const useBulkImport = () => useApiMutation<unknown>('integration.bulkEmployees', { invalidate: [['employees'], ['dashboard']] });
