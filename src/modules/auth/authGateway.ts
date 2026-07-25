import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import {
  createOrganizationRepository,
  type OrganizationRepository,
} from '@/modules/organizations/organizationRepository';
import type { ActiveMembership } from '@/modules/organizations/organization.types';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import type { AuthProfile } from './auth.types';

export interface AuthGateway {
  getProfile(userId: string): Promise<AuthProfile>;
  getActiveMemberships(): Promise<
    Array<Omit<ActiveMembership, 'roles'> & { roles: readonly OrganizationRole[] }>
  >;
}

export function createAuthGateway(
  client: SupabaseClient<Database>,
  organizationRepository: Pick<OrganizationRepository, 'getActiveMemberships'> =
    createOrganizationRepository(client),
): AuthGateway {
  return {
    async getProfile(userId) {
      const { data, error } = await client
        .from('profiles')
        .select('id, display_name')
        .eq('id', userId)
        .single();

      if (error) {
        throw new Error('Unable to load the authenticated user profile.');
      }

      return { id: data.id, displayName: data.display_name };
    },

    getActiveMemberships: () => organizationRepository.getActiveMemberships(),
  };
}
