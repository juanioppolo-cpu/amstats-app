import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { Database } from '@/shared/api/database.types';
import { createAuthGateway, type AuthGateway } from './authGateway';
import { loadAppSession } from './authSession';
import type { AppSession } from './auth.types';
import { AuthContext } from './authContext';

interface AuthProviderProps extends PropsWithChildren {
  client?: SupabaseClient<Database>;
  gateway?: AuthGateway;
}

const signedOutSession: AppSession = { status: 'signed-out' };

export function AuthProvider({ children, client, gateway }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const supabase = useMemo(
    () => client ?? getSupabaseBrowserClient(),
    [client],
  );
  const authGateway = useMemo(
    () => gateway ?? createAuthGateway(supabase),
    [gateway, supabase],
  );
  const activeUserId = useRef<string | null>(null);
  const [session, setSession] = useState<AppSession>(signedOutSession);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const reloadSession = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const { data, error: userError } = await supabase.auth.getUser();
    const user = data.user;
    if (userError || !user) {
      queryClient.clear();
      activeUserId.current = null;
      setSession(signedOutSession);
      setIsLoading(false);
      return;
    }

    if (activeUserId.current !== null && activeUserId.current !== user.id) {
      queryClient.clear();
    }
    activeUserId.current = user.id;

    try {
      setSession(await loadAppSession(authGateway, user));
    } catch (loadError) {
      setSession(signedOutSession);
      setError(
        loadError instanceof Error
          ? loadError
          : new Error('Unable to load the application session.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [authGateway, queryClient, supabase]);

  useEffect(() => {
    const loadSessionTimeout = window.setTimeout(() => {
      void reloadSession();
    }, 0);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void reloadSession();
    });

    return () => {
      window.clearTimeout(loadSessionTimeout);
      subscription.unsubscribe();
    };
  }, [reloadSession, supabase]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        throw signInError;
      }
      await reloadSession();
    },
    [reloadSession, supabase],
  );

  const signOut = useCallback(async () => {
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }
    } finally {
      activeUserId.current = null;
      queryClient.clear();
      setError(null);
      setSession(signedOutSession);
      setIsLoading(false);
    }
  }, [queryClient, supabase]);

  return (
    <AuthContext.Provider
      value={{ session, isLoading, error, signIn, signOut, reloadSession }}
    >
      {children}
    </AuthContext.Provider>
  );
}
