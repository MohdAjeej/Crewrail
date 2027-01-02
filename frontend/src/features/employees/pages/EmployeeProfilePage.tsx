import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { subYears } from 'date-fns';
import { ArrowLeft, HeartPulse, Mail, MapPin, Pencil, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Can, DescriptionList, EmptyState, ErrorState, Masked, MockBadge, NoAccess, QueryState, StatusBadge, TableSkeleton, Timeline } from '@/components/common';
import { useTerminalName } from '@/features/master-data/api';
import { useQualificationRecords } from '@/features/qualifications/api';
import { EditCodesDialog } from '@/features/qualifications/components/EditCodesDialog';
import { useAudit } from '@/features/admin/api';
import { useDutyStatus } from '@/features/duty-rest/api';
import { usePermission } from '@/lib/auth/store';
import { fmtDate, fmtDateTime, fmtMinutes } from '@/lib/format';
import { maskEmail, maskPhone } from '@/lib/utils';
import { CHANNEL_LABEL } from '@/lib/constants';
import { endpointAvailable } from '@/lib/api/client';
import type { EndpointId } from '@/lib/api/endpoints';
import type { Employee } from '@/types/domain';
import type { ReactNode } from 'react';
import { useEmployee, useEmployeeAssignments, useEmployeeAttendance, useEmployeeBoards, useEmployeeHistory, useEmployeeLeave } from '../api';
import { EmployeeForm } from '../components/EmployeeForm';

