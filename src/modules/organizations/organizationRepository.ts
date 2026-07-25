import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import {
  RepositoryError,
  type ActiveMembership,
  type OrganizationSummary,
} from './organization.types';

export interface OrganizationRepository {
  getOrganization(organizationId: string): Promise<OrganizationSummary>;
  getActiveMemberships(): Promise<ActiveMembership[]>;
  updateOrganization(
    organization: Pick<OrganizationSummary, 'id' | 'name' | 'slug'>,
  ): Promise<OrganizationSummary>;
}

function organizationSummary(
  row: Pick<
    Database['public']['Tables']['organizations']['Row'],
    'id' | 'name' | 'slug' | 'status'
  >,
): OrganizationSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
  };
}

export function createOrganizationRepository(
  client: SupabaseClient<Database>,
): OrganizationRepository {
  return {
    async getOrganization(organizationId) {
      const { data, error } = await client
        .from('organizations')
        .select('id, name, slug, status')
        .eq('id', organizationId)
        .single();

      if (error) {
        throw new RepositoryError('get organization', error);
      }

      return organizationSummary(data);
    },

    async getActiveMemberships() {
      const { data, error } = await client.rpc('get_my_active_memberships');

      if (error) {
        throw new RepositoryError('get active memberships', error);
      }

      return data.map((membership) => ({
        id: membership.id,
        organizationId: membership.organization_id,
        organizationName: membership.organization_name,
        roles: membership.roles,
      }));
    },

    async updateOrganization(organization) {
      const { data, error } = await client.rpc('update_organization', {
        target_organization_id: organization.id,
        organization_name: organization.name,
        organization_slug: organization.slug,
      });

      if (error) {
        throw new RepositoryError('update organization', error);
      }

      return organizationSummary(data);
    },
  };
}
