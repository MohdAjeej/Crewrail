import { Siren } from 'lucide-react';
import { addDays } from 'date-fns';
import { defineRegister, opts } from '../register/types';
import { jobField, terminalField, trainField } from '../register/sources';
import { EventImpact } from './EventImpact';

const TRAIN_EVENTS = ['ARRIVAL', 'DEPARTURE', 'DELAY', 'CANCELLATION'];

export const OPERATIONAL_EVENTS = defineRegister({
  key: 'ops.events',
  label: 'Operational events',
  singular: 'Event',
  description: 'Arrivals, delays, cancellations, job and assignment changes, and anything else that affects crew.',
  icon: Siren,
  titleField: 'type',
  write: 'ops:write',
  defaults: { severity: 'NORMAL' },
  fields: [
    { key: 'type', label: 'Event type', type: 'select', required: true, filter: true, options: opts('ARRIVAL', 'DEPARTURE', 'DELAY', 'CANCELLATION', 'JOB_CHANGE', 'ASSIGNMENT_CHANGE', 'TRACK_BLOCK', 'EQUIPMENT_FAILURE', 'WEATHER', 'OTHER') },
    { key: 'severity', label: 'Severity', type: 'select', required: true, filter: true, options: opts('CRITICAL', 'HIGH', 'NORMAL', 'LOW') },
    { key: 'occurredAt', label: 'Occurred at', type: 'datetime', required: true },
    trainField({ key: 'trainId', label: 'Train', requiredWhen: { key: 'type', in: TRAIN_EVENTS } }),
    { key: 'delayMinutes', label: 'Delay (minutes)', type: 'number', min: 1, requiredWhen: { key: 'type', in: ['DELAY'] } },
    jobField({ key: 'jobId', label: 'Job', requiredWhen: { key: 'type', in: ['JOB_CHANGE'] } }),
    {
      key: 'assignmentId', label: 'Assignment', type: 'select', source: 'schedule.list', noun: 'assignment', hideInTable: true,
      requiredWhen: { key: 'type', in: ['ASSIGNMENT_CHANGE'] }, hint: 'Assignments of the next three days',
      sourceFilter: (r) => { const at = Date.parse(String(r.startAt ?? r.start ?? '')); return at >= Date.now() && at <= addDays(new Date(), 3).getTime(); },
      optionLabel: (r) => [r.trainNumber ?? r.jobName ?? r.kind, r.position, r.employeeName ?? r.employeeId ?? 'uncovered', String(r.startAt ?? r.start ?? '').slice(0, 10)].filter(Boolean).join(' · '),
    },
    terminalField({ key: 'terminalId', label: 'Terminal', filter: true }),
    { key: 'description', label: 'What happened', type: 'textarea', required: true },
  ],
  transitions: {
    OPEN: [{ to: 'ACKNOWLEDGED', label: 'Acknowledge' }, { to: 'RESOLVED', label: 'Resolve', reason: true }],
    ACKNOWLEDGED: [{ to: 'RESOLVED', label: 'Resolve', reason: true }],
    RESOLVED: [{ to: 'OPEN', label: 'Reopen', reason: true }],
  },
  locked: ['RESOLVED'],
  invalidates: [['trains'], ['jobs'], ['schedule'], ['vacancies'], ['dashboard']],
  kpis: [
    { label: 'Open', tone: 'warning', count: (r) => r.filter((x) => x.status === 'OPEN').length },
    { label: 'Critical and not resolved', tone: 'danger', count: (r) => r.filter((x) => x.severity === 'CRITICAL' && x.status !== 'RESOLVED').length },
    { label: 'Delays', tone: 'primary', count: (r) => r.filter((x) => x.type === 'DELAY').length },
    { label: 'Cancellations', count: (r) => r.filter((x) => x.type === 'CANCELLATION').length },
  ],
  Extra: EventImpact,
});
