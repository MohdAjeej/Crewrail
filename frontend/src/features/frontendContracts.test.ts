import { scheduleItems } from './self-service/api';
import { expect, it } from 'vitest';
import { auditPage, normalizeAudit } from './admin/api';
import { awardsFrom } from './bidding/api';
import { normalizeBoard } from './boards/api';
import { normalizeEmployee, normalizeImportResult } from './employees/api';
import { acknowledgeAssignment, assignmentReceipt, db, ensureSeeded } from '@/mocks/db';

it('preserves ordered IDs without inventing eligibility', () => {
  const board = normalizeBoard({ members: ['e1', 'e2'] } as never);
  expect(board.members.map((m) => m.employeeId)).toEqual(['e1', 'e2']);
  expect(board.members[0].restStatus).toBe('UNKNOWN');
});

it('reads explicit active flags and import counts', () => {
  expect(normalizeEmployee({ active: false }).status).toBe('INACTIVE');
  expect(normalizeEmployee({ active: true }).status).toBe('ACTIVE');
  expect(normalizeImportResult({ processedCount: 4 }).processed).toBe(4);
});

it('displays returned awards without computing results', () => {
  expect(awardsFrom({ jobToEmployeeAwards: { job: 'emp' } })).toMatchObject([{ jobId: 'job', employeeId: 'emp' }]);
});

it('maps audit timestamps and actor IDs', () => {
  const raw = { occurredAt: '2027-01-01T00:00:00Z', actorId: 'dispatcher' };
  expect(normalizeAudit(raw as never)).toMatchObject({ at: raw.occurredAt, actor: raw.actorId });
});

it('stores one mock receipt per assignment revision and rejects stale submissions', () => {
  ensureSeeded();
  const item = db.assignments.find((a) => a.employeeId && Date.parse(a.start) > Date.now() && a.status !== 'CANCELLED')!;
  const at = acknowledgeAssignment(item.id, item.start, item.end);
  expect(assignmentReceipt(item)).toBe(at);
  expect(acknowledgeAssignment(item.id, item.start, item.end)).toBe(at);
  expect(() => acknowledgeAssignment(item.id, item.end, item.end)).toThrow();
});

it('distinguishes empty schedules from incomplete assignment summaries', () => {
  expect(scheduleItems({ upcomingAssignments: [] })).toEqual([]);
  expect(() => scheduleItems({ upcomingAssignments: ['Train 1'] })).toThrow();
  expect(() => scheduleItems(null)).toThrow();
});

it('offers another audit page only when confirmed by server metadata', () => {
  expect(auditPage([], 0).next).toBeUndefined();
  expect(auditPage({ number: 0, totalPages: 2, content: [] }, 0).next).toBe(1);
  expect(auditPage({ page: { number: 1, totalPages: 2 }, content: [] }, 1).next).toBeUndefined();
  expect(auditPage({ number: 0, totalPages: 2, content: [] }, 1).next).toBeUndefined();
});
