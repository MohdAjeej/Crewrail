import { Archive } from 'lucide-react';
import { PageHeader } from '@/components/common';
import { Register } from '../register/Register';
import { DATA_EXPORTS } from './exports';

export function DataExportsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Data exports" description="Request and download a full copy of your data." icon={<Archive />} />
      <Register config={DATA_EXPORTS} />
    </div>
  );
}
