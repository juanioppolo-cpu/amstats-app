import type { OrganizationRole } from '@/modules/auth/auth.types';

export type Capability =
  | 'organization.read'
  | 'organization.update'
  | 'members.manage'
  | 'directory.read-limited'
  | 'roster.read-all'
  | 'roster.read-self'
  | 'roster.manage'
  | 'audit.read'
  | 'forms.manage'
  | 'data-entry.access'
  | 'wellness.read'
  | 'wellness.write'
  | 'wellness.read-self'
  | 'wellness.write-self'
  | 'nutrition.read'
  | 'nutrition.write'
  | 'medical.read'
  | 'medical.write'
  | 'physical.read'
  | 'physical.write'
  | 'physical.read-self'
  | 'attendance.read'
  | 'attendance.write'
  | 'attendance.read-self';

const capabilitiesByRole: Readonly<Record<OrganizationRole, readonly Capability[]>> = {
  owner: [
    'organization.read',
    'data-entry.access',
    'organization.update',
    'members.manage',
    'directory.read-limited',
    'roster.read-all',
    'roster.manage',
    'audit.read',
    'forms.manage',
    'wellness.read',
    'wellness.write',
    'nutrition.read',
    'nutrition.write',
    'medical.read',
    'medical.write',
    'physical.read',
    'physical.write',
    'attendance.read',
    'attendance.write',
  ],
  coach: [
    'organization.read',
    'data-entry.access',
    'directory.read-limited',
    'roster.read-all',
    'roster.manage',
    'wellness.read',
    'physical.read',
    'physical.write',
    'attendance.read',
    'attendance.write',
  ],
  medical: [
    'organization.read',
    'data-entry.access',
    'directory.read-limited',
    'roster.read-all',
    'wellness.read',
    'medical.read',
    'medical.write',
    'physical.read',
  ],
  nutritionist: [
    'organization.read',
    'data-entry.access',
    'directory.read-limited',
    'roster.read-all',
    'wellness.read',
    'nutrition.read',
    'nutrition.write',
  ],
  analyst: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
    'wellness.read',
    'physical.read',
    'attendance.read',
  ],
  player: [
    'organization.read',
    'roster.read-self',
    'wellness.read-self',
    'wellness.write-self',
    'physical.read-self',
    'attendance.read-self',
  ],
};

export function can(
  roles: readonly OrganizationRole[],
  capability: Capability,
): boolean {
  return roles.some((role) => capabilitiesByRole[role].includes(capability));
}
