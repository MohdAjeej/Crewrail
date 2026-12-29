import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { permissionsForRoles, useAuthStore, type SessionUser } from '@/lib/auth/store';
import type { RoleKey } from '@/types/domain';

export function signInAs(role: RoleKey, extra: Partial<SessionUser> = {}) {
  useAuthStore.setState({
    status: 'authenticated',
    provider: 'dev',
    token: 'test-token',
    user: { userId: `${role.toLowerCase()}-1`, name: 'Test User', email: 't@example.test', roles: [role], activeRole: role, permissions: permissionsForRoles([role]), permissionsSource: 'role-table', terminals: [], provider: 'dev', signedInAt: new Date().toISOString(), ...extra },
  });
}

export function renderWithProviders(ui: ReactNode, route = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter></QueryClientProvider>);
}
