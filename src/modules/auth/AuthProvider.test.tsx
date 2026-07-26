import { act, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '@/shared/api/database.types';
import type { AuthGateway } from './authGateway';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './useAuth';

interface Deferred<T> {
  promise: Promise<T>;
  resolve(value: T): void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function user(id: string): User {
  return { id, email: `${id}@example.com` } as User;
}

function createClient(options: {
  getUser: () => Promise<{ data: { user: User | null }; error: Error | null }>;
  onAuthStateChange?: (notifySignedIn: (userId?: string) => void) => void;
  signInWithPassword?: () => Promise<{ error: Error | null }>;
  signOut?: () => Promise<{ error: Error | null }>;
}) {
  return {
    auth: {
      getUser: options.getUser,
      onAuthStateChange: (
        callback: (event: string, session: { user: User } | null) => void,
      ) => {
        options.onAuthStateChange?.((userId = 'user-a') =>
          callback('SIGNED_IN', { user: user(userId) }),
        );
        return {
          data: { subscription: { unsubscribe: vi.fn() } },
        };
      },
      signInWithPassword:
        options.signInWithPassword ?? vi.fn(async () => ({ error: null })),
      signOut: options.signOut ?? (async () => ({ error: null })),
    },
  } as unknown as SupabaseClient<Database>;
}

function createGateway(memberships: AuthGateway['getActiveMemberships']): AuthGateway {
  return {
    getProfile: async (id) => ({ id, displayName: id }),
    getActiveMemberships: memberships,
  };
}

function Harness({ onValue }: { onValue: (value: ReturnType<typeof useAuth>) => void }) {
  onValue(useAuth());
  return null;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('AuthProvider', () => {
  it('ignores a repeated signed-in event for the active user', async () => {
    vi.useFakeTimers();
    let notifySignedIn: (userId?: string) => void = () => {};
    const getActiveMemberships = vi.fn(async () => [
      {
        id: 'membership-a',
        organizationId: 'org-a',
        organizationName: 'Org A',
        roles: ['owner'] as const,
      },
    ]);
    const client = createClient({
      getUser: async () => ({
        data: { user: user('user-a') },
        error: null,
      }),
      onAuthStateChange: (notify) => {
        notifySignedIn = notify;
      },
    });
    const queryClient = new QueryClient();

    const view = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider
          client={client}
          gateway={createGateway(getActiveMemberships)}
        >
          <Harness onValue={() => {}} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(getActiveMemberships).toHaveBeenCalledTimes(1);

    await act(async () => {
      notifySignedIn('user-a');
      await vi.runAllTimersAsync();
    });

    expect(getActiveMemberships).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('serializes sign-in reloads and retries one transient session bootstrap failure', async () => {
    vi.useFakeTimers();
    let notifySignedIn = () => {};
    const getUser = vi.fn(async () => ({
      data: { user: user('user-a') },
      error: null,
    }));
    const signInWithPassword = vi.fn(async () => {
      notifySignedIn();
      return { error: null };
    });
    const client = createClient({
      getUser,
      onAuthStateChange: (notify) => {
        notifySignedIn = notify;
      },
      signInWithPassword,
    });
    const getActiveMemberships = vi
      .fn()
      .mockRejectedValueOnce(new Error('transient unauthorized response'))
      .mockResolvedValueOnce([
        {
          id: 'membership-a',
          organizationId: 'org-a',
          organizationName: 'Org A',
          roles: ['owner'],
        },
      ]);
    const gateway = createGateway(getActiveMemberships);
    const queryClient = new QueryClient();
    let auth!: ReturnType<typeof useAuth>;

    const view = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={client} gateway={gateway}>
          <Harness onValue={(value) => { auth = value; }} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await act(async () => {
      await auth.signIn('user-a@example.com', 'correct-password');
    });

    expect(getUser).not.toHaveBeenCalled();

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(signInWithPassword).toHaveBeenCalledTimes(1);
    expect(getActiveMemberships).toHaveBeenCalledTimes(2);
    expect(auth.session).toMatchObject({
      status: 'active',
      userId: 'user-a',
      activeOrganizationId: 'org-a',
    });
    view.unmount();
  });

  it('keeps a signed-out session when a reload started before logout resolves', async () => {
    vi.useFakeTimers();
    const staleUser = deferred<{ data: { user: User | null }; error: Error | null }>();
    const client = createClient({ getUser: () => staleUser.promise });
    const gateway = createGateway(async () => [
      {
        id: 'membership-a',
        organizationId: 'org-a',
        organizationName: 'Org A',
        roles: ['owner'],
      },
    ]);
    const queryClient = new QueryClient();
    let auth!: ReturnType<typeof useAuth>;

    const view = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={client} gateway={gateway}>
          <Harness onValue={(value) => { auth = value; }} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    let reload!: Promise<void>;
    await act(async () => {
      reload = auth.reloadSession();
      await auth.signOut();
    });
    await act(async () => {
      staleUser.resolve({ data: { user: user('user-a') }, error: null });
      await reload;
    });

    expect(auth.session).toEqual({ status: 'signed-out' });
    view.unmount();
  });

  it('keeps the newer active user when an older membership-pending reload finishes later', async () => {
    vi.useFakeTimers();
    const pendingMemberships = deferred<Awaited<ReturnType<AuthGateway['getActiveMemberships']>>>();
    const client = createClient({
      getUser: vi
        .fn()
        .mockResolvedValueOnce({ data: { user: user('user-a') }, error: null })
        .mockResolvedValue({ data: { user: user('user-b') }, error: null }),
    });
    const gateway = createGateway(
      vi
        .fn()
        .mockReturnValueOnce(pendingMemberships.promise)
        .mockResolvedValueOnce([
          {
            id: 'membership-b',
            organizationId: 'org-b',
            organizationName: 'Org B',
            roles: ['coach'],
          },
        ]),
    );
    const queryClient = new QueryClient();
    let auth!: ReturnType<typeof useAuth>;
    const view = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={client} gateway={gateway}>
          <Harness onValue={(value) => { auth = value; }} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    let firstReload!: Promise<void>;
    await act(async () => {
      firstReload = auth.reloadSession();
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(gateway.getActiveMemberships).toHaveBeenCalledTimes(1);
    await act(async () => {
      await auth.reloadSession();
    });
    await act(async () => {
      pendingMemberships.resolve([]);
      await firstReload;
    });

    expect(auth.session).toMatchObject({
      status: 'active',
      userId: 'user-b',
      activeOrganizationId: 'org-b',
    });
    view.unmount();
  });

  it('settles a stale loading reload while preserving session and cache after sign-out fails', async () => {
    vi.useFakeTimers();
    const signOutError = new Error('network unavailable');
    const delayedUser = deferred<{ data: { user: User | null }; error: Error | null }>();
    const client = createClient({
      getUser: vi
        .fn()
        .mockResolvedValueOnce({ data: { user: user('user-a') }, error: null })
        .mockReturnValueOnce(delayedUser.promise),
      signOut: async () => ({ error: signOutError }),
    });
    const gateway = createGateway(async () => [
      {
        id: 'membership-a',
        organizationId: 'org-a',
        organizationName: 'Org A',
        roles: ['owner'],
      },
    ]);
    const queryClient = new QueryClient();
    queryClient.setQueryData(['private-data'], 'retained');
    let auth!: ReturnType<typeof useAuth>;
    const view = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={client} gateway={gateway}>
          <Harness onValue={(value) => { auth = value; }} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await act(async () => {
      await auth.reloadSession();
    });
    let reload!: Promise<void>;
    await act(async () => {
      reload = auth.reloadSession();
      await Promise.resolve();
    });
    expect(auth.isLoading).toBe(true);
    await act(async () => {
      await expect(auth.signOut()).rejects.toThrow('Unable to sign out. Please try again.');
    });

    expect(auth.session).toMatchObject({ status: 'active', userId: 'user-a' });
    expect(auth.error?.message).toBe('Unable to sign out. Please try again.');
    expect(auth.isLoading).toBe(false);
    expect(queryClient.getQueryData(['private-data'])).toBe('retained');
    await act(async () => {
      delayedUser.resolve({ data: { user: user('user-a') }, error: null });
      await reload;
    });
    view.unmount();
  });
});
