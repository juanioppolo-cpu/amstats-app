import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { DataEntryHubPage } from './DataEntryHubPage';

const stubs = vi.hoisted(() => ({
  listDefinitions: vi.fn(),
  listOrganizationTemplates: vi.fn(),
}));

vi.mock('@/shared/api/supabase', () => ({
  getSupabaseBrowserClient: () => ({}),
}));
vi.mock('@/modules/forms/formsRepository', () => ({
  createFormsRepository: () => ({
    listDefinitions: stubs.listDefinitions,
    listOrganizationTemplates: stubs.listOrganizationTemplates,
    publishTemplate: vi.fn(),
    retireTemplate: vi.fn(),
    submitResponse: vi.fn(),
    submitResponseBatch: vi.fn(),
    listResponses: vi.fn(),
    listResponsesForTemplate: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const definitions = [
  {
    key: 'attendance.session',
    version: 1,
    domain: 'attendance' as const,
    title: 'Asistencia a la sesión',
    description: null,
    fields: [],
  },
  {
    key: 'physical.field-session',
    version: 1,
    domain: 'physical' as const,
    title: 'Sesión de campo',
    description: null,
    fields: [],
  },
  {
    key: 'medical.injury-report',
    version: 1,
    domain: 'medical' as const,
    title: 'Parte de lesión',
    description: null,
    fields: [],
  },
];

function activation(definitionKey: string, domain: string, status: string) {
  return {
    id: `activation-${definitionKey}`,
    organizationId: 'org-1',
    definitionKey,
    definitionVersion: 1,
    domain,
    status,
    publishedAt: '2026-07-27T00:00:00Z',
  };
}

function authValue(roles: OrganizationRole[]): AuthContextValue {
  return {
    session: {
      status: 'active',
      userId: 'user-1',
      email: 'user@example.com',
      displayName: 'User',
      activeMembershipId: 'membership-1',
      activeOrganizationId: 'org-1',
      activeOrganizationName: 'Org',
      roles,
    },
    isLoading: false,
    error: null,
    signIn: vi.fn(),
    signOut: vi.fn(),
    reloadSession: vi.fn(),
  };
}

function renderPage(roles: OrganizationRole[] = ['coach']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue(roles)}>
        <MemoryRouter>
          <DataEntryHubPage />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('DataEntryHubPage', () => {
  it('denies a role without data-entry.access', () => {
    renderPage(['analyst']);

    expect(
      screen.getByText('No tenés permisos para cargar datos.'),
    ).toBeInTheDocument();
  });

  it('offers only the published templates the caller may write', async () => {
    stubs.listDefinitions.mockResolvedValue(definitions);
    stubs.listOrganizationTemplates.mockResolvedValue([
      activation('attendance.session', 'attendance', 'published'),
      activation('physical.field-session', 'physical', 'published'),
      activation('medical.injury-report', 'medical', 'published'),
    ]);

    renderPage(['coach']);

    expect(await screen.findByText('Asistencia a la sesión')).toBeInTheDocument();
    expect(screen.getByText('Sesión de campo')).toBeInTheDocument();
    // Activation metadata is visible to any active member, but a coach holds
    // no medical write, so the hub must not offer it.
    expect(screen.queryByText('Parte de lesión')).not.toBeInTheDocument();
  });

  it('sends attendance to the grid and everything else to the runner', async () => {
    stubs.listDefinitions.mockResolvedValue(definitions);
    stubs.listOrganizationTemplates.mockResolvedValue([
      activation('attendance.session', 'attendance', 'published'),
      activation('physical.field-session', 'physical', 'published'),
    ]);

    renderPage(['coach']);

    const links = await screen.findAllByRole('link', { name: 'Completar' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/data-entry/attendance',
      '/data-entry/form/physical.field-session',
    ]);
  });

  it('ignores an activation that is not published', async () => {
    stubs.listDefinitions.mockResolvedValue(definitions);
    stubs.listOrganizationTemplates.mockResolvedValue([
      activation('attendance.session', 'attendance', 'retired'),
    ]);

    renderPage(['coach']);

    expect(
      await screen.findByText(
        'No hay formularios publicados que puedas completar.',
      ),
    ).toBeInTheDocument();
  });

  it('reports a load failure', async () => {
    stubs.listDefinitions.mockRejectedValue(new Error('nope'));
    stubs.listOrganizationTemplates.mockResolvedValue([]);

    renderPage(['coach']);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar los formularios.',
    );
  });
});
