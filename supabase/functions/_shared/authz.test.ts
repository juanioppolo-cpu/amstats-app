import { describe, expect, it } from 'vitest';
import {
  AuthorizationError,
  InvitationValidationError,
  assertOwnerMembership,
  assertTeamsBelongToOrganization,
  normalizeInvitationInput,
} from './authz';

const organizationId = '10000000-0000-4000-8000-000000000001';
const teamId = '30000000-0000-4000-8000-000000000001';

describe('assertOwnerMembership', () => {
  it('rejects a caller without an active owner role', async () => {
    const gateway = {
      findActiveRoles: async () => ['coach'],
    };

    await expect(
      assertOwnerMembership(gateway, 'user-1', organizationId),
    ).rejects.toEqual(
      expect.objectContaining<Partial<AuthorizationError>>({
        message: 'Owner membership required',
      }),
    );
  });

  it('accepts a caller whose current active membership includes owner', async () => {
    const gateway = {
      findActiveRoles: async () => ['coach', 'owner'],
    };

    await expect(
      assertOwnerMembership(gateway, 'user-1', organizationId),
    ).resolves.toBeUndefined();
  });

  it('fails closed when the current membership lookup fails', async () => {
    const gateway = {
      findActiveRoles: async () => {
        throw new Error('database details');
      },
    };

    await expect(
      assertOwnerMembership(gateway, 'user-1', organizationId),
    ).rejects.toEqual(
      expect.objectContaining<Partial<AuthorizationError>>({
        message: 'Owner membership required',
      }),
    );
  });
});

describe('normalizeInvitationInput', () => {
  it('normalizes email whitespace and casing without changing valid identifiers', () => {
    expect(
      normalizeInvitationInput({
        organizationId,
        email: '  MEMBER@Example.COM ',
        roles: ['coach', 'analyst'],
        teamIds: [teamId],
      }),
    ).toEqual({
      organizationId,
      email: 'member@example.com',
      roles: ['coach', 'analyst'],
      teamIds: [teamId],
    });
  });

  it.each([
    ['an invalid organization id', { organizationId: 'org-1', email: 'member@example.com', roles: ['coach'] }],
    ['an invalid email', { organizationId, email: 'not-an-email', roles: ['coach'] }],
    ['an empty role list', { organizationId, email: 'member@example.com', roles: [] }],
    ['an unsupported role', { organizationId, email: 'member@example.com', roles: ['admin'] }],
    ['duplicate roles', { organizationId, email: 'member@example.com', roles: ['coach', 'coach'] }],
    ['an invalid team id', { organizationId, email: 'member@example.com', roles: ['coach'], teamIds: ['team-1'] }],
    ['duplicate team ids', { organizationId, email: 'member@example.com', roles: ['coach'], teamIds: [teamId, teamId] }],
  ])('rejects %s', (_caseName, input) => {
    expect(() => normalizeInvitationInput(input)).toThrow(
      InvitationValidationError,
    );
  });
});

describe('assertTeamsBelongToOrganization', () => {
  it('rejects a team from another organization', async () => {
    const gateway = {
      findTeamOrganizationIds: async () => [
        '10000000-0000-4000-8000-000000000002',
      ],
    };

    await expect(
      assertTeamsBelongToOrganization(gateway, organizationId, [teamId]),
    ).rejects.toEqual(
      expect.objectContaining<Partial<InvitationValidationError>>({
        message: 'Every team must belong to the organization',
      }),
    );
  });

  it('rejects a missing team without revealing whether it exists', async () => {
    const gateway = {
      findTeamOrganizationIds: async () => [],
    };

    await expect(
      assertTeamsBelongToOrganization(gateway, organizationId, [teamId]),
    ).rejects.toEqual(
      expect.objectContaining<Partial<InvitationValidationError>>({
        message: 'Every team must belong to the organization',
      }),
    );
  });
});
