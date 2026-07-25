import type { AuthGateway } from './authGateway';
import type { AppSession, AuthenticatedUser } from './auth.types';

function stableMembershipOrder(
  left: { organizationName: string; organizationId: string },
  right: { organizationName: string; organizationId: string },
): number {
  return (
    left.organizationName.localeCompare(right.organizationName) ||
    left.organizationId.localeCompare(right.organizationId)
  );
}

export async function loadAppSession(
  gateway: AuthGateway,
  user: AuthenticatedUser,
): Promise<AppSession> {
  const [profile, activeMemberships] = await Promise.all([
    gateway.getProfile(user.id),
    gateway.getActiveMemberships(),
  ]);
  const email = user.email ?? '';

  if (activeMemberships.length === 0) {
    return {
      status: 'membership-pending',
      userId: user.id,
      email,
      displayName: profile.displayName,
    };
  }

  const memberships = [...activeMemberships].sort(stableMembershipOrder);
  if (memberships.length > 1) {
    console.warn(
      'Multiple active memberships found; selecting a stable organization for the pilot.',
    );
  }

  const membership = memberships[0];
  return {
    status: 'active',
    userId: user.id,
    email,
    displayName: profile.displayName,
    activeMembershipId: membership.id,
    activeOrganizationId: membership.organizationId,
    activeOrganizationName: membership.organizationName,
    roles: [...membership.roles],
  };
}
