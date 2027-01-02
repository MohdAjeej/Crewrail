import { ContractPanel } from '@/features/common/ContractPanel';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { Archive, Download, FileBarChart, PencilRuler, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Can, EmptyState, Field, MockBadge, PageHeader } from '@/components/common';
import { fmtRelative } from '@/lib/format';
import { useAuthStore } from '@/lib/auth/store';
import { endpointAvailable } from '@/lib/api/client';
import { reportList } from '../catalog';
import { datasetByKey } from '../datasets';
import { REPORT_SERVICE_AVAILABLE, datasetUsable, useDownloadCallLog, useSavedReports } from '../api';

export function ReportsPage() {
  const user = useAuthStore((s) => s.user);
  const all = reportList();
  const ready = all.filter((r) => datasetUsable(r.dataset, user));
  const waiting = REPORT_SERVICE_AVAILABLE ? [] : all.filter((r) => !datasetUsable(r.dataset, user));
  const saved = useSavedReports();
  const callLog = useDownloadCallLog();
  const [from, setFrom] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Standard operational reports, saved custom reports and exports." icon={<FileBarChart />} sources={REPORT_SERVICE_AVAILABLE ? ['reports.run'] : undefined}
        actions={<><Button asChild variant="outline"><Link to="/reports/forecast"><TrendingUp /> Staffing forecast</Link></Button><Can permission="reports:export"><Button asChild variant="outline"><Link to="/data-exports"><Archive /> Full data export</Link></Button></Can><Can permission="reports:write"><Button asChild><Link to="/reports/builder"><PencilRuler /> Report builder</Link></Button></Can></>} />
      <ContractPanel name="reports" />
      <section aria-labelledby="std" className="space-y-3">
        <h2 id="std" className="text-sm font-semibold">Standard reports</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ready.map((r) => (
            <Link key={r.key} to={`/reports/${r.key}`} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="h-full group-hover:shadow-md"><CardContent className="space-y-1.5 p-4">
                <p className="font-semibold group-hover:text-primary">{r.title}</p>
                <p className="text-sm text-muted-foreground">{r.description}</p>
                <Badge tone="outline" className="text-[10px]">{datasetByKey(r.dataset)?.label}</Badge>
              </CardContent></Card>
            </Link>
          ))}
        </div>
        {waiting.length > 0 && <p className="text-xs text-muted-foreground">Waiting for data from the backend: {waiting.map((r) => r.title).join(', ')}.</p>}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><div className="flex items-center gap-2"><CardTitle>Call log export</CardTitle><MockBadge sources={['reports.callLogCsv']} /></div><CardDescription>Every call attempt in the period, as recorded by the backend.</CardDescription></CardHeader>
          <CardContent>
            <Can permission="reports:export" fallback={<p className="text-sm text-muted-foreground">You need export permission.</p>}>
              <div className="flex flex-wrap items-end gap-3">
                <Field label="From" htmlFor="cl-from"><Input id="cl-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
                <Field label="To" htmlFor="cl-to" error={to < from ? 'End before start' : undefined}><Input id="cl-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
                <Button disabled={to < from} loading={callLog.isPending} onClick={() => callLog.mutate({ from: `${from}T00:00:00Z`, to: `${to}T23:59:59Z` })}><Download /> Download CSV</Button>
              </div>
            </Can>
          </CardContent>
        </Card>
        {endpointAvailable('reports.saved') && <Card>
          <CardHeader><CardTitle>Saved reports</CardTitle><CardDescription>Custom reports built by your team.</CardDescription></CardHeader>
          <CardContent className="space-y-1.5">
            {!saved.data?.length ? <EmptyState title={saved.isLoading ? 'Loading…' : saved.isError ? 'Saved reports are not available' : 'No saved reports'} compact /> : saved.data.map((r) => (
              <Link key={r.id} to={`/reports/builder?saved=${r.id}`} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm hover:bg-muted/60">
                <div className="min-w-0"><p className="truncate font-medium">{r.name}</p><p className="truncate text-xs text-muted-foreground">{datasetByKey(r.dataset)?.label} · {r.createdBy} · {fmtRelative(r.updatedAt)}</p></div>
                {r.schedule && <Badge tone="info" className="shrink-0">{r.schedule.frequency.toLowerCase()} · {r.schedule.format}</Badge>}
              </Link>
            ))}
          </CardContent>
        </Card>}
      </div>
    </div>
  );
}
