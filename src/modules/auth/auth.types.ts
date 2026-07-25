import type { OrganizationRole } from '@/modules/organizations/organization.types';

export type { OrganizationRole } from '@/modules/organizations/organization.types';

export type AppSession =
  | { status: 'signed-out' }
  | {
      status: 'membership-pending';
      userId: string;
      email: string;
      displayName: string;
    }
  | {
      status: 'active';
      userId: string;
      email: string;
      displayName: string;
      activeMembershipId: string;
      activeOrganizationId: string;
      activeOrganizationName: string;
      roles: OrganizationRole[];
    };

export interface AuthenticatedUser {
  id: string;
  email?: string | null;
}

export interface AuthProfile {
  id: string;
  displayName: string;
}
