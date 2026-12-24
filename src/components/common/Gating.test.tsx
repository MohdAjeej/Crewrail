import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { signInAs } from '@/test/utils';
import { Can, WindowBar } from '@/components/common';

describe('Can', () => {
  it('hides admin controls from employees and shows fallback', () => {
    signInAs('EMPLOYEE');
    render(<Can permission="admin:users" fallback={<span>no access</span>}><button>Manage users</button></Can>);
    expect(screen.queryByRole('button', { name: 'Manage users' })).toBeNull();
    expect(screen.getByText('no access')).toBeInTheDocument();
  });
  it('shows controls when permitted', () => {
    signInAs('ADMIN');
    render(<Can permission="admin:users"><button>Manage users</button></Can>);
    expect(screen.getByRole('button', { name: 'Manage users' })).toBeInTheDocument();
  });
});

describe('WindowBar', () => {
  it('renders backend limits verbatim with an accessible label', () => {
    render(<WindowBar label="24 hours" used={600} limit={720} />);
    expect(screen.getByText('10h 00m / 12h 00m')).toBeInTheDocument();
    expect(screen.getByLabelText(/24 hours: 83% of limit used/)).toBeInTheDocument();
  });
});

import { MemoryRouter } from 'react-router-dom';
import { KpiCard } from '@/components/common';

describe('KpiCard', () => {
  it('never shows a computed value when its data failed to load', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <KpiCard label="Open vacancies" value={0} error />
      </MemoryRouter>,
    );
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });
});
