import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/modules/auth/useAuth';

export function RequireMembership() {
  const { isLoading, session } = useAuth();

  if (isLoading) {
    return <main><p>Checking your membership…</p></main>;
  }

  if (session.status === 'signed-out') {
    return <Navigate to="/login" replace />;
  }

  if (session.status === 'membership-pending') {
    return <Navigate to="/membership-pending" replace />;
  }

  return <Outlet />;
}
