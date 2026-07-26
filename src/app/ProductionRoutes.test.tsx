import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { AppSession } from '@/modules/auth/auth.types';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { ProductionRoutes } from './ProductionApp';

afterEach(cleanup);

const activeSession = (roles: OrganizationRole[]): AppSession => ({
  status: 'active',
  userId: 'user-1',
  email: 'member@example.com',
  displayName: 'Member',
  activeMembershipId: 'membership-1',
  activeOrganizationId: 'organization-1',
  activeOrganizationName: 'Example Club',
  roles,
});

function renderRoute(path: string, session: AppSession) {
  const authValue: AuthContextValue = {
    session,
    isLoading: false,
    error: null,
    signIn: async () => undefined,
    signOut: async () => undefined,
    reloadSession: async () => undefined,
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[path]}>
        <ProductionRoutes />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('ProductionRoutes authorization wiring', () => {
  it('requires authentication before entering an administration route', async () => {
    renderRoute('/admin/roster', { status: 'signed-out' });

    expect(
      await screen.findByRole('heading', { name: 'Sign in to AMS' }),
    ).toBeInTheDocument();
  });

  it('requires active membership before entering the audit route', async () => {
    renderRoute('/audit', {
      status: 'membership-pending',
      userId: 'user-1',
      email: 'member@example.com',
      displayName: 'Member',
    });

    expect(
      await screen.findByRole('heading', { name: 'Membership pending' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['/admin/roster', 'roster.manage'],
    ['/admin/members', 'members.manage'],
    ['/admin/organization', 'organization.update'],
    ['/audit', 'audit.read'],
  ])('enforces the configured capability for %s (%s)', async (path) => {
    renderRoute(path, activeSession(['player']));

    expect(
      await screen.findByRole('heading', { name: '403 Forbidden' }),
    ).toBeInTheDocument();
  });

  it('allows an owner through the audit capability boundary', async () => {
    renderRoute('/audit', activeSession(['owner']));

    expect(
      await screen.findByRole('heading', { name: 'Auditoría' }),
    ).toBeInTheDocument();
  });
});
