import type { Capability } from '@/modules/authorization/capabilities';

export const routePolicy = {
  '/admin/forms': 'forms.manage',
  '/data-entry': 'data-entry.access',
  // More specific than the hub's: only a caller who may write attendance can
  // reach the grid at all.
  '/data-entry/attendance': 'attendance.write',
  '/data-entry/form/:definitionKey': 'data-entry.access',
  '/admin/members': 'members.manage',
  '/admin/organization': 'organization.update',
  '/admin/roster': 'roster.manage',
  '/audit': 'audit.read',
} as const satisfies Record<string, Capability>;
