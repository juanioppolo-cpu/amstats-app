import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { AppSession } from '@/modules/auth/auth.types';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { ProductionRoutes } from './ProductionApp';

beforeEach(() => onlineManager.setOnline(false));
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
});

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
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const authValue: AuthContextValue = {
    session,
    isLoading: false,
    error: null,
    signIn: async () => undefined,
    signOut: async () => undefined,
    reloadSession: async () => undefined,
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={[path]}>
          <ProductionRoutes />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('ProductionRoutes authorization wiring', () => {
  it('renders the production home with its responsive visual structure', async () => {
    const { container } = renderRoute('/', activeSession(['owner']));

    expect(
      await screen.findByRole('navigation', {
        name: 'Navegación principal',
      }),
    ).toHaveClass('production-nav');
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toHaveClass(
      'production-sign-out',
    );
    expect(container.querySelector('.production-home')).toBeInTheDocument();
    expect(
      container.querySelector('.production-feature-grid'),
    ).toBeInTheDocument();
  });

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
    {
      path: '/admin/roster',
      capability: 'roster.manage',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: 'Administrar plantel',
    },
    {
      path: '/admin/roster',
      capability: 'roster.manage',
      roles: ['owner'] as OrganizationRole[],
      expectedHeading: 'Administrar plantel',
    },
    {
      path: '/admin/forms',
      capability: 'forms.manage',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: '403 Forbidden',
    },
    {
      path: '/admin/forms',
      capability: 'forms.manage',
      roles: ['owner'] as OrganizationRole[],
      expectedHeading: 'Formularios',
    },
    {
      path: '/data-entry',
      capability: 'data-entry.access',
      roles: ['analyst'] as OrganizationRole[],
      expectedHeading: '403 Forbidden',
    },
    {
      path: '/data-entry',
      capability: 'data-entry.access',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: 'Formularios para completar',
    },
    {
      path: '/admin/members',
      capability: 'members.manage',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: '403 Forbidden',
    },
    {
      path: '/admin/members',
      capability: 'members.manage',
      roles: ['owner'] as OrganizationRole[],
      expectedHeading: 'Miembros',
    },
    {
      path: '/admin/organization',
      capability: 'organization.update',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: '403 Forbidden',
    },
    {
      path: '/admin/organization',
      capability: 'organization.update',
      roles: ['owner'] as OrganizationRole[],
      expectedCurrentLink: 'Organización',
    },
    {
      path: '/audit',
      capability: 'audit.read',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: '403 Forbidden',
    },
    {
      path: '/audit',
      capability: 'audit.read',
      roles: ['owner'] as OrganizationRole[],
      expectedHeading: 'Auditoría',
    },
  ])(
    'requires $capability at $path for $roles',
    async (accessCase) => {
      const { path, roles } = accessCase;
      renderRoute(path, activeSession(roles));

      if ('expectedHeading' in accessCase) {
        expect(
          await screen.findByRole('heading', {
            name: accessCase.expectedHeading,
          }),
        ).toBeInTheDocument();
        return;
      }

      expect(
        await screen.findByRole('link', {
          name: accessCase.expectedCurrentLink,
        }),
      ).toHaveAttribute('aria-current', 'page');
    },
  );
});
