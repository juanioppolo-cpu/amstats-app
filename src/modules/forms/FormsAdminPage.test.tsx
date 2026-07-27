import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { FormsAdminPage } from './FormsAdminPage';

const stubs = vi.hoisted(() => ({
  listDefinitions: vi.fn(),
  listOrganizationTemplates: vi.fn(),
  publishTemplate: vi.fn(),
  retireTemplate: vi.fn(),
}));

vi.mock('@/shared/api/supabase', () => ({
  getSupabaseBrowserClient: () => ({}),
}));
vi.mock('./formsRepository', () => ({
  createFormsRepository: () => ({
    listDefinitions: stubs.listDefinitions,
    listOrganizationTemplates: stubs.listOrganizationTemplates,
    publishTemplate: stubs.publishTemplate,
    retireTemplate: stubs.retireTemplate,
    submitResponse: vi.fn(),
    listResponses: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const definition = {
  key: 'wellness.daily-checkin',
  version: 1,
  domain: 'wellness' as const,
  title: 'Check-in diario de bienestar',
  description: 'Percepción diaria.',
  fields: [],
};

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

function renderPage(roles: OrganizationRole[] = ['owner']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue(roles)}>
        <FormsAdminPage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('FormsAdminPage', () => {
  it('denies a role without forms.manage', () => {
    renderPage(['coach']);

    expect(
      screen.getByText('No tenés permisos para administrar los formularios.'),
    ).toBeInTheDocument();
  });

  it('shows an error state when the catalog fails to load', async () => {
    stubs.listDefinitions.mockRejectedValue(new Error('nope'));
    stubs.listOrganizationTemplates.mockResolvedValue([]);

    renderPage();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('No pudimos cargar el catálogo de formularios.');
  });

  it('publishes a definition that is not activated', async () => {
    const user = userEvent.setup();
    stubs.listDefinitions.mockResolvedValue([definition]);
    stubs.listOrganizationTemplates.mockResolvedValue([]);
    stubs.publishTemplate.mockResolvedValue({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      domain: 'wellness',
      status: 'published',
      publishedAt: '2026-07-26T00:00:00Z',
    });

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Publicar' }));

    await waitFor(() =>
      expect(stubs.publishTemplate).toHaveBeenCalledWith(
        'org-1',
        'wellness.daily-checkin',
        1,
      ),
    );
  });

  it('retires a published definition', async () => {
    const user = userEvent.setup();
    stubs.listDefinitions.mockResolvedValue([definition]);
    stubs.listOrganizationTemplates.mockResolvedValue([
      {
        id: 'activation-1',
        organizationId: 'org-1',
        definitionKey: 'wellness.daily-checkin',
        definitionVersion: 1,
        domain: 'wellness' as const,
        status: 'published' as const,
        publishedAt: '2026-07-26T00:00:00Z',
      },
    ]);
    stubs.retireTemplate.mockResolvedValue({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      domain: 'wellness',
      status: 'retired',
      publishedAt: '2026-07-26T00:00:00Z',
    });

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Retirar' }));

    await waitFor(() =>
      expect(stubs.retireTemplate).toHaveBeenCalledWith(
        'org-1',
        'wellness.daily-checkin',
      ),
    );
  });

  it('allows upgrading to a new version while the old one stays published', async () => {
    const user = userEvent.setup();
    const definitionV1 = { ...definition, version: 1 };
    const definitionV2 = { ...definition, version: 2 };
    stubs.listDefinitions.mockResolvedValue([definitionV2, definitionV1]);
    stubs.listOrganizationTemplates.mockResolvedValue([
      {
        id: 'activation-1',
        organizationId: 'org-1',
        definitionKey: 'wellness.daily-checkin',
        definitionVersion: 1,
        domain: 'wellness' as const,
        status: 'published' as const,
        publishedAt: '2026-07-26T00:00:00Z',
      },
    ]);
    stubs.publishTemplate.mockResolvedValue({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 2,
      domain: 'wellness',
      status: 'published',
      publishedAt: '2026-07-26T00:00:00Z',
    });

    renderPage();

    const publishButtons = await screen.findAllByRole('button', {
      name: 'Publicar',
    });
    expect(publishButtons).toHaveLength(2);

    const enabledPublishButton = publishButtons.find(
      (button) => !button.hasAttribute('disabled'),
    );
    const disabledPublishButton = publishButtons.find((button) =>
      button.hasAttribute('disabled'),
    );
    expect(enabledPublishButton).toBeDefined();
    expect(disabledPublishButton).toBeDefined();

    await user.click(enabledPublishButton!);

    await waitFor(() =>
      expect(stubs.publishTemplate).toHaveBeenCalledWith(
        'org-1',
        'wellness.daily-checkin',
        2,
      ),
    );
  });

});
