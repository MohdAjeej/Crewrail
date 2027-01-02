import { defineRegister } from '../register/types';
import { employeeField } from '../register/sources';

export const DUTY_EXCEPTIONS = defineRegister({
  key: 'dutyRest.exceptions', label: 'Exceptions', singular: 'Exception',
  description: 'Requests to depart from a duty or rest rule, with the decision and who made it.',
  titleField: 'employeeId', write: 'calls:override:request', invalidates: [['duty-rest']],
  note: 'An approved exception takes effect only if the compliance service accepts it. A hard stop cannot be approved away.',
  fields: [
    employeeField({ key: 'employeeId', label: 'Employee', required: true, immutable: true }),
    { key: 'kind', label: 'Exception', type: 'select', required: true, filter: true, options: [{ value: 'EXTENDED_DUTY', label: 'Extended duty' }, { value: 'REDUCED_REST', label: 'Reduced rest' }, { value: 'EMERGENCY', label: 'Emergency' }, { value: 'OTHER', label: 'Other' }] },
    { key: 'startAt', label: 'From', type: 'datetime', required: true },
    { key: 'endAt', label: 'To', type: 'datetime', required: true, after: 'startAt' },
    { key: 'vacancyId', label: 'Vacancy', type: 'select', source: 'vacancies.listOpen', noun: 'vacancy', hideInTable: true, optionLabel: (r) => [r.id, r.jobName ?? r.title].filter(Boolean).join(' · ') },
    { key: 'justification', label: 'Justification', type: 'textarea', required: true },
  ],
  transitions: {
    PENDING: [
      { to: 'APPROVED', label: 'Approve', reason: true, permission: 'calls:override:approve' },
      { to: 'DENIED', label: 'Deny', reason: true, destructive: true, permission: 'calls:override:approve' },
      { to: 'CANCELLED', label: 'Withdraw', reason: true },
    ],
    APPROVED: [{ to: 'REVOKED', label: 'Revoke', reason: true, destructive: true, permission: 'calls:override:approve' }],
  },
  locked: ['APPROVED', 'DENIED', 'CANCELLED', 'REVOKED'],
  kpis: [
    { label: 'Waiting for a decision', tone: 'warning', count: (r) => r.filter((x) => x.status === 'PENDING').length },
    { label: 'Approved', tone: 'success', count: (r) => r.filter((x) => x.status === 'APPROVED').length },
  ],
});
