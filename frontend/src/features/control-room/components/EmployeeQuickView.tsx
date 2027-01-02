import { windowLabel } from '@/features/duty-rest/windows';
import { Link } from 'react-router-dom';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/misc';
import { DescriptionList, ErrorState, Masked, StatusBadge, TableSkeleton, WindowBar } from '@/components/common';
import { useEmployee } from '@/features/employees/api';
import { useDutyStatus } from '@/features/duty-rest/api';
import { usePermission } from '@/lib/auth/store';
import { fmtDateTime, fmtMinutes } from '@/lib/format';
import { maskPhone } from '@/lib/utils';
import { CHANNEL_LABEL } from '@/lib/constants';

export function EmployeeQuickView({ employeeId, onClose }: { employeeId: string | null; onClose: () => void }) {
  const profile = usePermission('employees:read');
  const duty = usePermission('dutyrest:read');
  const e = useEmployee(profile ? employeeId ?? undefined : undefined);
  const d = useDutyStatus(duty ? employeeId ?? undefined : undefined);
  const canPii = usePermission('pii:view');
  return (
    <Sheet open={!!employeeId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby="eq-desc">
        <SheetHeader>
          <SheetTitle>Employee</SheetTitle>
          <SheetDescription id="eq-desc">Quick view — status values are calculated by the backend.</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-5">
          {!profile ? <p>Profile access restricted</p> : e.isLoading ? <TableSkeleton rows={4} cols={2} /> : e.isError || !e.data ? <ErrorState error={e.error} compact /> : (
            <>
              <div className="flex items-center gap-3">
                <Avatar name={e.data.name} className="h-12 w-12" />
                <div>
                  <p className="font-semibold">{e.data.name}</p>
                  <p className="text-sm text-muted-foreground">{e.data.number} · {e.data.craft}</p>
                </div>
              </div>
              <DescriptionList items={[
                { label: 'Availability', value: <StatusBadge status={e.data.availability} /> },
                { label: 'Seniority', value: e.data.seniorityRank == null ? '—' : `#${e.data.seniorityRank}` },
                { label: 'Phone', value: <Masked value={e.data.phone} mask={maskPhone} canView={canPii} /> },
                { label: 'Primary channel', value: e.data.contactPreferences ? CHANNEL_LABEL[e.data.contactPreferences.primary] ?? e.data.contactPreferences.primary : '—' },
                { label: 'Qualifications', value: e.data.qualifications.join(', ') || '—', full: true },
                { label: 'Restrictions', value: e.data.restrictions.join('; ') || (e.data.restrictionsProvided ? 'No restrictions on file' : 'Not provided'), full: true },
              ]} />
            </>
          )}
          <div className="space-y-3 rounded-lg border p-3">
            <p className="text-sm font-semibold">Duty & rest</p>
            {!duty ? <p>Duty information restricted</p> : d.isLoading ? <TableSkeleton rows={3} cols={2} /> : d.isError || !d.data ? <ErrorState error={d.error} compact /> : (
              <>
                <div className="flex items-center gap-2"><StatusBadge status={d.data.state} /><span className="text-xs text-muted-foreground">Rule {d.data.ruleVersion}</span></div>
                {!d.data.windows.length && <p>Duty windows not provided</p>}
                {d.data.windows.map((w) => <WindowBar key={w.window} label={windowLabel(w.window)} used={w.usedMinutes} limit={w.limitMinutes} />)}
                <p className="text-xs text-muted-foreground">Remaining duty {fmtMinutes(d.data.remainingDutyMinutes)} · available {fmtDateTime(d.data.projectedAvailableAt)}</p>
                {d.data.explanation && <p className="text-xs">{d.data.explanation}</p>}
              </>
            )}
          </div>
          {employeeId && (
            <div className="flex gap-2">
              {profile && <Button asChild variant="outline" size="sm"><Link to={`/employees/${employeeId}`}>Full profile</Link></Button>}
              {duty && <Button asChild variant="outline" size="sm"><Link to={`/duty-rest/${employeeId}`}>Duty & rest</Link></Button>}
            </div>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
