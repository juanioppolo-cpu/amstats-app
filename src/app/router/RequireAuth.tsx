import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/modules/auth/useAuth';

export function RequireAuth() {
  const { isLoading, session } = useAuth();

  if (isLoading) {
    return <main><p>Checking your session…</p></main>;
  }

  if (session.status === 'signed-out') {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
