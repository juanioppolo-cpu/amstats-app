import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './useAuth';

export function MembershipPendingPage() {
  const navigate = useNavigate();
  const { error, isLoading, session, signOut } = useAuth();

  async function handleSignOut() {
    try {
      await signOut();
    } catch {
      // AuthProvider exposes a safe message through the shared context.
    }
  }

  useEffect(() => {
    if (!isLoading && session.status === 'signed-out') {
      navigate('/login', { replace: true });
    }
    if (!isLoading && session.status === 'active') {
      navigate('/', { replace: true });
    }
  }, [isLoading, navigate, session.status]);

  if (isLoading || session.status === 'signed-out') {
    return <main><p>Checking your membership…</p></main>;
  }

  if (session.status === 'active') return null;

  return (
    <main>
      <h1>Membership pending</h1>
      <p>Your account ({session.email}) is waiting for an active organization membership.</p>
      {error && <p role="alert">{error.message}</p>}
      <button type="button" onClick={() => void handleSignOut()}>Sign out</button>
    </main>
  );
}
