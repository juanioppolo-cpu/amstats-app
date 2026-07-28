import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { FormEntryPage } from './FormEntryPage';

const stubs = vi.hoisted(() => ({
  listDefinitions: vi.fn(),
  listOrganizationTemplates: vi.fn(),
  listResponsesForTemplate: vi.fn(),
  submitResponse: vi.fn(),
  listPlayers: vi.fn(),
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
    submitResponse: stubs.submitResponse,
    submitResponseBatch: vi.fn(),
    listResponses: vi.fn(),
    listResponsesForTemplate: stubs.listResponsesForTemplate,
  }),
}));
vi.mock('@/modules/roster/rosterRepository', () => ({
  createRosterRepository: () => ({
    listPlayers: stubs.listPlayers,
    createPlayer: vi.fn(),
    updatePlayer: vi.fn(),
    archivePlayer: vi.fn(),
    listTeams: vi.fn(),
    createTeam: vi.fn(),
    assignPlayer: vi.fn(),
  }),
}));

const physicalDefinition = {
  key: 'physical.field-session',
  version: 1,
  domain: 'physical' as const,
  title: 'Sesión de campo',
  description: 'Carga percibida y volumen.',
  fields: [
    { key: 'rpe', label: 'RPE', type: 'scale' as const, min: 1, max: 10, required: true },
    {
      key: 'duration_minutes',
      label: 'Duración (minutos)',
      type: 'number' as const,
      min: 0,
      max: 400,
      unit: 'min',
      required: true,
    },
    { key: 'note', label: 'Observación', type: 'text' as const, maxLength: 300, required: false },
  ],
};

const medicalDefinition = {
  key: 'medical.injury-report',
  version: 1,
  domain: 'medical' as const,
  title: 'Parte de lesión',
  description: null,
  fields: [
    { key: 'injury_type', label: 'Tipo', type: 'text' as const, maxLength: 160, required: true },
  ],
};

function activation(definitionKey: string, domain: string, status = 'published') {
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

function renderPage(
  definitionKey = 'physical.field-session',
  roles: OrganizationRole[] = ['coach'],
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue(roles)}>
        <MemoryRouter initialEntries={[`/data-entry/form/${definitionKey}`]}>
          <Routes>
            <Route
              path="/data-entry/form/:definitionKey"
              element={<FormEntryPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-07-27T15:30:00Z'));
  stubs.listDefinitions.mockResolvedValue([physicalDefinition, medicalDefinition]);
  stubs.listOrganizationTemplates.mockResolvedValue([
    activation('physical.field-session', 'physical'),
    activation('medical.injury-report', 'medical'),
  ]);
  stubs.listResponsesForTemplate.mockResolvedValue([]);
  stubs.listPlayers.mockResolvedValue([
    {
      id: 'player-1',
      organizationId: 'org-1',
      fullName: 'Ana Díaz',
      dateOfBirth: null,
      sport: 'rugby',
      position: null,
      active: true,
    },
  ]);
  stubs.submitResponse.mockResolvedValue({});
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

describe('FormEntryPage', () => {
  it('renders one control per field in the definition', async () => {
    renderPage();

    expect(await screen.findByRole('group', { name: /RPE/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/Duración \(minutos\)/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Observación/)).toBeInTheDocument();
  });

  it('refuses a domain the caller cannot write', async () => {
    renderPage('medical.injury-report', ['coach']);

    expect(
      await screen.findByText('No tenés permisos para completar este formulario.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  });

  it('reports an unpublished template', async () => {
    stubs.listOrganizationTemplates.mockResolvedValue([
      activation('physical.field-session', 'physical', 'retired'),
    ]);

    renderPage();

    expect(
      await screen.findByText('Este formulario no está publicado en tu organización.'),
    ).toBeInTheDocument();
  });

  it('blocks submit on a missing required field and never calls the repository', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText(/Duración \(minutos\)/);
    await user.selectOptions(screen.getByLabelText('Atleta'), 'player-1');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((alert) => alert.textContent === 'Completá este campo.')).toBe(
      true,
    );
    expect(stubs.submitResponse).not.toHaveBeenCalled();
  });

  it('requires an athlete before saving', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText(/Duración \(minutos\)/);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Elegí un atleta.');
    expect(stubs.submitResponse).not.toHaveBeenCalled();
  });

  it('submits coerced answers at midnight UTC of the chosen date', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText(/Duración \(minutos\)/);
    await user.selectOptions(screen.getByLabelText('Atleta'), 'player-1');
    await user.click(screen.getByRole('radio', { name: '7' }));
    await user.type(screen.getByLabelText(/Duración \(minutos\)/), '90');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(stubs.submitResponse).toHaveBeenCalledWith({
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-physical.field-session',
      playerId: 'player-1',
      answers: { rpe: 7, duration_minutes: 90 },
      recordedAt: '2026-07-27T00:00:00.000Z',
    });
  });

  it('preloads an existing response and offers to update it', async () => {
    stubs.listResponsesForTemplate.mockResolvedValue([
      {
        id: 'response-1',
        organizationId: 'org-1',
        organizationFormTemplateId: 'activation-physical.field-session',
        domain: 'physical',
        definitionKey: 'physical.field-session',
        definitionVersion: 1,
        playerId: 'player-1',
        submittedByUserId: 'user-1',
        recordedAt: '2026-07-27T00:00:00.000Z',
        answers: { rpe: 4, duration_minutes: 55, note: 'Suave' },
      },
    ]);

    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText(/Duración \(minutos\)/);
    await user.selectOptions(screen.getByLabelText('Atleta'), 'player-1');

    expect(await screen.findByRole('button', { name: 'Actualizar' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Duración \(minutos\)/)).toHaveValue(55);
    expect(screen.getByLabelText(/Observación/)).toHaveValue('Suave');
    expect(screen.getByRole('radio', { name: '4' })).toBeChecked();
  });

  it('reports a rejected write', async () => {
    stubs.submitResponse.mockRejectedValue(new Error('denied'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText(/Duración \(minutos\)/);
    await user.selectOptions(screen.getByLabelText('Atleta'), 'player-1');
    await user.click(screen.getByRole('radio', { name: '7' }));
    await user.type(screen.getByLabelText(/Duración \(minutos\)/), '90');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar la respuesta. Intentá nuevamente.',
    );
  });
});