function TabCard({ title, sources, children, action }: { title: string; sources?: EndpointId[]; children: ReactNode; action?: ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2"><CardTitle>{title}</CardTitle>{sources && <MockBadge sources={sources} />}</div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function EmployeeProfilePage() {
  const { id = '' } = useParams();
  const q = useEmployee(id);
  const termName = useTerminalName();
  const canPii = usePermission('pii:view');
  const [edit, setEdit] = useState(false);
  const [tab, setTab] = useState('overview');

  if (q.isLoading) return <TableSkeleton rows={8} cols={3} />;
  if (q.isError || !q.data) return <ErrorState page error={q.error ?? new Error('Employee not found')} onRetry={() => q.refetch()} />;
  const e = q.data;

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/employees"><ArrowLeft /> Employees</Link></Button>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <Avatar name={e.name} className="h-16 w-16 text-lg" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold">{e.name}</h1>
              <StatusBadge status={e.status} />
              <StatusBadge status={e.availability} />
              <MockBadge sources={['employees.get']} />
            </div>
            <p className="text-sm text-muted-foreground">{e.number} · {e.craft}{e.designation ? ` · ${e.designation}` : ''}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.homeTerminalName ?? termName(e.homeTerminalId)}</span>
              <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /><Masked value={e.email} mask={maskEmail} canView={canPii} /></span>
              <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /><Masked value={e.phone} mask={maskPhone} canView={canPii} /></span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm"><Link to={`/duty-rest/${e.id}`}><HeartPulse /> Duty & rest</Link></Button>
            <Can permission="employees:write"><Button size="sm" onClick={() => setEdit(true)}><Pencil /> Edit</Button></Can>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="overflow-x-auto overflow-y-hidden">
          <TabsList variant="line">
            {[
              ['overview', 'Overview'], ['contact', 'Contact'], ['employment', 'Employment'], ['seniority', 'Seniority'], ['qualifications', 'Qualifications'],
              ['boards', 'Boards'], ['assignments', 'Assignments'], ['attendance', 'Attendance'], ['leave', 'Leave'], ['history', 'History'],
            ].map(([v, l]) => <TabsTrigger key={v} value={v}>{l}</TabsTrigger>)}
          </TabsList>
        </div>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-3">
          <TabCard title="Summary">
            <DescriptionList columns={1} items={[
              { label: 'Classification', value: e.craft },
              { label: 'Seniority rank', value: <span className="tabular">{e.seniorityRank == null ? '—' : `#${e.seniorityRank}`}</span> },
              { label: 'Seniority date', value: fmtDate(e.seniorityDate) },
              { label: 'Qualifications', value: e.qualifications.length },
            ]} />
          </TabCard>
          <DutySnapshot id={e.id} />
          <TabCard title="Restrictions">
            {e.restrictions.length ? <ul className="list-inside list-disc space-y-1 text-sm">{e.restrictions.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="text-sm text-muted-foreground">{e.restrictionsProvided ? 'No restrictions on file.' : 'Not provided by the backend.'}</p>}
          </TabCard>
        </TabsContent>

        <TabsContent value="contact">
          <TabCard title="Personal & contact details">
            {!canPii && <p className="mb-3 text-xs text-muted-foreground">Contact details are masked — viewing them requires the “View personal information” permission.</p>}
            <DescriptionList items={[
              { label: 'Email', value: <Masked value={e.email} mask={maskEmail} canView={canPii} /> },
              { label: 'Phone', value: <Masked value={e.phone} mask={maskPhone} canView={canPii} /> },
              { label: 'Primary channel', value: e.contactPreferences ? CHANNEL_LABEL[e.contactPreferences.primary] ?? e.contactPreferences.primary : '—' },
              { label: 'Enabled channels', value: e.contactPreferences?.channels.map((c) => CHANNEL_LABEL[c] ?? c).join(', ') || '—' },
              { label: 'Quiet hours', value: e.contactPreferences?.quietHours ? `${e.contactPreferences.quietHours.start} – ${e.contactPreferences.quietHours.end}` : 'None' },
            ]} />
          </TabCard>
        </TabsContent>

        <TabsContent value="employment">
          <TabCard title="Employment">
            <DescriptionList items={[
              { label: 'Employee ID', value: e.number },
              { label: 'Designation', value: e.designation ?? '—' },
              { label: 'Classification', value: e.craft },
              { label: 'Home terminal', value: e.homeTerminalName ?? termName(e.homeTerminalId) },
              { label: 'Joining date', value: fmtDate(e.joiningDate) },
              { label: 'Employment status', value: <StatusBadge status={e.status} /> },
            ]} />
          </TabCard>
        </TabsContent>

        <TabsContent value="seniority">
          <TabCard title="Seniority" sources={['employees.get']} action={<Button asChild variant="outline" size="sm"><Link to="/seniority">Open roster</Link></Button>}>
            <DescriptionList items={[
              { label: 'Seniority date', value: fmtDate(e.seniorityDate) },
              { label: 'Rank', value: <span className="tabular">{e.seniorityRank == null ? '—' : `#${e.seniorityRank}`}</span> },
              { label: 'Classification', value: e.craft },
              { label: 'Terminal', value: e.homeTerminalName ?? termName(e.homeTerminalId) },
            ]} />
            <p className="mt-3 text-xs text-muted-foreground">Rank and tie-breaking are authoritative from the backend seniority service.</p>
          </TabCard>
        </TabsContent>

        <TabsContent value="qualifications">{endpointAvailable('qualifications.records') ? <QualificationsTab id={e.id} codes={e.qualifications} /> : <QualificationCodes employee={e} />}</TabsContent>
        <TabsContent value="boards"><BoardsTab id={e.id} /></TabsContent>
        <TabsContent value="assignments"><AssignmentsTab id={e.id} /></TabsContent>
        <TabsContent value="attendance"><AttendanceTab id={e.id} /></TabsContent>
        <TabsContent value="leave"><LeaveTab id={e.id} /></TabsContent>
        <TabsContent value="history">{endpointAvailable('employees.history') ? <HistoryTab id={e.id} /> : <ChangeLog id={e.id} />}</TabsContent>
      </Tabs>
      <EmployeeForm open={edit} onOpenChange={setEdit} employee={e} />
    </div>
  );
}

function DutySnapshot({ id }: { id: string }) {
  const can = usePermission('dutyrest:read');
  const q = useDutyStatus(can ? id : undefined);
  return (
    <TabCard title="Duty & rest" sources={['dutyRest.status']}>
      {!can ? <NoAccess what="duty & rest status" /> : q.isLoading ? <TableSkeleton rows={3} cols={2} /> : q.isError || !q.data ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : (
        <DescriptionList columns={1} items={[
          { label: 'State', value: <StatusBadge status={q.data.state} /> },
          { label: 'Remaining duty', value: fmtMinutes(q.data.remainingDutyMinutes) },
          { label: 'Projected available', value: fmtDateTime(q.data.projectedAvailableAt) },
          { label: 'Rule version', value: <span className="font-mono text-xs">{q.data.ruleVersion}</span> },
        ]} />
      )}
    </TabCard>
  );
}

