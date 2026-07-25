import { Navigate, Outlet } from 'react-router-dom';
import { can, type Capability } from '@/modules/authorization/capabilities';
import { useAuth } from '@/modules/auth/useAuth';
import { ForbiddenPage } from './ForbiddenPage';

interface RequireCapabilityProps {
  capability: Capability;
}

export function RequireCapability({ capability }: RequireCapabilityProps) {
  const { session } = useAuth();

  if (session.status !== 'active') {
    return <Navigate to="/login" replace />;
  }

  return can(session.roles, capability) ? <Outlet /> : <ForbiddenPage />;
}
