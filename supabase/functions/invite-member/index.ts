/* global Deno */
import {
  createClient,
  type SupabaseClient,
} from 'npm:@supabase/supabase-js@2.110.0';
import type { Database } from '../_shared/database.types.ts';
import {
  AuthorizationError,
  InvitationValidationError,
  assertOwnerMembership,
  assertTeamsBelongToOrganization,
  normalizeInvitationInput,
  type NormalizedInvitationInput,
  type OrganizationRole,
} from '../_shared/authz.ts';
import {
  corsHeadersForRequest,
  handleCorsPreflight,
  parseAllowedOrigins,
} from '../_shared/cors.ts';

type InvitationRow =
  Database['public']['Tables']['organization_invitations']['Row'];

class AuthenticationError extends Error {}
class InvitationConflictError extends Error {}
class InvitationProviderError extends Error {}
class ConfigurationError extends Error {}

interface ErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

function jsonResponse(
  request: Request,
  allowedOrigins: readonly string[],
  body: unknown,
  status: number,
): Response {
  return Response.json(body, {
    status,
    headers: corsHeadersForRequest(request, allowedOrigins),
  });
}

function errorResponse(
  request: Request,
  allowedOrigins: readonly string[],
  status: number,
  code: string,
  message: string,
): Response {
  return jsonResponse(
    request,
    allowedOrigins,
    { error: { code, message } } satisfies ErrorPayload,
    status,
  );
}

function requiredEnvironment(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    throw new ConfigurationError();
  }
  return value;
}

function namedEnvironmentKey(
  collectionName: string,
  singleName: string,
  legacyName: string,
): string {
  const collection = Deno.env.get(collectionName);
  if (collection) {
    try {
      const parsed = JSON.parse(collection) as Record<string, unknown>;
      if (typeof parsed.default === 'string' && parsed.default.length > 0) {
        return parsed.default;
      }
    } catch {
      throw new ConfigurationError();
    }
  }

  return (
    Deno.env.get(singleName)?.trim() ??
    Deno.env.get(legacyName)?.trim() ??
    (() => {
      throw new ConfigurationError();
    })()
  );
}

function bearerToken(request: Request): string {
  const authorization = request.headers.get('Authorization');
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);
  if (!match) {
    throw new AuthenticationError();
  }
  return match[1];
}

function invitationRedirectUrl(): string {
  const value = requiredEnvironment('INVITE_REDIRECT_URL');
  try {
    const url = new URL(value);
    const isSecure = url.protocol === 'https:';
    const isLocalHttp =
      url.protocol === 'http:' &&
      (url.hostname === '127.0.0.1' || url.hostname === 'localhost');
    if (!isSecure && !isLocalHttp) {
      throw new ConfigurationError();
    }
  } catch {
    throw new ConfigurationError();
  }
  return value;
}

function userClient(
  request: Request,
): SupabaseClient<Database> {
  return createClient<Database>(
    requiredEnvironment('SUPABASE_URL'),
    namedEnvironmentKey(
      'SUPABASE_PUBLISHABLE_KEYS',
      'SUPABASE_PUBLISHABLE_KEY',
      'SUPABASE_ANON_KEY',
    ),
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: {
        headers: {
          Authorization: request.headers.get('Authorization') ?? '',
        },
      },
    },
  );
}

