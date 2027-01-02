import { CHANNELS, CHANNEL_LABEL, CRAFTS } from '@/lib/constants';
import { ROLES, ROLE_ORDER } from '@/lib/auth/permissions';
import { QueryState } from '@/components/common';
import { useApiItem } from '@/lib/api/hooks';
import { fmtDateTime } from '@/lib/format';
import { defineRegister, opts, type RegisterRecord } from '../register/types';
import { terminalField } from '../register/sources';

const toggle = { ACTIVE: [{ to: 'INACTIVE', label: 'Deactivate', reason: true, destructive: true }], INACTIVE: [{ to: 'ACTIVE', label: 'Activate' }] };

export const ESCALATION_RULES = defineRegister({
  key: 'escalation', label: 'Escalation rules', singular: 'Escalation rule', description: 'Who is told next when nobody reacts in time.', titleField: 'name', write: 'admin:notifications',
  note: 'Escalations are sent by the notification service, not by this page.',
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'trigger', label: 'When', type: 'select', required: true, filter: true, options: [{ value: 'CALL_NO_ANSWER', label: 'A call is not answered' }, { value: 'VACANCY_UNFILLED', label: 'A vacancy stays unfilled' }, { value: 'APPROVAL_PENDING', label: 'An approval is waiting' }, { value: 'DUTY_LIMIT_NEAR', label: 'A duty limit is near' }, { value: 'NOTICE_NOT_ACKNOWLEDGED', label: 'A notice is not acknowledged' }, { value: 'DELIVERY_FAILED', label: 'A message cannot be delivered' }] },
    { key: 'afterMinutes', label: 'After (minutes)', type: 'number', required: true, min: 1 },
    { key: 'channel', label: 'Channel', type: 'select', required: true, options: CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] })) },
    { key: 'recipientRole', label: 'Tell', type: 'select', required: true, options: ROLE_ORDER.filter((r) => r !== 'EMPLOYEE').map((r) => ({ value: r, label: ROLES[r].label })) },
    { key: 'repeat', label: 'Repeat until someone reacts', type: 'switch' },
  ],
  transitions: toggle,
});

interface Acks { recipients: number; acknowledged: { employeeId: string; name: string; at: string }[] }
function Acknowledgements({ record }: { record: RegisterRecord }) {
  const needed = record.requiresAck === true && record.status === 'PUBLISHED';
  const q = useApiItem<Acks>(['register', 'notices', 'acks', record.id], 'notices.acknowledgements', { params: { id: record.id }, enabled: needed, map: (r: Partial<Acks> | null) => ({ recipients: r?.recipients ?? 0, acknowledged: Array.isArray(r?.acknowledged) ? r.acknowledged : [] }) });
  if (!needed) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">Acknowledgements</h3>
      <QueryState query={q} compact>
        {(d) => <><p className="text-sm">{d.acknowledged.length} of {d.recipients} employees have acknowledged this notice.</p>
          <ul className="max-h-48 divide-y overflow-auto rounded-lg border text-sm">{d.acknowledged.map((a) => <li key={a.employeeId} className="flex justify-between gap-2 px-3 py-1.5"><span>{a.name}</span><span className="text-xs text-muted-foreground">{fmtDateTime(a.at)}</span></li>)}</ul></>}
      </QueryState>
    </section>
  );
}

export const NOTICES = defineRegister({
  key: 'notices', label: 'Notices', singular: 'Notice', description: 'Bulletins shown to employees under Notices.', titleField: 'title', write: 'admin:notifications', defaults: { severity: 'INFO', audience: 'ALL' }, invalidates: [['me', 'notices']],
  fields: [
    { key: 'title', label: 'Title', type: 'text', required: true, full: true },
    { key: 'body', label: 'Text', type: 'textarea', required: true },
    { key: 'severity', label: 'Importance', type: 'select', required: true, filter: true, options: opts('INFO', 'IMPORTANT', 'CRITICAL') },
    { key: 'audience', label: 'For', type: 'select', required: true, options: [{ value: 'ALL', label: 'All employees' }, { value: 'TERMINAL', label: 'One terminal' }, { value: 'CRAFT', label: 'One classification' }] },
    terminalField({ key: 'terminalId', label: 'Terminal', hideInTable: true, requiredWhen: { key: 'audience', in: ['TERMINAL'] } }),
    { key: 'craft', label: 'Classification', type: 'select', hideInTable: true, options: CRAFTS.map((c) => ({ value: c, label: c })), requiredWhen: { key: 'audience', in: ['CRAFT'] } },
    { key: 'publishAt', label: 'Publish at', type: 'datetime', required: true },
    { key: 'requiresAck', label: 'Employees must acknowledge it', type: 'switch' },
  ],
  transitions: { DRAFT: [{ to: 'PUBLISHED', label: 'Publish' }], PUBLISHED: [{ to: 'WITHDRAWN', label: 'Withdraw', reason: true, destructive: true }] },
  locked: ['PUBLISHED', 'WITHDRAWN'],
  Extra: Acknowledgements,
});
