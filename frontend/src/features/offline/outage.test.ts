import { expect, it, vi } from 'vitest';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', async (original) => ({ ...(await original<object>()), request }));
const { DATA_SETS, loadSets } = await import('./continuity');
const { newOutage, openItems, outageProblems, outageRows } = await import('./outage');

it('blocks an unfinished log and names what is missing', () => {
  const d = newOutage('u1');
  expect(outageProblems(d)).toEqual(['Enter the terminal', 'Describe the outage in at least 10 characters']);
  const full = { ...d, startedAt: '2027-01-01T10:00:00.000Z', endedAt: '2027-01-01T09:00:00.000Z', terminal: 'North Bay', summary: 'Network was down', manualCalls: [{ employee: '', vacancy: 'v1', outcome: 'ACCEPTED', at: 'x' }] };
  expect(outageProblems(full)).toEqual(['The outage must end after it started', 'Complete or remove unfinished calls']);
});
it('stays open until every call and duty time is entered', () => {
  const d = { ...newOutage('u1'), manualCalls: [{ employee: 'A', vacancy: 'v1', outcome: 'ACCEPTED', at: 'x', entered: true }, { employee: 'B', vacancy: 'v2', outcome: 'REFUSED', at: 'x' }], dutyTimes: [{ employee: 'e1', onDuty: 'a', offDuty: 'b', state: 'saved' as const }, { employee: 'e2', onDuty: 'a', offDuty: 'b', state: 'unknown' as const }] };
  expect(openItems(d)).toEqual({ calls: 1, times: 1 });
  expect(outageRows(d).map((r) => r.result)).toEqual(['', 'ACCEPTED, entered in CrewRail', 'REFUSED, not entered yet', 'Sent to CrewRail', 'Sent, no clear answer']);
});
it('reports a data set that fails instead of exporting it as empty, and leaves out contact details', async () => {
  request.mockImplementation(async (id: string) => { if (id === 'terminals.list') throw new Error('Down'); return [{ id: 'e1', name: 'One', email: 'one@example.test', phone: '555' }]; });
  const [staff, terminals] = await loadSets(DATA_SETS.filter((d) => ['employees', 'terminals'].includes(d.key)));
  expect(terminals).toMatchObject({ rows: [], error: 'Down' });
  expect(JSON.stringify(staff.rows)).not.toMatch(/example\.test|555/);
});
