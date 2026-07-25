import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './useAuth';

export function MembershipPendingPage() {
  const navigate = useNavigate();
  const { isLoading, session, signOut } = useAuth();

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
      <button type="button" onClick={() => void signOut()}>Sign out</button>
    </main>
  );
}
