import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { RosterPage } from './RosterPage';

const stubs = vi.hoisted(() => ({ listPlayers: vi.fn() }));

vi.mock('@/shared/api/supabase', () => ({ getSupabaseBrowserClient: () => ({}) }));
vi.mock('./rosterRepository', () => ({
  createRosterRepository: () => ({ listPlayers: stubs.listPlayers }),
}));

function authValue(roles: readonly OrganizationRole[]): AuthContextValue {
  return {
    session: { status: 'active', userId: 'user-1', email: 'user@example.com', displayName: 'User', activeMembershipId: 'membership-1', activeOrganizationId: 'org-1', activeOrganizationName: 'Org', roles: [...roles] },
    isLoading: false, error: null, signIn: vi.fn(), signOut: vi.fn(), reloadSession: vi.fn(),
  };
}

describe('RosterPage cache isolation', () => {
  it('does not expose cached all-player data after a downgrade to self access', async () => {
    let resolveSelf!: (value: unknown[]) => void;
    stubs.listPlayers.mockResolvedValueOnce([{ id: 'all-1', organizationId: 'org-1', fullName: 'Privileged athlete', dateOfBirth: null, sport: 'rugby', position: null, active: true }]);
    stubs.listPlayers.mockReturnValueOnce(new Promise((resolve) => { resolveSelf = resolve; }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { rerender } = render(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue(['owner'])}><RosterPage /></AuthContext.Provider></QueryClientProvider>);

    await screen.findByText('Privileged athlete');
    rerender(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue(['player'])}><RosterPage /></AuthContext.Provider></QueryClientProvider>);

    expect(screen.queryByText('Privileged athlete')).not.toBeInTheDocument();
    await waitFor(() => expect(queryClient.getQueryData(['organization', 'org-1', 'players', 'all'])).toBeUndefined());
    resolveSelf([{ id: 'self-1', organizationId: 'org-1', fullName: 'My athlete', dateOfBirth: null, sport: 'hockey', position: null, active: true }]);
    expect(await screen.findByText('My athlete')).toBeInTheDocument();
  });
});
