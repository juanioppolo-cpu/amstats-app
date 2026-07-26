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
const sessionBootstrapRetryDelayMs = 150;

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
  const sessionEpoch = useRef(0);
  const reloadTimer = useRef<number | null>(null);
  const [session, setSession] = useState<AppSession>(signedOutSession);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const reloadSession = useCallback(async () => {
    const epoch = ++sessionEpoch.current;
    const isCurrent = () => sessionEpoch.current === epoch;
    if (isCurrent()) {
      setIsLoading(true);
      setError(null);
    }

    const { data, error: userError } = await supabase.auth.getUser();
    if (!isCurrent()) return;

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
      let appSession: AppSession;
      try {
        appSession = await loadAppSession(authGateway, user);
      } catch {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, sessionBootstrapRetryDelayMs);
        });
        if (!isCurrent()) return;
        appSession = await loadAppSession(authGateway, user);
      }

      if (isCurrent()) {
        setSession(appSession);
      }
    } catch (loadError) {
      if (isCurrent()) {
        setSession(signedOutSession);
        setError(
          loadError instanceof Error
            ? loadError
            : new Error('Unable to load the application session.'),
        );
      }
    } finally {
      if (isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [authGateway, queryClient, supabase]);

  const scheduleReload = useCallback(() => {
    if (reloadTimer.current !== null) {
      window.clearTimeout(reloadTimer.current);
    }

    reloadTimer.current = window.setTimeout(() => {
      reloadTimer.current = null;
      void reloadSession();
    }, 0);
  }, [reloadSession]);

  useEffect(() => {
    scheduleReload();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, authSession) => {
      const eventUserId = authSession?.user.id ?? null;
      const sameActiveUser =
        eventUserId !== null && activeUserId.current === eventUserId;

      if (
        sameActiveUser &&
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')
      ) {
        return;
      }

      scheduleReload();
    });

    return () => {
      sessionEpoch.current += 1;
      if (reloadTimer.current !== null) {
        window.clearTimeout(reloadTimer.current);
        reloadTimer.current = null;
      }
      subscription.unsubscribe();
    };
  }, [scheduleReload, supabase]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        throw signInError;
      }
    },
    [supabase],
  );

  const signOut = useCallback(async () => {
    const epoch = ++sessionEpoch.current;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      const safeError = new Error('Unable to sign out. Please try again.');
      if (sessionEpoch.current === epoch) {
        setError(safeError);
        setIsLoading(false);
      }
      throw safeError;
    }

    if (sessionEpoch.current === epoch) {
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
