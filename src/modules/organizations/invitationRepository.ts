import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import type { OrganizationRole } from './organization.types';

export interface InvitationInput {
  organizationId: string;
  email: string;
  roles: readonly OrganizationRole[];
  teamIds?: readonly string[];
}

export interface InvitationResult {
  invitationId: string;
  status: 'pending' | 'accepted';
}

export interface AdminMember {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  status: Database['public']['Enums']['membership_status'];
  roles: readonly OrganizationRole[];
}

export type InvitationRepositoryErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'conflict'
  | 'validation'
  | 'unexpected';

const safeMessages: Record<InvitationRepositoryErrorCode, string> = {
  unauthenticated: 'Please sign in and try again.',
  forbidden: 'You do not have permission to manage members.',
  conflict: 'A conflicting invitation already exists.',
  validation: 'Check the invitation details and try again.',
  unexpected: 'Member management is temporarily unavailable.',
};

export class InvitationRepositoryError extends Error {
  readonly code: InvitationRepositoryErrorCode;

  constructor(code: InvitationRepositoryErrorCode) {
    super(safeMessages[code]);
    this.name = 'InvitationRepositoryError';
    this.code = code;
  }
}

export interface InvitationRepository {
  inviteMember(input: InvitationInput): Promise<InvitationResult>;
  listAdminMembers(organizationId: string): Promise<AdminMember[]>;
  setMembershipRoles(
    organizationId: string,
    membershipId: string,
    roles: readonly OrganizationRole[],
  ): Promise<void>;
}

function statusFromFunctionFailure(
  error: unknown,
  response?: Response,
): number | undefined {
  if (response) {
    return response.status;
  }

  if (
    error &&
    typeof error === 'object' &&
    'context' in error &&
    error.context instanceof Response
  ) {
    return error.context.status;
  }

  return undefined;
}

function functionFailure(
  error: unknown,
  response?: Response,
): InvitationRepositoryError {
  switch (statusFromFunctionFailure(error, response)) {
    case 401:
      return new InvitationRepositoryError('unauthenticated');
    case 403:
      return new InvitationRepositoryError('forbidden');
    case 409:
      return new InvitationRepositoryError('conflict');
    case 400:
    case 422:
      return new InvitationRepositoryError('validation');
    default:
      return new InvitationRepositoryError('unexpected');
  }
}

function isInvitationResult(value: unknown): value is InvitationResult {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const result = value as Record<string, unknown>;
  return (
    typeof result.invitationId === 'string' &&
    (result.status === 'pending' || result.status === 'accepted')
  );
}

function isAdminMember(value: unknown): value is AdminMember {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const member = value as Record<string, unknown>;
  return (
    typeof member.membershipId === 'string' &&
    typeof member.userId === 'string' &&
    typeof member.displayName === 'string' &&
    typeof member.email === 'string' &&
    ['invited', 'active', 'suspended', 'left'].includes(
      member.status as string,
    ) &&
    Array.isArray(member.roles)
  );
}

export function createInvitationRepository(
  client: SupabaseClient<Database>,
): InvitationRepository {
  return {
    async inviteMember(input) {
      const { data, error, response } = await client.functions.invoke(
        'invite-member',
        { body: input },
      );

      if (error) {
        throw functionFailure(error, response);
      }

      if (!isInvitationResult(data)) {
        throw new InvitationRepositoryError('unexpected');
      }

      return data;
    },

    async listAdminMembers(organizationId) {
      const { data, error, response } = await client.functions.invoke(
        'list-members-admin',
        { body: { organizationId } },
      );

      if (error) {
        throw functionFailure(error, response);
      }

      if (!Array.isArray(data) || !data.every(isAdminMember)) {
        throw new InvitationRepositoryError('unexpected');
      }

      return data;
    },

    async setMembershipRoles(organizationId, membershipId, roles) {
      const { error } = await client.rpc('set_membership_roles', {
        target_organization_id: organizationId,
        target_membership_id: membershipId,
        assigned_roles: [...roles],
      });

      if (error) {
        throw new InvitationRepositoryError('unexpected');
      }
    },
  };
}
