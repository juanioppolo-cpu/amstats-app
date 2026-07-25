import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { useAuth } from './useAuth';

const invitationOperations = new Map<string, Promise<void>>();

function acceptInvitation(code: string): Promise<void> {
  const existingOperation = invitationOperations.get(code);
  if (existingOperation) return existingOperation;

  const operation = (async () => {
    const supabase = getSupabaseBrowserClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;

    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) throw userError ?? new Error('No authenticated user.');

    const { error: invitationError } = await supabase.rpc('accept_invitation');
    if (invitationError) throw invitationError;
  })();
  invitationOperations.set(code, operation);
  void operation.then(
    () => invitationOperations.delete(code),
    () => invitationOperations.delete(code),
  );
  return operation;
}

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { reloadSession } = useAuth();
  const [failedCode, setFailedCode] = useState<string | null>(null);
  const invitationCode = searchParams.get('code');

  useEffect(() => {
    const code = invitationCode ?? '';
    if (!code) return;

    let isCurrent = true;
    void acceptInvitation(code)
      .then(async () => {
        if (!isCurrent) return;
        await reloadSession();
        if (isCurrent) navigate('/account/setup', { replace: true });
      })
      .catch(() => {
        if (isCurrent) setFailedCode(code);
      });

    return () => {
      isCurrent = false;
    };
  }, [invitationCode, navigate, reloadSession]);

  if (!invitationCode || failedCode === invitationCode) {
    return (
      <main>
        <p>This invitation link cannot be used. Please sign in to continue.</p>
        <Link to="/login">Return to sign in</Link>
      </main>
    );
  }

  return <main><p>Completing your invitation…</p></main>;
}