/** Codes the backend holds for the employee; dates and evidence are not provided yet. */
function QualificationCodes({ employee }: { employee: Employee }) {
  const canWrite = usePermission('qualifications:write');
  const [open, setOpen] = useState(false);
  return (
    <TabCard title="Qualifications" sources={['employees.get']} action={canWrite ? <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Pencil /> Edit</Button> : undefined}>
      {employee.qualifications.length ? <ul className="flex flex-wrap gap-1.5" aria-label="Qualifications held">{employee.qualifications.map((c) => <li key={c}><Badge tone="outline">{c}</Badge></li>)}</ul> : <p className="text-sm text-muted-foreground">No qualifications on file.</p>}
      <p className="mt-3 text-xs text-muted-foreground">Issue dates, expiry dates and evidence are not provided by the backend yet.</p>
      <EditCodesDialog employee={open ? employee : null} onClose={() => setOpen(false)} />
    </TabCard>
  );
}

function QualificationsTab({ id, codes }: { id: string; codes: string[] }) {
  const canSensitive = usePermission('qualifications:sensitive');
  const q = useQualificationRecords({ employeeId: id });
  return (
    <TabCard title="Qualifications" sources={['qualifications.records']} action={<Button asChild variant="outline" size="sm"><Link to="/qualifications">Manage</Link></Button>}>
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<div className="flex flex-wrap gap-1.5">{codes.length ? codes.map((c) => <Badge key={c} tone="outline">{c}</Badge>) : <p className="text-sm text-muted-foreground">No qualifications on file.</p>}</div>}>
        {(rows) => (
          <Table>
            <TableHeader><TableRow><TableHead>Qualification</TableHead><TableHead>Type</TableHead><TableHead>Issued</TableHead><TableHead>Expires</TableHead><TableHead>Verification</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.sensitive && !canSensitive ? <span className="text-muted-foreground">Restricted ({r.kind.toLowerCase()})</span> : <><span className="font-medium">{r.name}</span> <span className="text-xs text-muted-foreground">{r.code}</span></>}</TableCell>
                  <TableCell>{r.kind}</TableCell>
                  <TableCell>{r.sensitive && !canSensitive ? '••••' : fmtDate(r.issuedOn)}</TableCell>
                  <TableCell>{r.sensitive && !canSensitive ? '••••' : r.expiresOn ? fmtDate(r.expiresOn) : 'No expiry'}</TableCell>
                  <TableCell><StatusBadge status={r.verification} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </QueryState>
    </TabCard>
  );
}

