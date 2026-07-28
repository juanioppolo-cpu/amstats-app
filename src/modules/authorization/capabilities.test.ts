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
  'forms.manage': ['owner'],
  // Exactly the roles holding at least one domain write. Not analyst, which
  // holds only reads. Not player: player-facing capture is phase 3.
  'data-entry.access': ['owner', 'coach', 'medical', 'nutritionist'],
  'wellness.read': ['owner', 'coach', 'medical', 'nutritionist', 'analyst'],
  'wellness.write': ['owner'],
  'wellness.read-self': ['player'],
  'wellness.write-self': ['player'],
  'nutrition.read': ['owner', 'nutritionist'],
  'nutrition.write': ['owner', 'nutritionist'],
  'medical.read': ['owner', 'medical'],
  'medical.write': ['owner', 'medical'],
  'physical.read': ['owner', 'coach', 'medical', 'analyst'],
  'physical.write': ['owner', 'coach'],
  'physical.read-self': ['player'],
  'attendance.read': ['owner', 'coach', 'analyst'],
  'attendance.write': ['owner', 'coach'],
  'attendance.read-self': ['player'],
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
