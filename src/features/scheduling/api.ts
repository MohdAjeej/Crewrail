import { request } from '@/lib/api/client';
import { useApiList, useApiMutation } from '@/lib/api/hooks';
import type { Assignment, ScheduleTemplate, ScheduleValidation } from '@/types/domain';

export const useAssignments = (f: { from: string; to: string; terminalId?: string; employeeId?: string }) =>
  useApiList<Assignment>(['schedule', f], 'schedule.list', { query: f, map: (a: Assignment) => ({ ...a, warnings: a.warnings ?? [] }) });
export const useTemplates = () => useApiList<ScheduleTemplate>(['schedule-templates'], 'schedule.templates');
export const validateAssignment = (a: Partial<Assignment>) => request<ScheduleValidation>('schedule.validate', { body: a });
export const useCreateAssignment = () => useApiMutation<Assignment>('schedule.create', { invalidate: [['schedule']], success: 'Assignment created' });
export const useUpdateAssignment = () => useApiMutation<Assignment>('schedule.update', { invalidate: [['schedule']], success: 'Assignment updated' });
export const useCancelAssignment = () => useApiMutation('schedule.cancel', { invalidate: [['schedule']], success: 'Assignment cancelled' });
export const useReplacementRequest = () => useApiMutation<{ id: string }>('schedule.replacement', { invalidate: [['schedule'], ['vacancies']], success: (v) => `Replacement vacancy ${v.id} created` });
export const useCreateTemplate = () => useApiMutation('schedule.createTemplate', { invalidate: [['schedule-templates']], success: 'Template saved' });
export const useApplyTemplate = () => useApiMutation<{ created: number; conflicts: string[] }>('schedule.applyTemplate', { invalidate: [['schedule']] });
