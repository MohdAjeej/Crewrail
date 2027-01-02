import { asArray } from '@/lib/api/client';
import { useApiList, useApiMutation, useRecord } from '@/lib/api/hooks';
import type { BidAward, BidCycle } from '@/types/domain';

export const normalizeCycle = (c: Partial<BidCycle> & Record<string, unknown>): BidCycle => ({
  id: String(c.id ?? ''),
  jobIds: Array.isArray(c.jobIds) ? c.jobIds : [],
  opens: String(c.opens ?? ''),
  closes: String(c.closes ?? ''),
  name: c.name ?? `Bid cycle ${c.id ?? ''}`,
  status: c.status ?? 'UNKNOWN',
  bidsSubmitted: c.bidsSubmitted,
  eligibleCount: c.eligibleCount,
});
export interface SubmittedBid {
  employeeId: string;
  employeeName: string;
  seniorityRank: number;
  rankedJobIds: string[];
  submittedAt: string;
  revisions: number;
}
export const useBidCycles = () => useApiList<BidCycle>(['bidding', 'cycles'], 'bidding.cycles', { map: normalizeCycle });
export const useBidCycle = (id: string) => useRecord<BidCycle>(['bidding', 'cycle', id], 'bidding.get', id, { kind: 'bid-cycle', map: normalizeCycle });
export const useCycleBids = (id: string, enabled = true) => useApiList<SubmittedBid>(['bidding', 'bids', id], 'bidding.bids', { params: { id }, enabled });
export const usePublishedAwards = (id: string, enabled: boolean) => useApiList<BidAward>(['bidding', 'awards', id], 'bidding.awards', { params: { id }, enabled });
export const useOpenCycle = () => useApiMutation<BidCycle>('bidding.open', { invalidate: [['bidding']], remember: 'bid-cycle', success: 'Bid cycle created' });
export const usePreviewAwards = () => useApiMutation<unknown>('bidding.preview', { invalidate: [['bidding']] });
/** Accepts a bare list or a list inside an object, because the collection has no response example. */
export const awardsFrom = (r: unknown): BidAward[] => {
  const o = r as { awards?: unknown; jobToEmployeeAwards?: unknown } | null;
  if (o?.jobToEmployeeAwards && typeof o.jobToEmployeeAwards === 'object' && !Array.isArray(o.jobToEmployeeAwards)) {
    return awardsFrom(Object.entries(o.jobToEmployeeAwards)
      .filter(([, employeeId]) => typeof employeeId === 'string' || employeeId === null)
      .map(([jobId, employeeId]) => ({ jobId, employeeId })));
  }
  return asArray<Partial<BidAward>>(Array.isArray(o?.awards) ? o.awards : r).map((a) => ({
    jobId: String(a.jobId ?? ''),
    jobName: a.jobName ?? String(a.jobId ?? ''),
    employeeId: a.employeeId ?? null,
    employeeName: a.employeeName ?? a.employeeId ?? null,
    seniorityRank: a.seniorityRank ?? null,
    preferenceRank: a.preferenceRank ?? null,
    explanation: a.explanation ?? '',
  }));
};
export const usePublishAwards = () => useApiMutation<BidCycle>('bidding.publish', { invalidate: [['bidding'], ['dashboard']], remember: 'bid-cycle', rememberAs: (r, v) => { const x = r as (Partial<BidCycle> & { published?: boolean }) | null; return x?.jobIds ? x : { id: v.params?.id, status: x?.status ?? (x?.published ? 'PUBLISHED' : undefined) }; }, success: 'Awards published to employees' });
