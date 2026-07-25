import type { Database } from './database.types.ts';

export const ORGANIZATION_ROLES = [
  'owner',
  'coach',
  'medical',
  'nutritionist',
  'analyst',
  'player',
] as const satisfies readonly Database['public']['Enums']['organization_role'][];

export type OrganizationRole =
  Database['public']['Enums']['organization_role'];

export interface InvitationInput {
  organizationId: string;
  email: string;
  roles: readonly OrganizationRole[];
  teamIds?: readonly string[];
}

export interface NormalizedInvitationInput {
  organizationId: string;
  email: string;
  roles: OrganizationRole[];
  teamIds: string[];
}

export interface OwnerMembershipGateway {
  findActiveRoles(
    userId: string,
    organizationId: string,
  ): Promise<readonly string[]>;
}

export interface TeamOrganizationGateway {
  findTeamOrganizationIds(teamIds: readonly string[]): Promise<readonly string[]>;
}

export class AuthorizationError extends Error {
  constructor(message = 'Owner membership required') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class InvitationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvitationValidationError';
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const supportedRoles = new Set<string>(ORGANIZATION_ROLES);

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function normalizeOrganizationId(value: unknown): string {
  if (!isUuid(value)) {
    return validationFailure('A valid organization is required');
  }

  return value;
}

function validationFailure(message: string): never {
  throw new InvitationValidationError(message);
}

export async function assertOwnerMembership(
  gateway: OwnerMembershipGateway,
  userId: string,
  organizationId: string,
): Promise<void> {
  try {
    const roles = await gateway.findActiveRoles(userId, organizationId);

    if (roles.includes('owner')) {
      return;
    }
  } catch {
    // Authorization lookups fail closed and never expose database details.
  }

  throw new AuthorizationError();
}

export function normalizeInvitationInput(
  input: unknown,
): NormalizedInvitationInput {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return validationFailure('Invitation input is required');
  }

  const value = input as Record<string, unknown>;

  const organizationId = normalizeOrganizationId(value.organizationId);

  if (typeof value.email !== 'string') {
    return validationFailure('A valid email is required');
  }

  const email = value.email.trim().toLowerCase();
  if (
    email.length === 0 ||
    email.length > 254 ||
    !EMAIL_PATTERN.test(email)
  ) {
    return validationFailure('A valid email is required');
  }

  if (!Array.isArray(value.roles) || value.roles.length === 0) {
    return validationFailure('At least one role is required');
  }

  if (
    value.roles.some(
      (role) => typeof role !== 'string' || !supportedRoles.has(role),
    )
  ) {
    return validationFailure('Every role must be supported');
  }

  if (new Set(value.roles).size !== value.roles.length) {
    return validationFailure('Roles must be unique');
  }

  const teamIds = value.teamIds ?? [];
  if (!Array.isArray(teamIds) || teamIds.some((teamId) => !isUuid(teamId))) {
    return validationFailure('Every team must be valid');
  }

  if (new Set(teamIds).size !== teamIds.length) {
    return validationFailure('Teams must be unique');
  }

  return {
    organizationId,
    email,
    roles: [...value.roles] as OrganizationRole[],
    teamIds: [...teamIds] as string[],
  };
}

export async function assertTeamsBelongToOrganization(
  gateway: TeamOrganizationGateway,
  organizationId: string,
  teamIds: readonly string[],
): Promise<void> {
  if (teamIds.length === 0) {
    return;
  }

  try {
    const organizationIds = await gateway.findTeamOrganizationIds(teamIds);
    if (
      organizationIds.length === teamIds.length &&
      organizationIds.every((id) => id === organizationId)
    ) {
      return;
    }
  } catch {
    // Validation lookups fail closed and never expose database details.
  }

  throw new InvitationValidationError(
    'Every team must belong to the organization',
  );
}
