/** Allow only fields supplied by the current collection. */
export const operationFields = {
  'attendance.record': ['employeeId', 'workDate', 'clockInAt', 'clockOutAt', 'status', 'miles', 'notes'],
  'attendance.manual': ['employeeId', 'workDate', 'clockInAt', 'clockOutAt', 'status', 'miles', 'notes'],
  'attendance.requestCorrection': ['employeeId', 'requestedStartAt', 'requestedEndAt', 'reason'],
  'attendance.approve': ['note'],
  'attendance.reject': ['note'],
  'ops.events.create': ['eventType', 'trainId', 'delayMinutes', 'effectiveFrom', 'description'],
  'schedule.createTemplate': [
    'code',
    'name',
    'craft',
    'terminalId',
    'boardId',
    'jobId',
    'daysOfWeek',
    'startTimeLocal',
    'durationMinutes',
    'timezone',
  ],
  'mileage.record': ['employeeId', 'boardId', 'workDate', 'miles', 'guaranteedMiles', 'reason'],
  'admin.createTemplate': ['code', 'channel', 'subject', 'bodyTemplate'],
  'notifications.send': ['recipientEmployeeId', 'channel', 'subject', 'body'],
  'continuity.create': ['snapshotType'],
  'privacy.savePolicy': ['dataDomain', 'retentionDays', 'legalHoldOverride'],
  'privacy.createHold': ['employeeId', 'reason'],
  'privacy.createRequest': ['employeeId', 'requestType', 'notes'],
  'reports.run': ['dataset', 'status', 'limit'],
} as const;
export type BodyOperation = keyof typeof operationFields;
export function operationBody(id: BodyOperation, input: Record<string, unknown>) {
  return Object.fromEntries(operationFields[id].map((key) => [key, input[key]]));
}
