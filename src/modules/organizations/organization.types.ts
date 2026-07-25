import type { Database } from '@/shared/api/database.types';

export type OrganizationRole =
  Database['public']['Enums']['organization_role'];

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  status: Database['public']['Enums']['organization_status'];
}

export interface ActiveMembership {
  id: string;
  organizationId: string;
  organizationName: string;
  roles: OrganizationRole[];
}

export class RepositoryError extends Error {
  readonly code: string;

  constructor(
    operation: string,
    error: { code: string; message: string },
  ) {
    super(`${operation}: ${error.message}`);
    this.name = 'RepositoryError';
    this.code = error.code;
  }
}
