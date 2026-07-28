import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { AttendanceEntryPage } from './AttendanceEntryPage';

const stubs = vi.hoisted(() => ({
  listOrganizationTemplates: vi.fn(),
  listResponsesForTemplate: vi.fn(),
  submitResponseBatch: vi.fn(),
  listPlayers: vi.fn(),
}));

vi.mock('@/shared/api/supabase', () => ({
  getSupabaseBrowserClient: () => ({}),
}));
vi.mock('@/modules/forms/formsRepository', () => ({
  createFormsRepository: () => ({
    listDefinitions: vi.fn(),
    listOrganizationTemplates: stubs.listOrganizationTemplates,
    publishTemplate: vi.fn(),
    retireTemplate: vi.fn(),
    submitResponse: vi.fn(),
    submitResponseBatch: stubs.submitResponseBatch,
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

const activation = {
  id: 'activation-attendance',
  organizationId: 'org-1',
  definitionKey: 'attendance.session',
  definitionVersion: 1,
  domain: 'attendance',
  status: 'published',
  publishedAt: '2026-07-27T00:00:00Z',
};

function player(id: string, fullName: string, active = true) {
  return {
    id,
    organizationId: 'org-1',
    fullName,
    dateOfBirth: null,
    sport: 'rugby',
    position: null,
    active,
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
        <AttendanceEntryPage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // Pin the clock so the default date, and therefore recordedAt, is knowable.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-07-27T15:30:00Z'));
  stubs.listOrganizationTemplates.mockResolvedValue([activation]);
  stubs.listResponsesForTemplate.mockResolvedValue([]);
  stubs.listPlayers.mockResolvedValue([
    player('player-1', 'Ana Díaz'),
    player('player-2', 'Bruno Paz'),
    player('player-3', 'Cora Luz', false),
  ]);
  stubs.submitResponseBatch.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

describe('AttendanceEntryPage', () => {
  it('denies a role without attendance.write', () => {
    renderPage(['analyst']);

    expect(
      screen.getByText('No tenés permisos para registrar asistencia.'),
    ).toBeInTheDocument();
  });

  it('tells the owner to publish the template when none is active', async () => {
    stubs.listOrganizationTemplates.mockResolvedValue([]);

    renderPage(['coach']);

    expect(
      await screen.findByText(
        'Publicá el formulario de asistencia para registrar presencias.',
      ),
    ).toBeInTheDocument();
  });

  it('lists only active athletes', async () => {
    renderPage(['coach']);

    expect(await screen.findByText('Ana Díaz')).toBeInTheDocument();
    expect(screen.getByText('Bruno Paz')).toBeInTheDocument();
    expect(screen.queryByText('Cora Luz')).not.toBeInTheDocument();
  });

  it('preselects what is already recorded for the chosen date', async () => {
    stubs.listResponsesForTemplate.mockResolvedValue([
      {
        id: 'response-1',
        organizationId: 'org-1',
        organizationFormTemplateId: 'activation-attendance',
        domain: 'attendance',
        definitionKey: 'attendance.session',
        definitionVersion: 1,
        playerId: 'player-2',
        submittedByUserId: 'user-1',
        recordedAt: '2026-07-27T00:00:00.000Z',
        answers: { status: 'late' },
      },
    ]);

    renderPage(['coach']);

    await screen.findByText('Bruno Paz');
    const brunoLate = screen
      .getAllByRole('radio')
      .find(
        (radio) =>
          radio.getAttribute('name') === 'attendance-player-2' &&
          radio.getAttribute('value') === 'late',
      );
    expect(brunoLate).toBeChecked();
    expect(stubs.listResponsesForTemplate).toHaveBeenCalledWith(
      'org-1',
      'activation-attendance',
      '2026-07-27T00:00:00.000Z',
    );
  });

  it('sends one batch with only the athletes that were marked', async () => {
    const user = userEvent.setup();
    renderPage(['coach']);

    await screen.findByText('Ana Díaz');
    const anaPresent = screen
      .getAllByRole('radio')
      .find(
        (radio) =>
          radio.getAttribute('name') === 'attendance-player-1' &&
          radio.getAttribute('value') === 'present',
      );
    await user.click(anaPresent!);
    await user.click(screen.getByRole('button', { name: 'Guardar asistencia' }));

    expect(stubs.submitResponseBatch).toHaveBeenCalledWith({
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-attendance',
      recordedAt: '2026-07-27T00:00:00.000Z',
      entries: [{ playerId: 'player-1', answers: { status: 'present' } }],
    });
  });

  it('refuses to save an empty grid', async () => {
    const user = userEvent.setup();
    renderPage(['coach']);

    await screen.findByText('Ana Díaz');
    await user.click(screen.getByRole('button', { name: 'Guardar asistencia' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Marcá al menos un atleta antes de guardar.',
    );
    expect(stubs.submitResponseBatch).not.toHaveBeenCalled();
  });

  it('reports a rejected batch and keeps the selections', async () => {
    const user = userEvent.setup();
    stubs.submitResponseBatch.mockRejectedValue(new Error('denied'));
    renderPage(['coach']);

    await screen.findByText('Ana Díaz');
    const anaAbsent = screen
      .getAllByRole('radio')
      .find(
        (radio) =>
          radio.getAttribute('name') === 'attendance-player-1' &&
          radio.getAttribute('value') === 'absent',
      );
    await user.click(anaAbsent!);
    await user.click(screen.getByRole('button', { name: 'Guardar asistencia' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar la asistencia. Intentá nuevamente.',
    );
    expect(anaAbsent).toBeChecked();
  });
});
