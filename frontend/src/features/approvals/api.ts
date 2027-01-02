import { useApiList, useApiMutation } from '@/lib/api/hooks';
import type { ApprovalItem } from '@/types/domain';

export const useApprovals = (enabled = true) => useApiList<ApprovalItem>(['approvals'], 'approvals.list', { enabled, refetchInterval: 60_000, map: (a: ApprovalItem) => ({ ...a, history: a.history ?? [] }) });
export const useDecideApproval = () => useApiMutation<ApprovalItem>('approvals.decide', { invalidate: [['approvals'], ['leave'], ['calls'], ['rules']], success: (a) => `Decision recorded — ${a.status?.toLowerCase?.() ?? 'updated'}` });
