import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { useAuth } from './useAuth';

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { reloadSession } = useAuth();
  const [hasRecoveryError, setHasRecoveryError] = useState(false);
  const invitationCode = searchParams.get('code');

  useEffect(() => {
    const code = invitationCode ?? '';
    if (!code) return;

    let isCurrent = true;
    async function acceptInvitation() {
      const supabase = getSupabaseBrowserClient();
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;

      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) throw userError ?? new Error('No authenticated user.');

      const { error: invitationError } = await supabase.rpc('accept_invitation');
      if (invitationError) throw invitationError;

      await reloadSession();
      if (isCurrent) navigate('/account/setup', { replace: true });
    }

    void acceptInvitation().catch(() => {
      if (isCurrent) setHasRecoveryError(true);
    });

    return () => {
      isCurrent = false;
    };
  }, [invitationCode, navigate, reloadSession]);

  if (!invitationCode || hasRecoveryError) {
    return (
      <main>
        <p>This invitation link cannot be used. Please sign in to continue.</p>
        <Link to="/login">Return to sign in</Link>
      </main>
    );
  }

  return <main><p>Completing your invitation…</p></main>;
}
