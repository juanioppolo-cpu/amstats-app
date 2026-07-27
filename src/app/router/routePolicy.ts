import type { Capability } from '@/modules/authorization/capabilities';

export const routePolicy = {
  '/admin/forms': 'forms.manage',
  '/admin/members': 'members.manage',
  '/admin/organization': 'organization.update',
  '/admin/roster': 'roster.manage',
  '/audit': 'audit.read',
} as const satisfies Record<string, Capability>;