function serviceClient(): SupabaseClient<Database> {
  return createClient<Database>(
    requiredEnvironment('SUPABASE_URL'),
    namedEnvironmentKey(
      'SUPABASE_SECRET_KEYS',
      'SUPABASE_SECRET_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
    ),
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

async function activeRoles(
  client: SupabaseClient<Database>,
  userId: string,
  organizationId: string,
): Promise<OrganizationRole[]> {
  const { data: membership, error: membershipError } = await client
    .from('organization_memberships')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();

  if (membershipError) {
    throw membershipError;
  }
  if (!membership) {
    return [];
  }

  const { data, error } = await client
    .from('membership_roles')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('membership_id', membership.id);

  if (error) {
    throw error;
  }
  return data.map((row) => row.role);
}

async function teamOrganizationIds(
  client: SupabaseClient<Database>,
  teamIds: readonly string[],
): Promise<string[]> {
  const { data, error } = await client
    .from('teams')
    .select('organization_id')
    .in('id', [...teamIds]);

  if (error) {
    throw error;
  }
  return data.map((row) => row.organization_id);
}

function rolesAreEquivalent(
  actual: readonly OrganizationRole[],
  expected: readonly OrganizationRole[],
): boolean {
  return (
    actual.length === expected.length &&
    [...actual].sort().every((role, index) => role === [...expected].sort()[index])
  );
}

async function findExistingInvitations(
  client: SupabaseClient<Database>,
  input: NormalizedInvitationInput,
): Promise<
  Pick<
    InvitationRow,
    'id' | 'roles' | 'status' | 'provider_invitation_id' | 'expires_at'
  >[]
> {
  const { data, error } = await client
    .from('organization_invitations')
    .select('id, roles, status, provider_invitation_id, expires_at')
    .eq('organization_id', input.organizationId)
    .eq('email_normalized', input.email)
    .in('status', ['pending', 'accepted']);

  if (error) {
    throw error;
  }
  return data;
}

async function revokeInvitation(
  client: SupabaseClient<Database>,
  invitationId: string,
): Promise<void> {
  await client
    .from('organization_invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId);
}

async function expireInvitation(
  client: SupabaseClient<Database>,
  invitationId: string,
): Promise<void> {
  const { error } = await client
    .from('organization_invitations')
    .update({ status: 'expired' })
    .eq('id', invitationId);
  if (error) {
    throw new Error('invitation_expiry_failed');
  }
}

async function invite(
  request: Request,
  allowedOrigins: readonly string[],
): Promise<Response> {
  const token = bearerToken(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new InvitationValidationError('Invitation input is required');
  }
  const input = normalizeInvitationInput(body);
  const authenticatedClient = userClient(request);
  const {
    data: { user },
    error: userError,
  } = await authenticatedClient.auth.getUser(token);

  if (userError || !user) {
    throw new AuthenticationError();
  }

  await assertOwnerMembership(
    {
      findActiveRoles: (userId, organizationId) =>
        activeRoles(authenticatedClient, userId, organizationId),
    },
    user.id,
    input.organizationId,
  );
  await assertTeamsBelongToOrganization(
    {
      findTeamOrganizationIds: (teamIds) =>
        teamOrganizationIds(authenticatedClient, teamIds),
    },
    input.organizationId,
    input.teamIds,
  );

  // This privileged client is constructed only after current-row authorization.
  const admin = serviceClient();
  const redirectTo = invitationRedirectUrl();
  const existing = await findExistingInvitations(admin, input);
  const accepted = existing.find((row) => row.status === 'accepted');
  if (accepted) {
    if (!rolesAreEquivalent(accepted.roles, input.roles)) {
      throw new InvitationConflictError();
    }
    return jsonResponse(
      request,
      allowedOrigins,
      { invitationId: accepted.id, status: 'accepted' },
      200,
    );
  }

  let pending = existing.find((row) => row.status === 'pending');
  if (pending && new Date(pending.expires_at).getTime() <= Date.now()) {
    await expireInvitation(admin, pending.id);
    pending = undefined;
  }

  if (pending && !rolesAreEquivalent(pending.roles, input.roles)) {
    throw new InvitationConflictError();
  }
  if (pending?.provider_invitation_id) {
    return jsonResponse(
      request,
      allowedOrigins,
      { invitationId: pending.id, status: 'pending' },
      200,
    );
  }

  let createdForProvider = pending;
  if (!createdForProvider) {
    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const { data, error } = await admin
      .from('organization_invitations')
      .insert({
        organization_id: input.organizationId,
        email_normalized: input.email,
        roles: input.roles,
        status: 'pending',
        invited_by: user.id,
        expires_at: expiresAt,
      })
      .select('id, roles, status, provider_invitation_id, expires_at')
      .single();

    if (error?.code === '23505') {
      const raced = (await findExistingInvitations(admin, input)).find(
        (row) => row.status === 'pending',
      );
      if (raced && rolesAreEquivalent(raced.roles, input.roles)) {
        return jsonResponse(
          request,
          allowedOrigins,
          { invitationId: raced.id, status: 'pending' },
          200,
        );
      }
      throw new InvitationConflictError();
    }
    if (error || !data) {
      throw new Error('invitation_write_failed');
    }
    createdForProvider = data;
  }

  const {
    data: providerData,
    error: providerError,
  } = await admin.auth.admin.inviteUserByEmail(input.email, { redirectTo });

  if (providerError || !providerData.user) {
    await revokeInvitation(admin, createdForProvider.id);
    throw new InvitationProviderError();
  }

  const { error: providerUpdateError } = await admin
    .from('organization_invitations')
    .update({ provider_invitation_id: providerData.user.id })
    .eq('id', createdForProvider.id);
  if (providerUpdateError) {
    throw new Error('invitation_update_failed');
  }

  const { error: auditError } = await admin.from('audit_log').insert({
    organization_id: input.organizationId,
    actor_user_id: user.id,
    action: 'member.invited',
    target_type: 'invitation',
    target_id: createdForProvider.id,
    metadata: {
      roles: input.roles,
      teamIds: input.teamIds,
    },
  });
  if (auditError) {
    throw new Error('audit_write_failed');
  }

  return jsonResponse(
    request,
    allowedOrigins,
    { invitationId: createdForProvider.id, status: 'pending' },
    200,
  );
}

export async function handler(request: Request): Promise<Response> {
  const allowedOrigins = parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS'));

  if (request.method === 'OPTIONS') {
    return handleCorsPreflight(request, allowedOrigins);
  }

  const origin = request.headers.get('Origin');
  if (origin && !allowedOrigins.includes(origin)) {
    return errorResponse(
      request,
      allowedOrigins,
      403,
      'forbidden',
      'Request is not allowed.',
    );
  }

  if (request.method !== 'POST') {
    return errorResponse(
      request,
      allowedOrigins,
      405,
      'method_not_allowed',
      'Method not allowed.',
    );
  }

  try {
    return await invite(request, allowedOrigins);
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return errorResponse(
        request,
        allowedOrigins,
        401,
        'unauthenticated',
        'Authentication required.',
      );
    }
    if (error instanceof AuthorizationError) {
      return errorResponse(
        request,
        allowedOrigins,
        403,
        'forbidden',
        'Owner membership required.',
      );
    }
    if (error instanceof InvitationValidationError) {
      return errorResponse(
        request,
        allowedOrigins,
        422,
        'validation',
        'Check the invitation details and try again.',
      );
    }
    if (error instanceof InvitationConflictError) {
      return errorResponse(
        request,
        allowedOrigins,
        409,
        'conflict',
        'A conflicting invitation already exists.',
      );
    }
    if (error instanceof InvitationProviderError) {
      return errorResponse(
        request,
        allowedOrigins,
        403,
        'forbidden',
        'The invitation cannot be created.',
      );
    }

    return errorResponse(
      request,
      allowedOrigins,
      500,
      'unexpected',
      'Member management is temporarily unavailable.',
    );
  }
}

Deno.serve(handler);
