import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, PageHeader, TableSkeleton } from '@/components/common';
import { EligibleCrewList } from '@/features/vacancies/components/EligibleCrewList';
import { useLiveEvent } from '@/lib/realtime';
import { useCall } from '../api';
import { CallView } from '../components/CallPanel';

export function CallDetailPage() {
  const { id = '' } = useParams();
  const q = useCall(id, 5_000);
  useLiveEvent('call', () => void q.refetch());
  if (q.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (q.isError || !q.data) return <ErrorState page error={q.error ?? new Error('Call not found')} onRetry={() => q.refetch()} />;
  const c = q.data;
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/calling"><ArrowLeft /> Crew calling</Link></Button>
      <PageHeader title={c.vacancyLabel ?? `Call ${c.id}`} description={`${c.id} · vacancy ${c.vacancyId}`} sources={['calls.get']} actions={<Button asChild variant="outline"><Link to={`/vacancies/${c.vacancyId}`}>Open vacancy</Link></Button>} />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card><CardHeader><CardTitle>Attempt timeline</CardTitle><CardDescription>Delivery status and outcomes recorded by the calling service.</CardDescription></CardHeader><CardContent><CallView call={c} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Calling sequence</CardTitle><CardDescription>Backend-ranked candidates for this vacancy.</CardDescription></CardHeader><CardContent className="max-h-[640px] overflow-y-auto"><EligibleCrewList vacancyId={c.vacancyId} compact /></CardContent></Card>
      </div>
    </div>
  );
}
