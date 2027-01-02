import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { defineRegister, type RegisterRecord } from '../register/types';
import { safeDownloadUrl } from './downloadUrl';

function DownloadFile({ record }: { record: RegisterRecord }) {
  if (record.status !== 'READY') return <p className="text-sm text-muted-foreground">The file can be downloaded here once the export is ready.</p>;
  const url = safeDownloadUrl(record.downloadUrl);
  if (!url) return <p role="alert" className="text-sm text-destructive">The service did not send a usable download link. Contact support.</p>;
  return <Button asChild size="sm"><a href={url} download rel="noopener noreferrer"><Download /> Download export</a></Button>;
}

export const DATA_EXPORTS = defineRegister({
  key: 'dataExports', label: 'Data exports', singular: 'Export', description: 'Complete copies of the organization’s data in open formats, prepared by the service.', titleField: 'name', write: 'reports:export',
  defaults: { format: 'CSV', includeHistory: true },
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'scope', label: 'Data', type: 'multi', required: true, options: [['EMPLOYEES', 'Employees'], ['QUALIFICATIONS', 'Qualifications'], ['SCHEDULES', 'Schedules'], ['CALLS', 'Calls'], ['TIME', 'Time and attendance'], ['LEAVE', 'Leave'], ['DUTY_REST', 'Duty and rest'], ['RULES', 'Rules'], ['AUDIT', 'Audit log'], ['CONFIGURATION', 'Configuration']].map(([value, label]) => ({ value, label })) },
    { key: 'format', label: 'Format', type: 'select', required: true, filter: true, options: ['CSV', 'XLSX', 'JSON', 'XML'].map((v) => ({ value: v, label: v })) },
    { key: 'from', label: 'From', type: 'date' },
    { key: 'to', label: 'To', type: 'date', after: 'from' },
    { key: 'includeHistory', label: 'Include change history', type: 'switch', hideInTable: true },
    { key: 'expiresAt', label: 'Available until', type: 'datetime', readOnly: true },
  ],
  transitions: { QUEUED: [{ to: 'CANCELLED', label: 'Cancel', destructive: true }], FAILED: [{ to: 'QUEUED', label: 'Try again' }] },
  locked: ['QUEUED', 'READY', 'CANCELLED', 'EXPIRED', 'FAILED'],
  note: 'Exports contain personal information. Store and share them according to your privacy policy.',
  Extra: DownloadFile,
});
