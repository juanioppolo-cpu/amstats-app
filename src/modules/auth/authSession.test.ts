import { describe, expect, it } from 'vitest';
import { loadAppSession } from './authSession';

describe('loadAppSession', () => {
  it('returns membership-pending without an active membership', async () => {
    const gateway = {
      getProfile: async () => ({ id: 'user-1', displayName: 'Test User' }),
      getActiveMemberships: async () => [],
    };

    await expect(
      loadAppSession(gateway, { id: 'user-1', email: 'test@example.com' }),
    ).resolves.toMatchObject({
      status: 'membership-pending',
      userId: 'user-1',
    });
  });

  it('selects the only active organization', async () => {
    const gateway = {
      getProfile: async () => ({ id: 'user-1', displayName: 'Owner' }),
      getActiveMemberships: async () => [
        {
          id: 'membership-1',
          organizationId: 'org-1',
          organizationName: 'Club Uno',
          roles: ['owner'] as const,
        },
      ],
    };

    await expect(
      loadAppSession(gateway, { id: 'user-1', email: 'owner@example.com' }),
    ).resolves.toMatchObject({
      status: 'active',
      activeOrganizationId: 'org-1',
      roles: ['owner'],
    });
  });
});
