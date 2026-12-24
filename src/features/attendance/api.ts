import { useApiList, useApiMutation } from '@/lib/api/hooks';
import type { AttendanceRecord, EqualizationRow, MileageRecord, OvertimeRecord, PayrollEvent, PayrollExportBatch, TimeCorrection } from '@/types/domain';

export const useAttendance = (date?: string) => useApiList<AttendanceRecord>(['attendance', 'records', date ?? ''], 'attendance.list', { query: { date } });
export const useMileage = () => useApiList<MileageRecord>(['attendance', 'mileage'], 'mileage.list');
export const useOvertime = () => useApiList<OvertimeRecord>(['attendance', 'overtime'], 'overtime.list');
export const useCorrections = () => useApiList<TimeCorrection>(['attendance', 'corrections'], 'attendance.corrections');
export const useEqualization = () => useApiList<EqualizationRow>(['attendance', 'equalization'], 'equalization.summary');
export const usePayrollBatches = () => useApiList<PayrollExportBatch>(['attendance', 'payroll-batches'], 'payroll.batches');
export const usePayrollPreview = (from: string, to: string, enabled: boolean) => useApiList<PayrollEvent>(['attendance', 'payroll', from, to], 'payroll.export', { query: { from, to }, enabled });
export const useManualEntry = () => useApiMutation('attendance.manual', { invalidate: [['attendance']], success: 'Manual time entry submitted for approval' });
export const useRequestCorrection = () => useApiMutation('attendance.requestCorrection', { invalidate: [['attendance']], success: 'Correction request submitted' });
export const useDecideTime = () => useApiMutation('attendance.decide', { invalidate: [['attendance'], ['approvals']], success: 'Decision recorded' });
