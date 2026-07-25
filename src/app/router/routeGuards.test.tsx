import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '@/modules/auth/authContext';
import { AuthContext } from '@/modules/auth/authContext';
import { RequireAuth } from './RequireAuth';
import { RequireMembership } from './RequireMembership';
import { RequireCapability } from './RequireCapability';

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
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('route guards', () => {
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
