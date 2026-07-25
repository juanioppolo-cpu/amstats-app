import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import {
  RepositoryError,
  type ActiveMembership,
  type OrganizationRole,
  type OrganizationSummary,
} from './organization.types';

export interface OrganizationRepository {
  getOrganization(organizationId: string): Promise<OrganizationSummary>;
  getActiveMemberships(userId: string): Promise<ActiveMembership[]>;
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

    async getActiveMemberships(userId) {
      const { data: memberships, error: membershipsError } = await client
        .from('organization_memberships')
        .select('id, organization_id')
        .eq('user_id', userId)
        .eq('status', 'active');

      if (membershipsError) {
        throw new RepositoryError('get active memberships', membershipsError);
      }

      const activeMemberships = await Promise.all(
        memberships.map(async (membership) => {
          const [organizationResult, rolesResult] = await Promise.all([
            client
              .from('organizations')
              .select('name')
              .eq('id', membership.organization_id)
              .single(),
            client
              .from('membership_roles')
              .select('role')
              .eq('organization_id', membership.organization_id)
              .eq('membership_id', membership.id),
          ]);

          if (organizationResult.error) {
            throw new RepositoryError(
              'get membership organization',
              organizationResult.error,
            );
          }

          if (rolesResult.error) {
            throw new RepositoryError('get membership roles', rolesResult.error);
          }

          return {
            id: membership.id,
            organizationId: membership.organization_id,
            organizationName: organizationResult.data.name,
            roles: rolesResult.data.map(({ role }) => role as OrganizationRole),
          };
        }),
      );

      return activeMemberships.sort((left, right) =>
        left.organizationName.localeCompare(right.organizationName),
      );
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
