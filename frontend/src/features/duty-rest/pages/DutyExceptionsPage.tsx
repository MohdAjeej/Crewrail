import { Link } from 'react-router-dom';
import { ArrowLeft, HeartPulse } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common';
import { Register } from '@/features/register/Register';
import { DUTY_EXCEPTIONS } from '../exceptions';

export function DutyExceptionsPage() {
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/duty-rest"><ArrowLeft /> Duty & rest</Link></Button>
      <PageHeader title="Duty & rest exceptions" description="Request, decide and review exceptions." icon={<HeartPulse />} />
      <Register config={DUTY_EXCEPTIONS} />
    </div>
  );
}
