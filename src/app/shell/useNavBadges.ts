import { usePermission } from '@/lib/auth/store';
import { useOpenVacancies } from '@/features/vacancies/api';
import { useApprovals } from '@/features/approvals/api';
import { useCalls } from '@/features/calling/api';

/** Sidebar counts — share query caches with the feature pages (same keys and queryFns). */
export function useNavBadges() {
  const canVac = usePermission('vacancies:read');
  const canApr = usePermission('approvals:read');
  const canCalls = usePermission('calls:read');
  const vac = useOpenVacancies(60_000, canVac);
  const apr = useApprovals(canApr);
  const calls = useCalls(60_000, canCalls);
  return {
    vacancies: canVac ? (vac.data ?? []).filter((v) => v.status === 'OPEN' || v.status === 'ESCALATED').length : 0,
    approvals: canApr ? (apr.data ?? []).filter((a) => a.status === 'PENDING' || a.status === 'ESCALATED').length : 0,
    calls: canCalls ? (calls.data ?? []).filter((c) => c.status === 'IN_PROGRESS' || c.status === 'AWAITING_APPROVAL').length : 0,
  };
}
