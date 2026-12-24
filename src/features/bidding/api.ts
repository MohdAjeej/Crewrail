import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { BidAward, BidCycle } from '@/types/domain';

export const normalizeCycle = (c: Partial<BidCycle> & Record<string, unknown>): BidCycle => ({
  id: String(c.id ?? ''),
  jobIds: Array.isArray(c.jobIds) ? c.jobIds : [],
  opens: String(c.opens ?? ''),
  closes: String(c.closes ?? ''),
  name: c.name ?? `Bid cycle ${c.id ?? ''}`,
  status: c.status ?? 'OPEN',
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
export const useBidCycle = (id: string) => useApiItem<BidCycle>(['bidding', 'cycle', id], 'bidding.get', { params: { id }, map: normalizeCycle });
export const useCycleBids = (id: string, enabled = true) => useApiList<SubmittedBid>(['bidding', 'bids', id], 'bidding.bids', { params: { id }, enabled });
export const usePublishedAwards = (id: string, enabled: boolean) => useApiList<BidAward>(['bidding', 'awards', id], 'bidding.awards', { params: { id }, enabled });
export const useOpenCycle = () => useApiMutation<BidCycle>('bidding.open', { invalidate: [['bidding']], success: 'Bid cycle created' });
export const usePreviewAwards = () => useApiMutation<BidAward[]>('bidding.preview', { invalidate: [['bidding']] });
export const usePublishAwards = () => useApiMutation('bidding.publish', { invalidate: [['bidding']], success: 'Awards published to employees' });
