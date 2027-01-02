import { defineRegister } from '@/features/register/types';

export const AVAILABILITY = defineRegister({
  key: 'me.availability', label: 'Availability periods', singular: 'Period', description: 'Times you are, or are not, available for extra work.', titleField: 'kind', write: 'self:write',
  note: 'This is a preference. To be off duty, send a leave or rest request.',
  fields: [
    { key: 'kind', label: 'Availability', type: 'select', required: true, filter: true, options: [{ value: 'AVAILABLE', label: 'Available' }, { value: 'UNAVAILABLE', label: 'Not available' }, { value: 'PREFERRED', label: 'Prefer to work' }] },
    { key: 'startAt', label: 'From', type: 'datetime', required: true },
    { key: 'endAt', label: 'To', type: 'datetime', required: true, after: 'startAt' },
    { key: 'note', label: 'Note', type: 'textarea' },
  ],
  transitions: { ACTIVE: [{ to: 'CANCELLED', label: 'Withdraw', destructive: true }] },
  locked: ['CANCELLED'],
});

export const PRIVACY = defineRegister({
  key: 'me.privacy', label: 'My requests', singular: 'Request', description: 'Ask to see, correct, export or delete your personal information.', titleField: 'kind', write: 'self:write',
  note: 'Some records must be kept by law or under a legal hold and cannot be deleted. The privacy office will tell you if that applies.',
  fields: [
    { key: 'kind', label: 'Request', type: 'select', required: true, options: [{ value: 'ACCESS', label: 'See my information' }, { value: 'CORRECTION', label: 'Correct my information' }, { value: 'EXPORT', label: 'Get a copy' }, { value: 'DELETION', label: 'Delete information' }] },
    { key: 'detail', label: 'Details', type: 'textarea', required: true },
    { key: 'dueAt', label: 'Answer due', type: 'datetime', readOnly: true },
  ],
  transitions: { RECEIVED: [{ to: 'CANCELLED', label: 'Withdraw', destructive: true }] },
  locked: ['RECEIVED', 'IN_REVIEW', 'COMPLETED', 'REJECTED', 'CANCELLED'],
});
