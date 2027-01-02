import type { ReactNode } from 'react';
import { ServerCog } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DescriptionList, ErrorState, PageHeader, StatusBadge, TableSkeleton } from '@/components/common';
import { useApiItem } from '@/lib/api/hooks';
import { env } from '@/lib/env';
import { fmtDateTime } from '@/lib/format';
import { normalizeServiceInfo, type ServiceInfo } from './model';

const NONE = <span className="text-muted-foreground">Not provided</span>;
const or = (v: ReactNode) => (v === null || v === undefined || v === '' ? NONE : v);
const pct = (n: number | null) => (n === null ? null : `${n}%`);

function Grid({ label, head, rows }: { label: string; head: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">Not provided by the service.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <Table><TableHeader><TableRow>{head.map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((r, i) => <TableRow key={i}>{r.map((c, k) => <TableCell key={k}>{or(c)}</TableCell>)}</TableRow>)}</TableBody></Table>
    </div>
  );
}

/** Facts about hosting, support and recovery as the service reports them. Nothing here is assumed by the frontend. */
export function ServiceInfoPage() {
  const q = useApiItem<ServiceInfo>(['service', 'info'], 'service.info', { map: normalizeServiceInfo, refetchInterval: 5 * 60_000 });
  const d = q.data;
  return (
    <div className="space-y-5">
      <PageHeader title="Service information" description="Release, availability, data location, support and recovery." icon={<ServerCog />} sources={['service.info']} />
      <Card>
        <CardHeader><CardTitle>This application</CardTitle></CardHeader>
        <CardContent><DescriptionList items={[
          { label: 'Frontend version', value: env.appVersion },
          { label: 'Connected as', value: env.apiMode === 'mock' ? 'Mock environment (no real data)' : 'Live service' },
          { label: 'Environment', value: or(d?.environment) },
          { label: 'Service release', value: or(d?.version) },
          { label: 'Released', value: or(d?.releasedAt && fmtDateTime(d.releasedAt)) },
        ]} /></CardContent>
      </Card>
      {q.isLoading ? <TableSkeleton rows={6} cols={3} /> : q.isError || !d ? <ErrorState error={q.error ?? new Error('No information received')} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Availability</CardTitle><CardDescription>Measured and reported by the service.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <DescriptionList items={[{ label: 'Target', value: or(pct(d.availability.targetPercent)) }, { label: 'Last 30 days', value: or(pct(d.availability.last30DaysPercent)) }, { label: 'Maintenance window', value: or(d.availability.maintenanceWindow) }]} />
              <Grid label="Components" head={['Component', 'Status', 'Since']} rows={d.components.map((c) => [c.name, <StatusBadge status={c.status} />, c.since && fmtDateTime(c.since)])} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Backup and recovery</CardTitle><CardDescription>Evidence for these targets comes from the hosting team.</CardDescription></CardHeader>
            <CardContent><DescriptionList items={[
              { label: 'Backup frequency', value: or(d.recovery.backupFrequency) },
              { label: 'Last backup', value: or(d.recovery.lastBackupAt && fmtDateTime(d.recovery.lastBackupAt)) },
              { label: 'Last restore test', value: or(d.recovery.lastRestoreTestAt && fmtDateTime(d.recovery.lastRestoreTestAt)) },
              { label: 'Recovery point objective', value: or(d.recovery.rpo) },
              { label: 'Recovery time objective', value: or(d.recovery.rto) },
            ]} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Where data is kept</CardTitle></CardHeader>
            <CardContent><Grid label="Data locations" head={['Purpose', 'Provider', 'Region', 'Country']} rows={d.dataLocations.map((l) => [l.purpose, l.provider, l.region, l.country])} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Support</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <DescriptionList items={[{ label: 'Hours', value: or(d.support.hours) }, { label: 'Email', value: or(d.support.email) }, { label: 'Phone', value: or(d.support.phone) }]} />
              <Grid label="Severity levels" head={['Severity', 'Meaning', 'Response', 'Restoration']} rows={d.support.severities.map((s) => [s.level, s.definition, s.response, s.restoration])} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
