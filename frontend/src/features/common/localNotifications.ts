import { useMemo } from 'react';
import { useDutyOverview } from '@/features/duty-rest/api';
import { notRated } from '@/features/duty-rest/summary';
import { usePendingLeave } from '@/features/leave/api';
import { useMySchedule } from '@/features/self-service/api';
import { useOpenVacancies } from '@/features/vacancies/api';
import { useNow } from '@/hooks';
import { useAuthStore, usePermission } from '@/lib/auth/store';
import { alertsOf, useAlertStore } from '@/stores/alerts';
import { buildAlerts } from './alerts';

export function useAlertSettings() {
  const userId = useAuthStore((s) => s.user?.userId);
  const settings = useAlertStore((s) => alertsOf(s, userId).settings);
  const save = useAlertStore((s) => s.save);
  return { settings, save: (v: typeof settings) => { if (userId) save(userId, v); } };
}

/**
 * Notifications while the backend has no notification feed: alerts worked out from the live data
 * this user may already see. Each part that cannot be loaded is named in `missing`.
 */
export function useLocalNotifications() {
  const userId = useAuthStore((s) => s.user?.userId);
  const authed = useAuthStore((s) => s.status === 'authenticated');
  const { settings, read } = useAlertStore((s) => alertsOf(s, userId));
  const canDuty = usePermission('dutyrest:read') && authed && settings.duty;
  const canVacancies = usePermission('vacancies:read') && authed && settings.vacancies;
  const canLeave = usePermission('leave:approve') && authed && settings.leave;
  const canSchedule = usePermission('self:read') && authed && settings.shifts;
  const duty = useDutyOverview({}, 60_000, canDuty);
  const vacancies = useOpenVacancies(60_000, canVacancies);
  const leave = usePendingLeave(canLeave);
  const schedule = useMySchedule(canSchedule);
  const now = useNow(60_000).getTime();

  const parts = [
    { on: canDuty, q: duty, name: 'duty and rest' },
    { on: canVacancies, q: vacancies, name: 'vacancies' },
    { on: canLeave, q: leave, name: 'leave requests' },
    { on: canSchedule, q: schedule, name: 'your schedule' },
  ].filter((p) => p.on);
  const failed = parts.filter((p) => p.q.isError);
  const notChecked = canDuty ? (duty.data ?? []).filter((d) => d.loadError || notRated(d)).length : 0;
  const data = useMemo(
    () => buildAlerts({ duty: canDuty ? duty.data : [], vacancies: canVacancies ? vacancies.data : [], leave: canLeave ? leave.data : [], schedule: canSchedule ? schedule.data : [] }, settings, read, now),
    [canDuty, canVacancies, canLeave, canSchedule, duty.data, vacancies.data, leave.data, schedule.data, settings, read, now],
  );
  return {
    data,
    isLoading: parts.some((p) => p.q.isLoading) && !data.length,
    settled: !parts.some((p) => p.q.isLoading),
    isError: parts.length > 0 && failed.length === parts.length,
    error: failed[0]?.q.error ?? null,
    refetch: () => parts.forEach((p) => void p.q.refetch()),
    missing: [...failed.map((p) => p.name), ...(notChecked ? [`duty status of ${notChecked} employee${notChecked === 1 ? '' : 's'}`] : [])],
  };
}

export function useMarkLocalRead() {
  const userId = useAuthStore((s) => s.user?.userId);
  const markRead = useAlertStore((s) => s.markRead);
  return { mutate: (ids: string[]) => { if (userId) markRead(userId, ids); } };
}
