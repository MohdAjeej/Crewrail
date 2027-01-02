import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', async (original) => ({ ...(await original<object>()), request }));
const { knowsTerminals, loadDutyOverview } = await import('./api');
const { windowCodes, windowLabel, isWindowCode } = await import('./windows');

const staff = [{ id: 'e1', name: 'One', active: true }, { id: 'e2', name: 'Two' }, { id: 'e3', name: 'Left', active: false }];
beforeEach(() => { request.mockReset(); });
const answer = (status: (id: string) => unknown) => request.mockImplementation(async (id: string, o?: { params?: { id: string } }) => (id === 'employees.list' ? staff : status(o!.params!.id)));

it('reads every active employee and keeps the ones that fail as unknown', async () => {
  answer((id) => { if (id === 'e2') throw new ApiError('Broken', { kind: 'server' }); return { state: 'RESTED' }; });
  const rows = await loadDutyOverview();
  expect(rows.map((r) => [r.employeeName, r.state, r.loadError])).toEqual([['One', 'RESTED', undefined], ['Two', 'UNKNOWN', 'Broken']]);
  expect(knowsTerminals(rows)).toBe(false);
});
it('fails as a whole when nothing could be loaded, and stops asking when access is denied', async () => {
  answer(() => { throw new ApiError('No access', { kind: 'forbidden' }); });
  await expect(loadDutyOverview()).rejects.toThrow('No access');
  expect(request).toHaveBeenCalledTimes(2);
});
it('accepts any configured period and names it', () => {
  expect(['24H', '14D', '0D', 'WEEK', null].map(isWindowCode)).toEqual([true, true, false, false, false]);
  expect([windowLabel('24H'), windowLabel('1D'), windowLabel('14D')]).toEqual(['24 hours', '1 day', '14 days']);
  expect(windowCodes([{ windows: [{ window: '14D' }] } as never])).toEqual(['24H', '7D', '14D', '28D']);
});
