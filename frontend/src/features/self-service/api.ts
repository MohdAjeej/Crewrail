import { useQueryClient } from '@tanstack/react-query';
import { uuid } from '@/lib/utils';
import { asArray, endpointAvailable } from '@/lib/api/client';
import { rememberRecord, useCreatedRecords, useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { BidAward, BidCycle, Employee, EmployeeQualification, Job, LeaveBalance, LeaveRequest, Notice, ScheduleItem } from '@/types/domain';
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

/** The backend named the assignments but gave no times: enough to show, not enough to plan reminders on. */
export class ScheduleLabels extends Error {
  constructor(readonly labels: string[]) { super('Schedule details are incomplete. Contact the crew office.'); }
}

export function scheduleItems(raw: unknown): ScheduleItem[] {
  const source = raw && typeof raw === 'object' && 'upcomingAssignments' in raw ? raw.upcomingAssignments : raw;
  if (!Array.isArray(source) && !(source && typeof source === 'object' &&
    ['items', 'content', 'data', 'results'].some((key) => Array.isArray(Reflect.get(source, key))))) {
    throw new Error('Schedule not provided');
  }
  const rows = asArray<ScheduleItem>(source);
  // A list of labels alone cannot support accurate shift times or receipts.
  if (rows.length && rows.every((row) => typeof row === 'string')) throw new ScheduleLabels(rows as unknown as string[]);
  if (rows.some((row) => !row || !row.id || typeof row.kind !== 'string' ||
      !Number.isFinite(Date.parse(row.start)) || !Number.isFinite(Date.parse(row.end)))) {
    throw new Error('Schedule details are incomplete. Contact the crew office.');
  }
  return rows;
}

export const useMySchedule = (enabled = true) => useApiItem<ScheduleItem[]>(['me', 'schedule'], 'me.schedule', { map: scheduleItems, enabled });
export const useMyLeave = () => useApiList<LeaveRequest>(['me', 'leave'], 'me.leaveRequests', { map: normalizeLeave });
export const useMyBalances = () => useApiList<LeaveBalance>(['me', 'balances'], 'me.balances');
export const useMyNotices = () => useApiList<Notice>(['me', 'notices'], 'me.notices');
export const useMyProfile = () => useApiItem<Employee>(['me', 'profile'], 'me.profile', { map: normalizeEmployee });
/** The record shape is unconfirmed; the archived backend keeps qualifications as plain codes. */
export function normalizeMyQualification(raw: unknown, i: number): EmployeeQualification {
  const r = (raw && typeof raw === 'object' ? raw : { code: raw }) as Partial<EmployeeQualification> & Record<string, unknown>;
  const code = String(r.code ?? r.qualification ?? r.qualificationCode ?? r.name ?? '');
  return { id: String(r.id ?? `${code}-${i}`), employeeId: String(r.employeeId ?? ''), employeeName: r.employeeName ?? '', code, name: r.name ?? code, kind: r.kind ?? ('UNKNOWN' as EmployeeQualification['kind']), issuedOn: r.issuedOn ?? '', expiresOn: r.expiresOn ?? null, expiryProvided: 'expiresOn' in r, verification: r.verification ?? ('UNKNOWN' as EmployeeQualification['verification']), sensitive: r.sensitive === true };
}
/** Accepts a list, or an object holding it. */
export const useMyQualifications = () => useApiItem<EmployeeQualification[]>(['me', 'qualifications'], 'me.qualifications', {
  map: (d: unknown) => {
    const inner = d && typeof d === 'object' && Array.isArray((d as { qualifications?: unknown }).qualifications) ? (d as { qualifications: unknown[] }).qualifications : d;
    return asArray<unknown>(inner).map(normalizeMyQualification);
  },
});
export const useMyDutyRest = () => useApiItem(['me', 'duty-rest'], 'me.dutyRest', { map: normalizeDutyRest, refetchInterval: 60_000 });
export const useMyBoard = () => useApiItem<MyBoardPosition[]>(['me', 'board'], 'me.board', { refetchInterval: 60_000, map: (raw: unknown) => raw && typeof raw === 'object' && 'boardId' in raw ? [raw as MyBoardPosition] : asArray<MyBoardPosition>(raw) });
export const useMyCalls = () => useApiList<MyCall>(['me', 'calls'], 'me.calls', { refetchInterval: 20_000 });
export const useMyBids = () => useApiList<MyBidCycle>(['me', 'bids'], 'me.bids', { map: (b: MyBidCycle) => ({ ...b, cycle: normalizeCycle(b.cycle as never), jobs: b.jobs ?? [], rankedJobIds: b.rankedJobIds ?? [] }) });
export const useMyVacationPrefs = () => useApiItem<{ year: number; choices: { start: string; end: string }[] }>(['me', 'vacation'], 'me.vacationPrefs');

export function useRequestLeave() {
  const qc = useQueryClient();
  return useApiMutation<LeaveRequest>('me.requestLeave', {
    invalidate: [['me'], ['leave'], ['approvals']],
    success: 'Request submitted for approval',
    onSuccess: (r, v) => rememberRecord(qc, 'leave-request', { ...(v.body as object), ...(r && typeof r === 'object' ? r : {}), id: r?.id ?? uuid(), status: r?.status ?? 'PENDING', submittedAt: r?.submittedAt ?? new Date().toISOString() }),
  });
}
/** Without the list API, only the requests sent in this session can be shown. */
export const MY_LEAVE_AVAILABLE = endpointAvailable('me.leaveRequests');
export const useSessionLeave = () => useCreatedRecords<LeaveRequest>('leave-request', normalizeLeave);
export const useCancelMyLeave = () => useApiMutation('me.cancelLeave', { invalidate: [['me'], ['leave']], success: 'Request cancelled' });
export const useAckNotice = () => useApiMutation('me.ackNotice', { invalidate: [['me', 'notices']], success: 'Notice acknowledged' });
export const useSubmitBid = () => useApiMutation('me.submitBid', { invalidate: [['me', 'bids']], success: 'Bid submitted' });
export const useRespondCall = () => useApiMutation('me.respondCall', { invalidate: [['me', 'calls'], ['calls']] });
export const useUpdateContact = () => useApiMutation('me.updateContact', { invalidate: [['me', 'profile'], ['employees']], success: 'Contact preferences saved' });
export const useSaveVacationPrefs = () => useApiMutation('me.updateVacationPrefs', { invalidate: [['me', 'vacation']], success: 'Vacation preferences saved' });
