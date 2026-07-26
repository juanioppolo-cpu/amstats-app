import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '@/modules/auth/authContext';
import { AuthContext } from '@/modules/auth/authContext';
import { RequireAuth } from './RequireAuth';
import { RequireMembership } from './RequireMembership';
import { RequireCapability } from './RequireCapability';
import { RequireSignedOut } from './RequireSignedOut';

afterEach(() => {
  cleanup();
});

function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: {
      status: 'active',
      userId: 'user-1',
      email: 'user@example.com',
      displayName: 'User',
      activeMembershipId: 'membership-1',
      activeOrganizationId: 'organization-1',
      activeOrganizationName: 'Organization',
      roles: ['owner'],
    },
    isLoading: false,
    error: null,
    signIn: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    reloadSession: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderGuard(
  guard: React.ReactNode,
  value: AuthContextValue,
  initialPath = '/protected',
) {
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/protected" element={guard}>
            <Route index element={<p>Protected content</p>} />
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/membership-pending" element={<p>Membership pending page</p>} />
          <Route path="/" element={<p>Application home</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function renderNestedGuards(value: AuthContextValue) {
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route element={<RequireMembership />}>
              <Route element={<RequireCapability capability="audit.read" />}>
                <Route path="/protected" element={<p>Final protected content</p>} />
              </Route>
            </Route>
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/membership-pending" element={<p>Membership pending page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('route guards', () => {
  it('sends an active user away from login and into the application', () => {
    renderGuard(<RequireSignedOut />, authValue(), '/protected');

    expect(screen.getByText('Application home')).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  });

  it('nested guards render 403 before the final Outlet for active members without permission', () => {
    renderNestedGuards(authValue({
      session: {
        status: 'active',
        userId: 'user-1',
        email: 'user@example.com',
        displayName: 'User',
        activeMembershipId: 'membership-1',
        activeOrganizationId: 'organization-1',
        activeOrganizationName: 'Organization',
        roles: ['coach'],
      },
    }));

    expect(screen.getByRole('heading', { name: '403 Forbidden' })).toBeInTheDocument();
    expect(screen.queryByText('Final protected content')).not.toBeInTheDocument();
  });

  it('nested guards wait for initialization without redirecting', () => {
    renderNestedGuards(authValue({ session: { status: 'signed-out' }, isLoading: true }));

    expect(screen.getByText('Checking your session…')).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  });

  it('nested guards send membership-pending users to their waiting page before capability checks', () => {
    renderNestedGuards(authValue({
      session: {
        status: 'membership-pending',
        userId: 'user-1',
        email: 'user@example.com',
        displayName: 'User',
      },
    }));

    expect(screen.getByText('Membership pending page')).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '403 Forbidden' })).not.toBeInTheDocument();
  });

  it('nested guards reach the final Outlet for active members with permission', () => {
    renderNestedGuards(authValue());

    expect(screen.getByText('Final protected content')).toBeInTheDocument();
  });

  it('RequireAuth waits for session initialization before deciding to redirect', () => {
    renderGuard(<RequireAuth />, authValue({ session: { status: 'signed-out' }, isLoading: true }));

    expect(screen.getByText('Checking your session…')).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  });

  it('RequireMembership sends membership-pending sessions to their waiting page', () => {
    renderGuard(
      <RequireMembership />,
      authValue({
        session: {
          status: 'membership-pending',
          userId: 'user-1',
          email: 'user@example.com',
          displayName: 'User',
        },
      }),
    );

    expect(screen.getByText('Membership pending page')).toBeInTheDocument();
  });

  it('RequireMembership sends signed-out sessions to login', () => {
    renderGuard(<RequireMembership />, authValue({ session: { status: 'signed-out' } }));

    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('RequireCapability renders a 403 page for active members without the capability', () => {
    renderGuard(<RequireCapability capability="audit.read" />, authValue({
      session: {
        status: 'active',
        userId: 'user-1',
        email: 'user@example.com',
        displayName: 'User',
        activeMembershipId: 'membership-1',
        activeOrganizationId: 'organization-1',
        activeOrganizationName: 'Organization',
        roles: ['coach'],
      },
    }));

    expect(screen.getByRole('heading', { name: '403 Forbidden' })).toBeInTheDocument();
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument();
  });

  it('RequireCapability permits an active member with the capability', () => {
    renderGuard(<RequireCapability capability="audit.read" />, authValue());

    expect(screen.getByText('Protected content')).toBeInTheDocument();
  });
});
