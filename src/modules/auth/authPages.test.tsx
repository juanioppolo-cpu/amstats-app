import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthCallbackPage } from './AuthCallbackPage';
import { AuthContext, type AuthContextValue } from './authContext';
import { AccountSetupPage } from './AccountSetupPage';
import { LoginPage } from './LoginPage';

const supabase = vi.hoisted(() => ({
  auth: {
    exchangeCodeForSession: vi.fn(),
    getUser: vi.fn(),
    updateUser: vi.fn(),
  },
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/shared/api/supabase', () => ({
  getSupabaseBrowserClient: () => supabase,
}));

function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: { status: 'active', userId: 'user-1', email: 'user@example.com', displayName: 'User', activeMembershipId: 'membership-1', activeOrganizationId: 'org-1', activeOrganizationName: 'Org', roles: ['owner'] },
    isLoading: false,
    error: null,
    signIn: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    reloadSession: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('auth pages', () => {
  it('accepts one invitation operation for a PKCE code in StrictMode', async () => {
    supabase.auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
    supabase.rpc.mockResolvedValue({ error: null });
    const value = authValue();

    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/auth/callback?code=pkce-code']}>
          <AuthContext.Provider value={value}>
            <AuthCallbackPage />
          </AuthContext.Provider>
        </MemoryRouter>
      </StrictMode>,
    );

    await waitFor(() => expect(value.reloadSession).toHaveBeenCalledTimes(1));
    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it('completes a successful login without showing the credentials error', async () => {
    const user = userEvent.setup();
    const value = authValue();
    render(
      <AuthContext.Provider value={value}>
        <LoginPage />
      </AuthContext.Provider>,
    );

    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'a password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(value.signIn).toHaveBeenCalledWith('user@example.com', 'a password'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reloads and navigates after a successful account setup submission', async () => {
    const user = userEvent.setup();
    const profileUpdate = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
    supabase.auth.updateUser.mockResolvedValue({ error: null });
    supabase.from.mockReturnValue({ update: profileUpdate });
    const value = authValue();

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthContext.Provider value={value}>
          <MemoryRouter initialEntries={['/account/setup']}>
            <Routes>
              <Route path="/account/setup" element={<AccountSetupPage />} />
              <Route path="/" element={<p>Home</p>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>,
    );

    await user.clear(screen.getByLabelText('Display name'));
    await user.type(screen.getByLabelText('Display name'), 'Updated User');
    await user.type(screen.getByLabelText('New password'), 'long-enough-password');
    await user.click(screen.getByRole('button', { name: 'Save account' }));

    await waitFor(() => expect(value.reloadSession).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Home')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
