import type { OrganizationRole } from '@/modules/auth/auth.types';

export type Capability =
  | 'organization.read'
  | 'organization.update'
  | 'members.manage'
  | 'directory.read-limited'
  | 'roster.read-all'
  | 'roster.read-self'
  | 'roster.manage'
  | 'audit.read';

const capabilitiesByRole: Readonly<Record<OrganizationRole, readonly Capability[]>> = {
  owner: [
    'organization.read',
    'organization.update',
    'members.manage',
    'directory.read-limited',
    'roster.read-all',
    'roster.manage',
    'audit.read',
  ],
  coach: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
    'roster.manage',
  ],
  medical: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
  ],
  nutritionist: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
  ],
  analyst: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
  ],
  player: ['organization.read', 'roster.read-self'],
};

export function can(
  roles: readonly OrganizationRole[],
  capability: Capability,
): boolean {
  return roles.some((role) => capabilitiesByRole[role].includes(capability));
}
