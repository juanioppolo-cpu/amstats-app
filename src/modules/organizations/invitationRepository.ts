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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const supportedRoles = new Set<OrganizationRole>([
  'owner',
  'coach',
  'medical',
  'nutritionist',
  'analyst',
  'player',
]);

function validUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function validRoles(
  roles: readonly OrganizationRole[],
): roles is readonly OrganizationRole[] {
  return (
    roles.length > 0 &&
    roles.every((role) => supportedRoles.has(role)) &&
    new Set(roles).size === roles.length
  );
}

function validateInvitationInput(input: InvitationInput): void {
  const teamIds = input.teamIds ?? [];
  if (
    !validUuid(input.organizationId) ||
    !EMAIL_PATTERN.test(input.email.trim()) ||
    !validRoles(input.roles) ||
    teamIds.some((teamId) => !validUuid(teamId)) ||
    new Set(teamIds).size !== teamIds.length
  ) {
    throw new InvitationRepositoryError('validation');
  }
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
    validUuid(result.invitationId) &&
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
    validUuid(member.membershipId) &&
    typeof member.userId === 'string' &&
    validUuid(member.userId) &&
    typeof member.displayName === 'string' &&
    typeof member.email === 'string' &&
    ['invited', 'active', 'suspended', 'left'].includes(
      member.status as string,
    ) &&
    Array.isArray(member.roles) &&
    validRoles(member.roles as OrganizationRole[])
  );
}

function adminMemberDto(member: AdminMember): AdminMember {
  return {
    membershipId: member.membershipId,
    userId: member.userId,
    displayName: member.displayName,
    email: member.email,
    status: member.status,
    roles: [...member.roles],
  };
}

export function createInvitationRepository(
  client: SupabaseClient<Database>,
): InvitationRepository {
  return {
    async inviteMember(input) {
      validateInvitationInput(input);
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

      return {
        invitationId: data.invitationId,
        status: data.status,
      };
    },

    async listAdminMembers(organizationId) {
      if (!validUuid(organizationId)) {
        throw new InvitationRepositoryError('validation');
      }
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

      return data.map(adminMemberDto);
    },

    async setMembershipRoles(organizationId, membershipId, roles) {
      if (
        !validUuid(organizationId) ||
        !validUuid(membershipId) ||
        !validRoles(roles)
      ) {
        throw new InvitationRepositoryError('validation');
      }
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
