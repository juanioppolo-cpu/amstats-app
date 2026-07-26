import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/modules/auth/useAuth';

export function RequireSignedOut() {
  const { isLoading, session } = useAuth();

  if (isLoading) {
    return <main><p>Checking your session…</p></main>;
  }

  if (session.status === 'active') {
    return <Navigate to="/" replace />;
  }

  if (session.status === 'membership-pending') {
    return <Navigate to="/membership-pending" replace />;
  }

  return <Outlet />;
}
