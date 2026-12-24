import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { BidAward, BidCycle, Employee, Job, LeaveBalance, LeaveRequest, Notice, ScheduleItem } from '@/types/domain';
import { normalizeLeave } from '../leave/api';
import { normalizeEmployee } from '../employees/api';
import { normalizeDutyRest } from '../duty-rest/api';
import { normalizeCycle } from '../bidding/api';

export interface MyCall {
  attemptId: string;
  callId: string;
  vacancyLabel?: string;
  startAt?: string;
  expiresAt?: string;
  status: 'PENDING' | 'RESPONDED' | 'EXPIRED';
  outcome?: string | null;
}
export interface MyBoardPosition {
  boardId: string;
  boardName: string;
  position: number;
  total: number;
  ahead: number;
  estimatedCallAt?: string;
}
export interface MyBidCycle {
  cycle: BidCycle;
  jobs: Job[];
  rankedJobIds: string[];
  award?: BidAward | null;
}

export const useMySchedule = () => useApiList<ScheduleItem>(['me', 'schedule'], 'me.schedule');
export const useMyLeave = () => useApiList<LeaveRequest>(['me', 'leave'], 'me.leaveRequests', { map: normalizeLeave });
export const useMyBalances = () => useApiList<LeaveBalance>(['me', 'balances'], 'me.balances');
export const useMyNotices = () => useApiList<Notice>(['me', 'notices'], 'me.notices');
export const useMyProfile = () => useApiItem<Employee>(['me', 'profile'], 'me.profile', { map: normalizeEmployee });
export const useMyDutyRest = () => useApiItem(['me', 'duty-rest'], 'me.dutyRest', { map: normalizeDutyRest, refetchInterval: 60_000 });
export const useMyBoard = () => useApiList<MyBoardPosition>(['me', 'board'], 'me.board', { refetchInterval: 60_000 });
export const useMyCalls = () => useApiList<MyCall>(['me', 'calls'], 'me.calls', { refetchInterval: 20_000 });
export const useMyBids = () => useApiList<MyBidCycle>(['me', 'bids'], 'me.bids', { map: (b: MyBidCycle) => ({ ...b, cycle: normalizeCycle(b.cycle as never), jobs: b.jobs ?? [], rankedJobIds: b.rankedJobIds ?? [] }) });
export const useMyVacationPrefs = () => useApiItem<{ year: number; choices: { start: string; end: string }[] }>(['me', 'vacation'], 'me.vacationPrefs');

export const useRequestLeave = () => useApiMutation<LeaveRequest>('me.requestLeave', { invalidate: [['me'], ['leave'], ['approvals']], success: 'Request submitted for approval' });
export const useCancelMyLeave = () => useApiMutation('me.cancelLeave', { invalidate: [['me']], success: 'Request cancelled' });
export const useAckNotice = () => useApiMutation('me.ackNotice', { invalidate: [['me', 'notices']], success: 'Notice acknowledged' });
export const useSubmitBid = () => useApiMutation('me.submitBid', { invalidate: [['me', 'bids']], success: 'Bid submitted' });
export const useRespondCall = () => useApiMutation('me.respondCall', { invalidate: [['me', 'calls'], ['calls']] });
export const useUpdateContact = () => useApiMutation('me.updateContact', { invalidate: [['me', 'profile']], success: 'Contact preferences saved' });
export const useSaveVacationPrefs = () => useApiMutation('me.updateVacationPrefs', { invalidate: [['me', 'vacation']], success: 'Vacation preferences saved' });
