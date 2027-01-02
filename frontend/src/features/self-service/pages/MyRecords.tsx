import { Link } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, QueryState, StatusBadge } from '@/components/common';
import { Register } from '@/features/register/Register';
import { expiryState } from '@/features/register/model';
import { fmtDate } from '@/lib/format';
import { useMyQualifications } from '../api';
import { AVAILABILITY, PRIVACY } from '../registers';
import { MyHeader } from '../components/MobileBits';

export function MyAvailability() {
  return <div className="mx-auto max-w-4xl space-y-4"><MyHeader title="My availability" action={<Link to="/me/leave" className="shrink-0 text-sm font-medium text-primary hover:underline">Request leave</Link>} /><Register config={AVAILABILITY} /></div>;
}

export function MyPrivacy() {
  return <div className="mx-auto max-w-4xl space-y-4"><MyHeader title="My information" /><Register config={PRIVACY} /></div>;
}

export function MyQualifications() {
  const q = useMyQualifications();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="My qualifications" subtitle="Contact your supervisor if something is missing or wrong." sources={['me.qualifications']} />
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState icon={<BadgeCheck />} title="No qualifications on file" />}>
        {(list) => <div className="space-y-2">{list.map((r) => {
          const state = expiryState(r.expiresOn);
          return (
            <Card key={r.id}><CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0"><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{[r.code !== r.name && r.code, r.issuedOn && `issued ${fmtDate(r.issuedOn)}`, r.expiresOn ? `valid until ${fmtDate(r.expiresOn)}` : r.expiryProvided === false ? 'expiry not provided' : 'does not expire'].filter(Boolean).join(' · ')}</p></div>
              <div className="flex shrink-0 flex-col items-end gap-1">{state && state !== 'VALID' && <StatusBadge status={state} label={state === 'EXPIRED' ? 'Expired' : 'Expires soon'} />}<StatusBadge status={r.verification} /></div>
            </CardContent></Card>
          );
        })}</div>}
      </QueryState>
    </div>
  );
}
