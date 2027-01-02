import { useState } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { exportRows } from '@/lib/export';
import { DataTable } from '@/components/common';
import { ApiError } from '@/lib/api/errors';
import { renderWithProviders, signInAs } from '@/test/utils';

vi.mock('@/lib/export', () => ({ exportRows: vi.fn() }));

let renders = 0;
const columns = [{
  accessorKey: 'name',
  // Rendered once per table render, so it counts them and stops a runaway loop.
  header: () => { renders += 1; if (renders > 200) throw new Error('DataTable never stops rendering'); return 'Name'; },
}];
function Page() {
  const [n, setN] = useState(0);
  return <><button onClick={() => setN(n + 1)}>Again</button><DataTable columns={columns} data={undefined} error={n > 5 ? new ApiError('x', { kind: 'not_implemented' }) : undefined} /></>;
}

describe('DataTable', () => {
  it('searches across pages for 73 synthetic crew covering 15 trains and 7 yards', () => {
    signInAs('ADMIN');
    const rows = Array.from({ length: 73 }, (_, i) => ({
      name: 'Crew ' + (i + 1),
      train: 'Train ' + (i % 15 + 1),
      yard: 'Yard ' + (i % 7 + 1),
    }));
    renderWithProviders(<DataTable data={rows} columns={[
      { accessorKey: 'name', header: 'Crew' },
      { accessorKey: 'train', header: 'Train' },
      { accessorKey: 'yard', header: 'Yard' },
    ]} />);
    expect(screen.queryByText('Crew 73')).toBeNull();
    fireEvent.change(screen.getByLabelText('Search table'), { target: { value: 'Crew 73' } });
    expect(screen.getByText('Crew 73')).toBeVisible();
    expect(screen.getByText('Train 13')).toBeVisible();
    expect(screen.getByText('Yard 3')).toBeVisible();
  });
  // A new empty array per render makes the table library reset its page forever, which froze the browser.
  it('settles after a re-render when it has no data', async () => {
    signInAs('ADMIN');
    renderWithProviders(<Page />);
    for (let i = 0; i < 3; i += 1) {
      await act(async () => { await Promise.resolve(); });
      fireEvent.click(screen.getByText('Again'));
    }
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(renders).toBeLessThan(30);
  });
  it('exports computed columns, and the readable value where one is given', async () => {
    signInAs('ADMIN');
    const user = userEvent.setup();
    renderWithProviders(<DataTable exportName="crew" data={[{ first: 'Ann', last: 'One', ends: null as string | null }]} columns={[
      { id: 'who', header: 'Employee', accessorFn: (r) => `${r.first} ${r.last}` },
      { id: 'ends', header: 'Expiry', accessorFn: (r) => r.ends ?? '9999', meta: { exportValue: (r: { ends: string | null }) => r.ends ?? '' } },
      { id: 'edit', header: 'Edit', cell: () => 'x' },
    ]} />);
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await user.click(await screen.findByRole('menuitem', { name: /CSV/ }));
    expect(exportRows).toHaveBeenCalledWith('CSV', [{ who: 'Ann One', ends: '' }], [{ key: 'who', label: 'Employee' }, { key: 'ends', label: 'Expiry' }], 'crew', undefined);
  });
});
