import { format } from 'date-fns';
import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { endpointAvailable, request } from '@/lib/api/client';
import { numberOrNull, rememberRecord, sendOnce, useApiList, useApiMutation, useCreatedRecords } from '@/lib/api/hooks';
import { timeRecordPayload } from '@/lib/api/payloads';
import { uuid } from '@/lib/utils';
import { useEmployeeLookup } from '@/features/employees/names';
import type { AttendanceRecord, EqualizationRow, MileageRecord, OvertimeRecord, PayrollEvent, PayrollExportBatch, TimeCorrection } from '@/types/domain';

export const useAttendance = (date = format(new Date(), 'yyyy-MM-dd')) => useApiList<AttendanceRecord>(['attendance', 'records', date ?? ''], 'attendance.list', { query: { from: date, to: date } });
export const useMileage = () => useApiList<MileageRecord>(['attendance', 'mileage'], 'mileage.list');
export const useOvertime = () => useApiList<OvertimeRecord>(['attendance', 'overtime'], 'overtime.list');
export const useCorrections = () => useApiList<TimeCorrection>(['attendance', 'corrections'], 'attendance.corrections');
export const useEqualization = () => useApiList<EqualizationRow>(['attendance', 'equalization'], 'equalization.summary');
export const usePayrollBatches = () => useApiList<PayrollExportBatch>(['attendance', 'payroll-batches'], 'payroll.batches', { enabled: endpointAvailable('payroll.batches') });
/** Payroll events may identify the employee by number only; the name then comes from the employee list. */
export function usePayrollPreview(from: string, to: string, enabled: boolean) {
  const q = useApiList<PayrollEvent>(['attendance', 'payroll', from, to], 'payroll.export', { query: { from, to }, enabled, map: normalizePayrollEvent });
  const names = useEmployeeLookup(!!q.data?.some((r) => !r.employeeName && r.employeeNumber));
  const data = useMemo(() => q.data?.map((r) => (r.employeeName ? r : { ...r, employeeName: names.get(r.employeeNumber)?.name ?? '' })), [q.data, names]);
  return { ...q, data } as typeof q;
}
export const useManualEntry = () => useApiMutation('attendance.manual', { invalidate: [['attendance']], success: 'Manual time entry submitted for approval' });
export const useRequestCorrection = () => useApiMutation('attendance.requestCorrection', { invalidate: [['attendance']], success: 'Correction request submitted' });
export const useDecideTime = () => useApiMutation('attendance.decide', { invalidate: [['attendance'], ['approvals']], success: 'Decision recorded' });

/** The collection has no example of a payroll event, so whatever is missing stays empty. */
export function normalizePayrollEvent(raw: Partial<PayrollEvent> & Record<string, unknown>, row: number): PayrollEvent {
  return {
    row,
    employeeNumber: String(raw.employeeNumber ?? raw.externalEmployeeId ?? raw.employeeId ?? ''),
    employeeName: String(raw.employeeName ?? raw.name ?? ''),
    date: String(raw.date ?? raw.workDate ?? raw.onDuty ?? ''),
    code: String(raw.code ?? raw.eventCode ?? raw.type ?? ''),
    hours: numberOrNull(raw.hours) ?? (numberOrNull(raw.minutes) == null ? null : Math.round((Number(raw.minutes) / 60) * 100) / 100),
    miles: numberOrNull(raw.miles),
  };
}

export interface SubmittedTime { id: string; employeeId: string; employeeName?: string; onDuty: string; offDuty: string; submittedAt: string }

/** Sends one on/off-duty record and keeps it in this session's list, as the backend cannot list records. */
export function usePostTimeRecords() {
  const qc = useQueryClient();
  return async (v: { employeeId: string; onDuty: string; offDuty: string }, employeeName?: string) => {
    const body = timeRecordPayload(v);
    const saved = await sendOnce('dutyRest.recordTime', body, () => request<{ id?: string } | null>('dutyRest.recordTime', { body }));
    rememberRecord(qc, 'time-record', { ...body, employeeName, id: saved?.id ?? uuid(), submittedAt: new Date().toISOString() });
    for (const key of ['duty-rest', 'boards', 'vacancies', 'dashboard', 'attendance', 'me']) void qc.invalidateQueries({ queryKey: [key] });
  };
}
export const useSubmittedTimes = () => useCreatedRecords<SubmittedTime>('time-record');
