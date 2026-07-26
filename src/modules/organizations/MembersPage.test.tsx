import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import { MembersPage } from './MembersPage';

const stubs = vi.hoisted(() => ({ listAdminMembers: vi.fn(), from: vi.fn() }));
vi.mock('@/shared/api/supabase', () => ({ getSupabaseBrowserClient: () => ({ from: stubs.from }) }));
vi.mock('./invitationRepository', () => ({
  createInvitationRepository: () => ({ listAdminMembers: stubs.listAdminMembers, inviteMember: vi.fn(), setMembershipRoles: vi.fn() }),
}));

afterEach(cleanup);

function authValue(roles: ('owner' | 'coach')[]): AuthContextValue {
  return {
    session: { status: 'active', userId: 'user-1', email: 'user@example.com', displayName: 'User', activeMembershipId: 'membership-1', activeOrganizationId: 'org-1', activeOrganizationName: 'Org', roles },
    isLoading: false, error: null, signIn: vi.fn(), signOut: vi.fn(), reloadSession: vi.fn(),
  };
}

describe('MembersPage cache isolation', () => {
  it('does not expose cached admin email after owner access is downgraded', async () => {
    let resolveDirectory!: (value: { data: unknown[]; error: null }) => void;
    stubs.listAdminMembers.mockResolvedValueOnce([{ membershipId: 'membership-2', userId: 'user-2', displayName: 'Admin member', email: 'private@example.com', status: 'active', roles: ['coach'] }]);
    stubs.from.mockReturnValue({ select: () => ({ eq: () => new Promise((resolve) => { resolveDirectory = resolve; }) }) });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container, rerender } = render(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue(['owner'])}><MembersPage /></AuthContext.Provider></QueryClientProvider>);

    await screen.findByText('Admin member');
    expect(container.querySelector('.workspace-page')).toBeInTheDocument();
    expect(container.querySelector('.workspace-card')).toBeInTheDocument();
    expect(document.body).toHaveTextContent('private@example.com');
    expect(screen.getByRole('group', { name: 'Roles de Admin member' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar roles de Admin member' })).toBeInTheDocument();
    rerender(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue(['coach'])}><MembersPage /></AuthContext.Provider></QueryClientProvider>);

    expect(document.body).not.toHaveTextContent('private@example.com');
    await waitFor(() => expect(queryClient.getQueryData(['organization', 'org-1', 'members', 'admin'])).toBeUndefined());
    resolveDirectory({ data: [{ user_id: 'user-2', display_name: 'Directory member', active_roles: ['coach'], team_names: [] }], error: null });
    expect(await screen.findByText('Directory member')).toBeInTheDocument();
  });

  it('keeps invitation controls owner-only and replaces directory failures with a safe message', async () => {
    stubs.from.mockReturnValue({ select: () => ({ eq: async () => ({ data: null, error: { message: 'raw database detail' } }) }) });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><AuthContext.Provider value={authValue(['coach'])}><MembersPage /></AuthContext.Provider></QueryClientProvider>);

    expect(screen.queryByRole('heading', { name: 'Invitar miembro' })).not.toBeInTheDocument();
    expect(await screen.findByText('No pudimos cargar los miembros.')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('raw database detail');
  });
});