function BoardsTab({ id }: { id: string }) {
  const q = useEmployeeBoards(id);
  return (
    <TabCard title="Board memberships" sources={['employees.boards']}>
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="Not on any board" compact />}>
        {(rows) => (
          <ul className="divide-y">
            {rows.map((b) => (
              <li key={b.boardId} className="flex items-center justify-between py-2.5">
                <Link to={`/boards/${b.boardId}`} className="font-medium text-primary hover:underline">{b.boardName}</Link>
                <span className="text-sm text-muted-foreground">{b.type} · position <span className="font-semibold text-foreground tabular">{b.position}</span>{b.total ? ` of ${b.total}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </TabCard>
  );
}

function AssignmentsTab({ id }: { id: string }) {
  const q = useEmployeeAssignments(id);
  return (
    <TabCard title="Assignments" sources={['employees.assignments']}>
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No assignments" compact />}>
        {(rows) => (
          <Table>
            <TableHeader><TableRow><TableHead>Job / train</TableHead><TableHead>Position</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.trainNumber ?? a.jobName}</TableCell>
                  <TableCell>{a.position}</TableCell>
                  <TableCell>{fmtDateTime(a.start)}</TableCell>
                  <TableCell>{fmtDateTime(a.end)}</TableCell>
                  <TableCell>{a.kind}</TableCell>
                  <TableCell><StatusBadge status={a.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </QueryState>
    </TabCard>
  );
}

function AttendanceTab({ id }: { id: string }) {
  const can = usePermission('attendance:read');
  const q = useEmployeeAttendance(id);
  if (!can) return <NoAccess what="attendance records" />;
  return (
    <TabCard title="Attendance" sources={['employees.attendance']}>
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No attendance records" compact />}>
        {(rows) => (
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>On duty</TableHead><TableHead>Off duty</TableHead><TableHead className="text-right">Worked</TableHead><TableHead>Status</TableHead><TableHead>Source</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{fmtDate(r.date)}</TableCell>
                  <TableCell>{fmtDateTime(r.onDutyAt)}</TableCell>
                  <TableCell>{fmtDateTime(r.offDutyAt)}</TableCell>
                  <TableCell className="text-right tabular">{fmtMinutes(r.workedMinutes)}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell className="text-xs">{r.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </QueryState>
    </TabCard>
  );
}

function LeaveTab({ id }: { id: string }) {
  const q = useEmployeeLeave(id);
  return (
    <TabCard title="Leave" sources={['employees.leave']}>
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No leave requests" compact />}>
        {(rows) => (
          <Table>
            <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>From</TableHead><TableHead>To</TableHead><TableHead>Status</TableHead><TableHead>Decision</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>{l.type.replace('_', ' ')}</TableCell>
                  <TableCell>{fmtDate(l.from)}</TableCell>
                  <TableCell>{fmtDate(l.to)}</TableCell>
                  <TableCell><StatusBadge status={l.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{l.decisionNote ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </QueryState>
    </TabCard>
  );
}

const words = (v: unknown) => (v == null || v === '' ? '' : typeof v === 'string' ? v : JSON.stringify(v));

/** Changes to this employee as recorded in the audit log, while the backend has no effective-dated history. */
function ChangeLog({ id }: { id: string }) {
  const allowed = usePermission('audit:read');
  if (!allowed) return <TabCard title="Recorded changes" sources={['audit.search']}><EmptyState title="Not available to your role" description="Changes are read from the audit log, which needs the audit permission." compact /></TabCard>;
  return <ChangeLogRows id={id} />;
}
function ChangeLogRows({ id }: { id: string }) {
  const [range] = useState(() => ({ from: subYears(new Date(), 5).toISOString(), to: new Date(Date.now() + 86_400_000).toISOString() }));
  const q = useAudit(range.from, range.to, id);
  const rows = [...(q.data ?? [])].filter((e) => !e.employee || e.employee === id || e.entityId === id).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return (
    <TabCard title="Recorded changes" sources={['audit.search']}>
      <p className="mb-3 text-xs text-muted-foreground">From the audit log, last 5 years. The date is when the change was made; effective dates are not kept by the backend yet.</p>
      {q.isLoading ? <TableSkeleton rows={4} cols={2} /> : q.isError ? <ErrorState error={q.error} compact onRetry={() => q.refetch()} /> : !rows.length ? <EmptyState title="No recorded changes" compact /> : (
        <Timeline items={rows.map((e) => {
          const before = words(e.previousValue), after = words(e.newValue);
          return { id: e.id, title: <span className="font-medium">{String(e.eventType).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</span>, time: fmtDateTime(e.at),
            body: <span className="break-words text-xs text-muted-foreground">{[before || after ? `${before || '—'} → ${after || '—'}` : words(e.details), e.reason, e.actor && `by ${e.actor}`].filter(Boolean).join(' · ')}</span> };
        })} />
      )}
      {q.hasNextPage && <Button className="mt-3" variant="outline" size="sm" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load more</Button>}
    </TabCard>
  );
}

function HistoryTab({ id }: { id: string }) {
  const q = useEmployeeHistory(id);
  return (
    <TabCard title="Effective-dated history" sources={['employees.history']}>
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No recorded changes" compact />}>
        {(rows) => (
          <Timeline
            items={rows.map((h) => ({
              id: h.id,
              title: <><span className="font-medium">{h.field}</span>: <span className="text-muted-foreground line-through">{h.previous || '—'}</span> → <span className="font-medium">{h.next}</span></>,
              time: `Effective ${fmtDate(h.effectiveFrom)}${h.effectiveTo ? ` – ${fmtDate(h.effectiveTo)}` : ''}`,
              body: <span className="text-xs text-muted-foreground">{h.reason} · by {h.changedBy}</span>,
            }))}
          />
        )}
      </QueryState>
    </TabCard>
  );
}
