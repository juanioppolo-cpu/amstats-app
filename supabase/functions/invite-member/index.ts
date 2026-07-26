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
  type OrganizationRole,
} from '../_shared/authz.ts';
import {
  DefinitiveProviderError,
  InvitationInProgressError,
  InvitationWorkflowConflictError,
  ProviderDuplicateError,
  runInvitationWorkflow,
  type ClaimResult,
} from '../_shared/invitationWorkflow.ts';
import {
  AdminUserResolutionError,
  findAuthUserByEmail,
} from '../_shared/adminUsers.ts';
import {
  corsHeadersForRequest,
  handleCorsPreflight,
  parseAllowedOrigins,
} from '../_shared/cors.ts';

class AuthenticationError extends Error {}
class ConfigurationError extends Error {}

const INVITATION_TTL_SECONDS = 3600;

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
  const result = await runInvitationWorkflow(
    {
      async claim(workflowInput) {
        const { data, error } = await admin.rpc(
          'claim_invitation_delivery',
          {
            target_organization_id: workflowInput.organizationId,
            target_email_normalized: workflowInput.email,
            requested_roles: workflowInput.roles,
            requested_team_ids: workflowInput.teamIds,
            requested_by_user_id: workflowInput.invitedBy,
            requested_expires_at: workflowInput.expiresAt,
          },
        );
        const row = data?.[0];
        if (error || !row) {
          throw new Error('invitation_claim_failed');
        }
        if (
          row.outcome === 'claimed' &&
          row.delivery_claim_token &&
          (row.delivery_phase === 'checking' ||
            row.delivery_phase === 'sending')
        ) {
          return {
            outcome: 'claimed',
            invitationId: row.invitation_id,
            claimToken: row.delivery_claim_token,
            phase: row.delivery_phase,
            createdByClaim: row.created_by_claim,
          } satisfies ClaimResult;
        }
        if (
          row.outcome === 'in_progress' ||
          row.outcome === 'sent' ||
          row.outcome === 'accepted' ||
          row.outcome === 'conflict'
        ) {
          return {
            outcome: row.outcome,
            invitationId: row.invitation_id,
            status:
              row.invitation_status === 'accepted' ? 'accepted' : 'pending',
          } satisfies ClaimResult;
        }
        throw new Error('invalid_invitation_claim');
      },
      findAuthUserByEmail: (email) =>
        findAuthUserByEmail(
          {
            async listUsers(page, perPage) {
              const { data, error } = await admin.auth.admin.listUsers({
                page,
                perPage,
              });
              if (error) {
                throw error;
              }
              return data.users.map((authUser) => ({
                id: authUser.id,
                email: authUser.email,
                userMetadata: authUser.user_metadata,
              }));
            },
          },
          email,
        ),
      async beginSending(invitationId, claimToken) {
        const { error } = await admin.rpc('begin_invitation_sending', {
          target_invitation_id: invitationId,
          target_claim_token: claimToken,
        });
        if (error) {
          throw new Error('invitation_phase_failed');
        }
      },
      async sendProviderInvitation(email, invitationId) {
        const { data, error } =
          await admin.auth.admin.inviteUserByEmail(email, {
            redirectTo,
            data: { invitation_id: invitationId },
          });
        if (error || !data.user) {
          const providerMessage = error
            ? `${error.code ?? ''} ${error.message}`
            : '';
          if (/exist|registered|duplicate/i.test(providerMessage)) {
            throw new ProviderDuplicateError();
          }
          if (
            error &&
            (error.status === 400 || error.status === 422)
          ) {
            throw new DefinitiveProviderError();
          }
          throw new Error('invitation_provider_unavailable');
        }
        return { userId: data.user.id };
      },
      async finalize(invitationId, claimToken, providerUserId) {
        const { error } = await admin.rpc(
          'finalize_invitation_delivery',
          {
            target_invitation_id: invitationId,
            target_claim_token: claimToken,
            target_provider_id: providerUserId,
          },
        );
        if (error) {
          throw new Error('invitation_finalize_failed');
        }
      },
      async fail(invitationId, claimToken) {
        const { error } = await admin.rpc('fail_invitation_delivery', {
          target_invitation_id: invitationId,
          target_claim_token: claimToken,
        });
        if (error) {
          throw new Error('invitation_failure_record_failed');
        }
      },
    },
    {
      ...input,
      invitedBy: user.id,
      expiresAt: new Date(
        Date.now() + INVITATION_TTL_SECONDS * 1000,
      ).toISOString(),
    },
  );

  return jsonResponse(
    request,
    allowedOrigins,
    result,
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
    if (
      error instanceof InvitationWorkflowConflictError ||
      error instanceof InvitationInProgressError
    ) {
      return errorResponse(
        request,
        allowedOrigins,
        409,
        'conflict',
        error instanceof InvitationInProgressError
          ? 'Invitation delivery is already in progress.'
          : 'A conflicting invitation already exists.',
      );
    }
    if (error instanceof DefinitiveProviderError) {
      return errorResponse(
        request,
        allowedOrigins,
        403,
        'forbidden',
        'The invitation cannot be created.',
      );
    }
    if (error instanceof AdminUserResolutionError) {
      return errorResponse(
        request,
        allowedOrigins,
        500,
        'unexpected',
        'Member management is temporarily unavailable.',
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
