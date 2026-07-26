import { describe, expect, it } from 'vitest';
import {
  AdminMemberListingError,
  loadAdminMemberData,
  type AdminMemberDataGateway,
} from './adminMembers';

const organizationId = '10000000-0000-4000-8000-000000000001';

describe('loadAdminMemberData', () => {
  it('loads more than 1000 memberships deterministically and chunks details', async () => {
    const memberships = Array.from({ length: 1001 }, (_, index) => ({
      id: `membership-${String(index).padStart(4, '0')}`,
      userId: `user-${String(index).padStart(4, '0')}`,
      status: 'active' as const,
    }));
    const ranges: Array<[number, number]> = [];
    const roleChunks: number[] = [];
    const profileChunks: number[] = [];
    const gateway: AdminMemberDataGateway = {
      listMemberships: async (_org, from, to) => {
        ranges.push([from, to]);
        return memberships.slice(from, to + 1);
      },
      listRoles: async (_org, membershipIds) => {
        roleChunks.push(membershipIds.length);
        return membershipIds.map((membershipId) => ({
          membershipId,
          role: 'coach' as const,
        }));
      },
      listProfiles: async (userIds) => {
        profileChunks.push(userIds.length);
        return userIds.map((userId) => ({
          userId,
          displayName: userId,
        }));
      },
    };

    const result = await loadAdminMemberData(gateway, organizationId, {
      pageSize: 1000,
      maxPages: 3,
      chunkSize: 500,
    });

    expect(result.memberships).toHaveLength(1001);
    expect(result.roles).toHaveLength(1001);
    expect(result.profiles).toHaveLength(1001);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    expect(roleChunks).toEqual([500, 500, 1]);
    expect(profileChunks).toEqual([500, 500, 1]);
  });

  it('throws instead of returning a truncated list at the page limit', async () => {
    let detailCalls = 0;
    const gateway: AdminMemberDataGateway = {
      listMemberships: async (_org, from) =>
        Array.from({ length: 2 }, (_, index) => ({
          id: `membership-${from + index}`,
          userId: `user-${from + index}`,
          status: 'active' as const,
        })),
      listRoles: async () => {
        detailCalls += 1;
        return [];
      },
      listProfiles: async () => {
        detailCalls += 1;
        return [];
      },
    };

    await expect(
      loadAdminMemberData(gateway, organizationId, {
        pageSize: 2,
        maxPages: 2,
        chunkSize: 2,
      }),
    ).rejects.toBeInstanceOf(AdminMemberListingError);
    expect(detailCalls).toBe(0);
  });
});
