import { describe, expect, it } from 'vitest';
import { can, type Capability } from './capabilities';
import type { OrganizationRole } from '@/modules/auth/auth.types';

const allRoles = [
  'owner',
  'coach',
  'medical',
  'nutritionist',
  'analyst',
  'player',
] as const satisfies readonly OrganizationRole[];

const expected: Record<Capability, readonly OrganizationRole[]> = {
  'organization.read': ['owner', 'coach', 'medical', 'nutritionist', 'analyst', 'player'],
  'organization.update': ['owner'],
  'members.manage': ['owner'],
  'directory.read-limited': ['owner', 'coach', 'medical', 'nutritionist', 'analyst'],
  'roster.read-all': ['owner', 'coach', 'medical', 'nutritionist', 'analyst'],
  'roster.read-self': ['player'],
  'roster.manage': ['owner', 'coach'],
  'audit.read': ['owner'],
};

describe('pilot capabilities', () => {
  for (const [capability, roles] of Object.entries(expected)) {
    it(`${capability} matches the approved role matrix`, () => {
      for (const role of allRoles) {
        expect(can([role], capability as Capability)).toBe(roles.includes(role));
      }
    });
  }

  it('unions capabilities for multi-role memberships', () => {
    expect(can(['medical', 'coach'], 'roster.manage')).toBe(true);
  });
});
