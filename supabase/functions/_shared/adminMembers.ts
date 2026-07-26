import type { OrganizationRole } from './authz.ts';

export interface AdminMembershipRow {
  id: string;
  userId: string;
  status: 'invited' | 'active' | 'suspended' | 'left';
}

export interface AdminRoleRow {
  membershipId: string;
  role: OrganizationRole;
}

export interface AdminProfileRow {
  userId: string;
  displayName: string;
}

export interface AdminMemberDataGateway {
  listMemberships(
    organizationId: string,
    from: number,
    to: number,
  ): Promise<readonly AdminMembershipRow[]>;
  listRoles(
    organizationId: string,
    membershipIds: readonly string[],
  ): Promise<readonly AdminRoleRow[]>;
  listProfiles(
    userIds: readonly string[],
  ): Promise<readonly AdminProfileRow[]>;
}

export class AdminMemberListingError extends Error {
  constructor() {
    super('Admin member listing failed');
    this.name = 'AdminMemberListingError';
  }
}

export interface AdminMemberData {
  memberships: AdminMembershipRow[];
  roles: AdminRoleRow[];
  profiles: AdminProfileRow[];
}

export async function loadAdminMemberData(
  gateway: AdminMemberDataGateway,
  organizationId: string,
  options: { pageSize: number; maxPages: number; chunkSize: number } = {
    pageSize: 1000,
    maxPages: 100,
    chunkSize: 500,
  },
): Promise<AdminMemberData> {
  const memberships: AdminMembershipRow[] = [];

  try {
    for (let page = 0; page < options.maxPages; page += 1) {
      const from = page * options.pageSize;
      const rows = await gateway.listMemberships(
        organizationId,
        from,
        from + options.pageSize - 1,
      );
      memberships.push(...rows);
      if (rows.length < options.pageSize) {
        break;
      }
      if (page === options.maxPages - 1) {
        throw new AdminMemberListingError();
      }
    }

    const roles: AdminRoleRow[] = [];
    const profiles: AdminProfileRow[] = [];
    for (
      let offset = 0;
      offset < memberships.length;
      offset += options.chunkSize
    ) {
      const chunk = memberships.slice(offset, offset + options.chunkSize);
      const [chunkRoles, chunkProfiles] = await Promise.all([
        gateway.listRoles(
          organizationId,
          chunk.map((membership) => membership.id),
        ),
        gateway.listProfiles(
          chunk.map((membership) => membership.userId),
        ),
      ]);
      roles.push(...chunkRoles);
      profiles.push(...chunkProfiles);
    }

    return { memberships, roles, profiles };
  } catch (error) {
    if (error instanceof AdminMemberListingError) {
      throw error;
    }
    throw new AdminMemberListingError();
  }
}
