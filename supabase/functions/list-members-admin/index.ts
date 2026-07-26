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
  normalizeOrganizationId,
  type OrganizationRole,
} from '../_shared/authz.ts';
import {
  corsHeadersForRequest,
  handleCorsPreflight,
  parseAllowedOrigins,
} from '../_shared/cors.ts';
import { resolveAuthEmails } from '../_shared/adminUsers.ts';
import { loadAdminMemberData } from '../_shared/adminMembers.ts';

class AuthenticationError extends Error {}
class ConfigurationError extends Error {}

interface AdminMember {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  status: Database['public']['Enums']['membership_status'];
  roles: OrganizationRole[];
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

  const value =
    Deno.env.get(singleName)?.trim() ?? Deno.env.get(legacyName)?.trim();
  if (!value) {
    throw new ConfigurationError();
  }
  return value;
}

function bearerToken(request: Request): string {
  const match = request.headers
    .get('Authorization')
    ?.match(/^Bearer ([^\s]+)$/i);
  if (!match) {
    throw new AuthenticationError();
  }
  return match[1];
}

function userClient(request: Request): SupabaseClient<Database> {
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

async function listMembers(
  request: Request,
  allowedOrigins: readonly string[],
): Promise<Response> {
  const token = bearerToken(request);
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new InvitationValidationError('Request body is required');
    }
    body = parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof InvitationValidationError) {
      throw error;
    }
    throw new InvitationValidationError('Request body is required');
  }
  const organizationId = normalizeOrganizationId(body?.organizationId);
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
      findActiveRoles: (userId, targetOrganizationId) =>
        activeRoles(authenticatedClient, userId, targetOrganizationId),
    },
    user.id,
    organizationId,
  );

  const { memberships, roles, profiles } = await loadAdminMemberData(
    {
      async listMemberships(targetOrganizationId, from, to) {
        const { data, error } = await authenticatedClient
          .from('organization_memberships')
          .select('id, user_id, status')
          .eq('organization_id', targetOrganizationId)
          .eq('status', 'active')
          .order('id', { ascending: true })
          .range(from, to);
        if (error) {
          throw error;
        }
        return data.map((membership) => ({
          id: membership.id,
          userId: membership.user_id,
          status: membership.status,
        }));
      },
      async listRoles(targetOrganizationId, membershipIds) {
        const { data, error } = await authenticatedClient
          .from('membership_roles')
          .select('membership_id, role')
          .eq('organization_id', targetOrganizationId)
          .in('membership_id', [...membershipIds]);
        if (error) {
          throw error;
        }
        return data.map((assigned) => ({
          membershipId: assigned.membership_id,
          role: assigned.role,
        }));
      },
      async listProfiles(userIds) {
        const { data, error } = await authenticatedClient
          .from('profiles')
          .select('id, display_name')
          .in('id', [...userIds]);
        if (error) {
          throw error;
        }
        return data.map((profile) => ({
          userId: profile.id,
          displayName: profile.display_name,
        }));
      },
    },
    organizationId,
    { pageSize: 1000, maxPages: 100, chunkSize: 500 },
  );
  if (memberships.length === 0) {
    return Response.json([], {
      status: 200,
      headers: corsHeadersForRequest(request, allowedOrigins),
    });
  }

  const userIds = memberships.map((membership) => membership.userId);

  // The privileged Auth API is only reached after current-row owner checks.
  const admin = serviceClient();
  const emailsByUser = await resolveAuthEmails(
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
        }));
      },
    },
    userIds,
    { perPage: 1000, maxPages: 100 },
  );

  const rolesByMembership = new Map<string, OrganizationRole[]>();
  for (const assigned of roles) {
    const current = rolesByMembership.get(assigned.membershipId) ?? [];
    current.push(assigned.role);
    rolesByMembership.set(assigned.membershipId, current);
  }
  const namesByUser = new Map(
    profiles.map((profile) => [profile.userId, profile.displayName]),
  );
  const members: AdminMember[] = memberships.map((membership) => ({
    membershipId: membership.id,
    userId: membership.userId,
    displayName: namesByUser.get(membership.userId) ?? '',
    email: emailsByUser.get(membership.userId) ?? '',
    status: membership.status,
    roles: rolesByMembership.get(membership.id) ?? [],
  }));

  return Response.json(members, {
    status: 200,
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
  return Response.json(
    { error: { code, message } },
    {
      status,
      headers: corsHeadersForRequest(request, allowedOrigins),
    },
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
    return await listMembers(request, allowedOrigins);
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
        'Check the request and try again.',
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
