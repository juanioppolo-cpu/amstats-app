import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import { RosterAdminPage } from './RosterAdminPage';

const stubs = vi.hoisted(() => ({ listPlayers: vi.fn(), listTeams: vi.fn(), assignPlayer: vi.fn() }));
vi.mock('@/shared/api/supabase', () => ({ getSupabaseBrowserClient: () => ({}) }));
vi.mock('./rosterRepository', () => ({
  createRosterRepository: () => ({
    listPlayers: stubs.listPlayers, listTeams: stubs.listTeams, assignPlayer: stubs.assignPlayer,
    createPlayer: vi.fn(), updatePlayer: vi.fn(), archivePlayer: vi.fn(), createTeam: vi.fn(),
  }),
}));

function authValue(organizationId: string): AuthContextValue {
  return { session: { status: 'active', userId: 'user-1', email: 'user@example.com', displayName: 'User', activeMembershipId: 'membership-1', activeOrganizationId: organizationId, activeOrganizationName: 'Org', roles: ['owner'] }, isLoading: false, error: null, signIn: vi.fn(), signOut: vi.fn(), reloadSession: vi.fn() };
}

describe('RosterAdminPage mutation snapshots', () => {
  it('keeps the original tenant and selections when assignment is pending', async () => {
    const user = userEvent.setup();
    let resolveAssignment!: () => void;
    stubs.listPlayers.mockResolvedValue([{ id: 'player-a', organizationId: 'org-1', fullName: 'Player A', dateOfBirth: null, sport: 'rugby', position: null, active: true }]);
    stubs.listTeams.mockResolvedValue([{ id: 'team-a', organizationId: 'org-1', name: 'Team A', sport: 'rugby', category: null, active: true }]);
    stubs.assignPlayer.mockReturnValue(new Promise<void>((resolve) => { resolveAssignment = resolve; }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { container, rerender } = render(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue('org-1')}><RosterAdminPage /></AuthContext.Provider></QueryClientProvider>);

    await screen.findByRole('option', { name: 'Player A' });
    expect(container.querySelector('.workspace-page')).toBeInTheDocument();
    expect(container.querySelector('.workspace-card')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Atleta'), 'player-a');
    await user.selectOptions(screen.getByLabelText('Equipo'), 'team-a');
    await user.click(screen.getByRole('button', { name: 'Asignar atleta' }));
    rerender(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue('org-2')}><RosterAdminPage /></AuthContext.Provider></QueryClientProvider>);
    resolveAssignment();

    expect(stubs.assignPlayer).toHaveBeenCalledWith('org-1', 'team-a', 'player-a');
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['organization', 'org-1', 'players', 'all'] }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['organization', 'org-1', 'teams'] });
  });
});
