import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { http, buildPath, endpointAvailable, notAvailableError } from '@/lib/api/client';
import { toApiError } from '@/lib/api/errors';
import { useApiList, useApiMutation } from '@/lib/api/hooks';
import type { EmployeeQualification, QualificationDef } from '@/types/domain';

export const useQualificationCatalogue = () => useApiList<QualificationDef>(['qualifications', 'catalogue'], 'qualifications.catalogue', { staleTime: 600_000 });
export const useQualificationRecords = (f: { employeeId?: string; expiringWithinDays?: number; kind?: string } = {}) =>
  useApiList<EmployeeQualification>(['qualifications', 'records', f], 'qualifications.records', { query: f });
export const useCreateQualificationDef = () => useApiMutation('qualifications.createDef', { invalidate: [['qualifications', 'catalogue']], success: 'Qualification added to catalogue' });
export const useVerifyQualification = () => useApiMutation('qualifications.verify', { invalidate: [['qualifications']], success: 'Verification recorded' });

export function useUploadEvidence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      if (!endpointAvailable('qualifications.uploadEvidence')) throw notAvailableError('qualifications.uploadEvidence');
      const form = new FormData();
      form.append('file', file);
      try {
        return (await http.post(buildPath('qualifications.uploadEvidence', { id }), form)).data;
      } catch (e) {
        throw toApiError(e, 'qualifications.uploadEvidence');
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qualifications'] });
      toast.success('Evidence uploaded — pending verification');
    },
  });
}
