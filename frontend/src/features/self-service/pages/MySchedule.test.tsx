import { expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, signInAs } from '@/test/utils';
import { TooltipProvider } from '@/components/ui/tooltip';
import { db, ensureSeeded } from '@/mocks/db';
import { isMocked } from '@/lib/api/client';
import { MySchedule } from './MySchedule';

vi.mock(import('@/lib/api/client'), async (load) => ({
  ...await load(),
  isMocked: vi.fn(),
}));

vi.mock(import('../api'), async (load) => ({
  ...await load(),
  useMySchedule: () => {
    ensureSeeded();
    const item = db.assignments.find((a) => a.employeeId && Date.parse(a.start) > Date.now() && a.status !== 'CANCELLED')!;
    return { data: [{ ...item, title: item.jobName, kind: 'ASSIGNMENT' }] } as never;
  },
}));

function show(mock: boolean) {
  signInAs('EMPLOYEE');
  vi.mocked(isMocked).mockReturnValue(mock);
  renderWithProviders(<TooltipProvider><MySchedule /></TooltipProvider>);
  return screen.getByRole('button', { name: 'Acknowledge assignment' });
}

it('does not offer submissions against a live schedule', () => {
  expect(show(false)).toBeDisabled();
});

it('requires confirmation and replaces the action with a receipt', async () => {
  fireEvent.click(show(true));
  expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Acknowledge' }));
  expect(await screen.findByText(/^Acknowledged /)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Acknowledge assignment' })).toBeNull();
});
