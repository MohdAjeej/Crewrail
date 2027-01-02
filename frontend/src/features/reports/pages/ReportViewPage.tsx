import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addDays, format, subDays } from 'date-fns';
import { ArrowLeft, Play, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, Field, FilterSelect, KpiCard, MockBadge, PageHeader, TableSkeleton } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { CRAFTS } from '@/lib/constants';
import { fmtNumber } from '@/lib/format';
import { reportByKey } from '../catalog';
import { REPORT_SERVICE_AVAILABLE, datasetUsable, runsInBrowser, useReportQuery, type ReportQuery } from '../api';
import { useAuthStore } from '@/lib/auth/store';
import { ResultChart, ResultTable } from '../components/ResultView';

export function ReportViewPage() {
  const { key = '' } = useParams();
  const report = reportByKey(key);
  const terminals = useTerminals();
  const user = useAuthStore((s) => s.user);
  const usable = !!report && datasetUsable(report.dataset, user);
  const local = !!report && runsInBrowser(report.dataset);
  const summary = useReportQuery();
  const detail = useReportQuery();
  const [from, setFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(addDays(new Date(), local && ['vacancies', 'leave'].includes(report.dataset) ? 90 : 0), 'yyyy-MM-dd')); // open vacancies and pending leave lie ahead
  const [terminal, setTerminal] = useState('');
  const [craft, setCraft] = useState('');

  const run = () => {
    if (!report || !usable) return;
    const filters: ReportQuery['filters'] = [];
    if (report.dateField) filters.push({ field: report.dateField, op: 'gte', value: from }, { field: report.dateField, op: 'lte', value: `${to}T23:59:59` });
    const termName = terminals.data?.find((t) => t.id === terminal)?.name;
    if (termName && report.columns.includes('terminal')) filters.push({ field: 'terminal', op: 'eq', value: termName });
    if (craft && report.columns.includes('craft')) filters.push({ field: 'craft', op: 'eq', value: craft });
    summary.mutate({ dataset: report.dataset, filters, groupBy: report.summary.groupBy, aggregation: report.summary.aggregation, measure: report.summary.measure });
    detail.mutate({ dataset: report.dataset, columns: report.columns, filters, limit: 500 });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, [key, terminals.data]);

  if (!report) return <EmptyState page title="Unknown report" description="This report does not exist." action={<Button asChild variant="outline"><Link to="/reports">Back to reports</Link></Button>} />;
  if (!usable) return <EmptyState page title={`${report.title} is not available`} description={REPORT_SERVICE_AVAILABLE ? 'You do not have permission to see this data.' : 'The backend does not provide this data yet, or you do not have permission to see it.'} action={<Button asChild variant="outline"><Link to="/reports">Back to reports</Link></Button>} />;
  // Terminals are only worth filtering on when the data names them.
  const hasTerminal = report.columns.includes('terminal') && (!local || !!terminal || !!detail.data?.rows.some((r) => r.terminal && r.terminal !== 'Not provided'));
  const notes = detail.data?.notes ?? [];
  const total = summary.data?.rows.reduce((s, r) => s + Number(r[summary.data!.columns[1]] ?? 0), 0);

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="no-print -ml-2"><Link to="/reports"><ArrowLeft /> Reports</Link></Button>
      <PageHeader title={report.title} description={report.description} sources={local ? undefined : ['reports.run']} actions={<Button variant="outline" className="no-print" onClick={() => window.print()}><Printer /> Print / PDF</Button>} />
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          {report.dateField && <>
            <Field label="From" htmlFor="rv-from"><Input id="rv-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="To" htmlFor="rv-to"><Input id="rv-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          </>}
          {hasTerminal && <FilterSelect label="Terminal" value={terminal} onChange={setTerminal} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />}
          {report.columns.includes('craft') && <FilterSelect label="Classification" value={craft} onChange={setCraft} options={CRAFTS.map((c) => ({ value: c, label: c }))} />}
          <Button endpoint={local ? undefined : 'reports.run'} onClick={run} loading={summary.isPending || detail.isPending} disabled={!!report.dateField && to < from}><Play /> Run report</Button>
        </CardContent>
      </Card>
      {notes.length > 0 && <div role="note" className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">{notes.map((n) => <p key={n}>{n}</p>)}</div>}
      {summary.isError ? <ErrorState error={summary.error} onRetry={run} /> : summary.isPending || !summary.data ? <TableSkeleton rows={6} cols={3} /> : (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <div className="grid content-start gap-3">
            <KpiCard label={report.summary.aggregation === 'COUNT' ? 'Total records' : `Total ${report.summary.measure}`} value={fmtNumber(total, { maximumFractionDigits: 1 })} tone="primary" />
            <KpiCard label="Groups" value={summary.data.rows.length} />
            <KpiCard label="Detail rows" value={detail.data ? fmtNumber(detail.data.total) : '—'} footer={detail.data && detail.data.total > detail.data.rows.length ? `Showing first ${detail.data.rows.length}` : undefined} />
          </div>
          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0"><div><CardTitle>{report.summary.label}</CardTitle><CardDescription>{local ? 'Counted from the data shown below' : 'Aggregated by the reporting service'}</CardDescription></div>{!local && <MockBadge sources={['reports.run']} />}</CardHeader>
            <CardContent>{summary.data.rows.length ? <ResultChart result={summary.data} chart={report.summary.chart} label={report.summary.label} /> : <EmptyState title="No data for these filters" compact />}</CardContent>
          </Card>
        </div>
      )}
      {detail.isError ? <ErrorState error={detail.error} onRetry={run} /> : detail.data ? <ResultTable dataset={report.dataset} result={detail.data} name={`report-${report.key}`} title={report.title} /> : null}
    </div>
  );
}
