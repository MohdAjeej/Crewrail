import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { request } from '@/lib/api/client';
import { numberOrNull, sendOnce, useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import { contactPreferencesText, employeePayload, employeeProfilePayload, qualificationsPayload, restrictionsText, seniorityPayload } from '@/lib/api/payloads';
import type { Assignment, AttendanceRecord, Employee, ContactChannel, ContactPreferences, EmployeeHistoryEntry, LeaveRequest } from '@/types/domain';

const textList = (v: unknown, separator: RegExp) => (typeof v === 'string' ? v.split(separator) : Array.isArray(v) ? v.map(String) : []).map((x) => x.trim()).filter(Boolean);

/** "SMS,EMAIL" in the contract. The first channel is taken as the primary one (see contactPreferencesText). */
export function parseContactPreferences(v: unknown): ContactPreferences | undefined {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Partial<ContactPreferences>;
    return Array.isArray(o.channels) && o.channels.length ? { primary: o.primary ?? o.channels[0], channels: o.channels, quietHours: o.quietHours ?? null } : undefined;
  }
  const channels = textList(v, /,/).filter((c) => c.toUpperCase() !== 'NONE') as ContactChannel[];
  return channels.length ? { primary: channels[0], channels, quietHours: null } : undefined;
}

/** "NONE" is the contract's word for no restrictions. An absent value is unknown, not "none". */
export const parseRestrictions = (v: unknown) => textList(v, /;|\n/).filter((r) => r.toUpperCase() !== 'NONE');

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
    status: raw.status ?? (typeof raw.active === 'boolean' ? (raw.active ? 'ACTIVE' : 'INACTIVE') : 'UNKNOWN'),
    availability: raw.availability ?? 'UNKNOWN',
    contactPreferences: parseContactPreferences(raw.contactPreferences),
    restrictions: parseRestrictions(raw.restrictions),
    restrictionsProvided: Array.isArray(raw.restrictions) || (typeof raw.restrictions === 'string' && String(raw.restrictions).trim() !== ''),
  };
}

export const useEmployees = (enabled = true) => useApiList<Employee>(['employees'], 'employees.list', { map: normalizeEmployee, staleTime: 60_000, enabled });
export const useEmployee = (id?: string) => useApiItem<Employee>(['employees', id], 'employees.get', { params: { id: id ?? '' }, map: normalizeEmployee, enabled: !!id });
/** The collection has no example of a history entry, so the usual names are tried and the rest stays blank. */
export function normalizeHistory(raw: Record<string, unknown>, i: number): EmployeeHistoryEntry {
  const first = (...keys: string[]) => keys.map((k) => raw[k]).find((v) => v !== undefined && v !== null && v !== '');
  const text = (v: unknown) => (v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return {
    id: text(first('id')) || String(i),
    effectiveFrom: text(first('effectiveFrom', 'changedAt', 'occurredAt', 'at', 'createdAt', 'recordedAt')),
    effectiveTo: (first('effectiveTo') as string | undefined) ?? null,
    field: text(first('field', 'fieldName', 'eventType', 'changeType', 'action')) || 'Change',
    previous: text(first('previous', 'previousValue', 'oldValue', 'from')) || '—',
    next: text(first('next', 'newValue', 'value', 'to')) || '—',
    changedBy: text(first('changedBy', 'actor', 'actorId')) || 'Not provided',
    reason: text(first('reason', 'note', 'details')),
  };
}
export const useEmployeeHistory = (id: string) => useApiList<EmployeeHistoryEntry>(['employees', id, 'history'], 'employees.history', { params: { id }, map: normalizeHistory });
export const useEmployeeAssignments = (id: string) => useApiList<Assignment>(['employees', id, 'assignments'], 'employees.assignments', { params: { id } });
export const useEmployeeAttendance = (id: string) => useApiList<AttendanceRecord>(['employees', id, 'attendance'], 'employees.attendance', { params: { id } });
export const useEmployeeLeave = (id: string) => useApiList<LeaveRequest>(['employees', id, 'leave'], 'employees.leave', { params: { id } });
export const useEmployeeBoards = (id: string) => useApiList<{ boardId: string; boardName: string; position: number; type: string; total?: number }>(['employees', id, 'boards'], 'employees.boards', { params: { id } });

export type EmployeeProfile = ReturnType<typeof employeeProfilePayload>;
export interface EmployeeValues { number: string; name: string; craft: string; seniorityDate: string; seniorityRank: number | null; qualifications: string[]; /** Sent only when editing. */ profile?: EmployeeProfile }
const profileOf = (e: Employee): EmployeeProfile => employeeProfilePayload({
  name: e.name, craft: e.craft, status: e.status, homeTerminalId: e.homeTerminalId,
  restrictions: e.restrictionsProvided ? restrictionsText(e.restrictions) : '',
  contactPreferences: e.contactPreferences ? contactPreferencesText(e.contactPreferences) : '',
});

/**
 * Save employee. Create → POST /api/employees. Edit → up to three calls, each sent only when its part changed:
 * profile → PUT /api/employees/:id; seniority → PUT …/seniority; qualifications → PUT …/qualifications.
 */
export function useSaveEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { original?: Employee; values: EmployeeValues }) => sendOnce('employees.save', vars, async () => {
      const { original, values } = vars;
      if (!original) return normalizeEmployee(await request<Employee>('employees.create', { body: employeePayload({ ...values, seniorityRank: values.seniorityRank as number }) }));
      const id = original.id;
      if (values.profile && JSON.stringify(values.profile) !== JSON.stringify(profileOf(original)))
        await request('employees.update', { params: { id }, body: values.profile });
      if (values.seniorityRank != null && (values.seniorityDate !== original.seniorityDate || values.seniorityRank !== original.seniorityRank))
        await request('employees.updateSeniority', { params: { id }, body: seniorityPayload({ seniorityDate: values.seniorityDate, seniorityRank: values.seniorityRank }) });
      if ([...values.qualifications].sort().join() !== [...original.qualifications].sort().join())
        await request('employees.updateQualifications', { params: { id }, body: qualificationsPayload(values.qualifications) });
      return normalizeEmployee(await request<Employee>('employees.get', { params: { id } }));
    }),
    // Also refresh after a failure: one part may have been saved before the next one failed.
    onSettled: () => ['employees', 'boards', 'vacancies', 'seniority', 'dashboard', 'me'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] })),
    onSuccess: (e, v) => {
      toast.success(v.original ? `${e.name} updated` : `${e.name} created`);
    },
  });
}

/** Changes only the qualification codes of one employee. */
export const useUpdateQualificationCodes = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ employee, codes }: { employee: Pick<Employee, 'id' | 'name'>; codes: string[] }) =>
      sendOnce('employees.updateQualifications', [employee.id, codes], () => request('employees.updateQualifications', { params: { id: employee.id }, body: qualificationsPayload(codes) })),
    onSuccess: (_r, { employee }) => {
      ['employees', 'boards', 'vacancies', 'qualifications', 'dashboard', 'me'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
      toast.success(`Qualifications of ${employee.name} saved`);
    },
  });
};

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
  return { processed: numberOrNull(r.processed ?? r.processedCount), rejected: Array.isArray(r.rejected) ? r.rejected.length : numberOrNull(r.rejected), errors };
}
export const useBulkImport = () => useApiMutation<unknown>('integration.bulkEmployees', { invalidate: [['employees'], ['dashboard'], ['boards'], ['seniority'], ['qualifications'], ['vacancies'], ['me']] });
