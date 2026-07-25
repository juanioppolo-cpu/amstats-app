import { pathToFileURL } from 'node:url';

import {
  createClient,
  type SupabaseClient,
} from '@supabase/supabase-js';

import type { Database } from '../src/shared/api/database.types';

export interface BootstrapPlanInput {
  email: string;
  organizationName: string;
  organizationSlug: string;
}

export interface BootstrapPlan {
  email: string;
  organizationName: string;
  organizationSlug: string;
  roles: ['owner'];
}

export interface BootstrapEnvironment {
  supabaseUrl: string;
  serviceRoleKey: string;
  owner: BootstrapPlan;
}

export interface BootstrapIdentifiers {
  organizationId: string;
  userId: string;
  membershipId: string;
}

interface Identifier {
  id: string;
}

type OrganizationStatus = Database['public']['Enums']['organization_status'];
type MembershipStatus = Database['public']['Enums']['membership_status'];

interface OrganizationRecord extends Identifier {
  name: string;
  status: OrganizationStatus;
}

interface MembershipRecord extends Identifier {
  status: MembershipStatus;
}

export interface BootstrapStore {
  findAuthUserByEmail(email: string): Promise<Identifier | null>;
  createAuthUser(email: string): Promise<Identifier>;
  findOrganizationBySlug(slug: string): Promise<OrganizationRecord | null>;
  createOrganization(input: {
    name: string;
    slug: string;
  }): Promise<OrganizationRecord>;
  insertProfileIfMissing(input: {
    userId: string;
    displayName: string;
  }): Promise<void>;
  findMembership(input: {
    organizationId: string;
    userId: string;
  }): Promise<MembershipRecord | null>;
  createMembership(input: {
    organizationId: string;
    userId: string;
    status: 'active';
  }): Promise<MembershipRecord>;
  insertOwnerRoleIfMissing(input: {
    organizationId: string;
    membershipId: string;
  }): Promise<void>;
}

export function buildBootstrapPlan(input: BootstrapPlanInput): BootstrapPlan {
  const plan: BootstrapPlan = {
    email: input.email.trim().toLowerCase(),
    organizationName: input.organizationName.trim(),
    organizationSlug: input.organizationSlug.trim().toLowerCase(),
    roles: ['owner'],
  };

  if (
    plan.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(plan.email)
  ) {
    throw new Error('Owner email is invalid.');
  }

  if (
    plan.organizationName.length < 1 ||
    plan.organizationName.length > 120
  ) {
    throw new Error(
      'Organization name must contain between 1 and 120 characters.',
    );
  }

  if (
    plan.organizationSlug.length > 63 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plan.organizationSlug)
  ) {
    throw new Error(
      'Organization slug must contain 1 to 63 lowercase letters, numbers, or single hyphens.',
    );
  }

  return plan;
}

const requiredEnvironmentVariables = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'BOOTSTRAP_OWNER_EMAIL',
  'BOOTSTRAP_ORGANIZATION_NAME',
  'BOOTSTRAP_ORGANIZATION_SLUG',
] as const;

export function readBootstrapEnvironment(
  environment: NodeJS.ProcessEnv,
): BootstrapEnvironment {
  const missing = requiredEnvironmentVariables.filter(
    (name) => !environment[name]?.trim(),
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  const supabaseUrl = environment.SUPABASE_URL!.trim();
  const serviceRoleKey = environment.SUPABASE_SERVICE_ROLE_KEY!.trim();

  try {
    const parsedUrl = new URL(supabaseUrl);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('invalid protocol');
    }
  } catch {
    throw new Error('SUPABASE_URL must be a valid HTTP(S) URL.');
  }

  return {
    supabaseUrl,
    serviceRoleKey,
    owner: buildBootstrapPlan({
      email: environment.BOOTSTRAP_OWNER_EMAIL!,
      organizationName: environment.BOOTSTRAP_ORGANIZATION_NAME!,
      organizationSlug: environment.BOOTSTRAP_ORGANIZATION_SLUG!,
    }),
  };
}

export async function bootstrapOwner(
  store: BootstrapStore,
  input: BootstrapPlanInput,
): Promise<BootstrapIdentifiers> {
  const plan = buildBootstrapPlan(input);
  let user = await store.findAuthUserByEmail(plan.email);

  if (!user) {
    try {
      user = await store.createAuthUser(plan.email);
    } catch (error) {
      user = await store.findAuthUserByEmail(plan.email);
      if (!user) {
        throw error;
      }
    }
  }

  let organization = await store.findOrganizationBySlug(
    plan.organizationSlug,
  );

  if (!organization) {
    try {
      organization = await store.createOrganization({
        name: plan.organizationName,
        slug: plan.organizationSlug,
      });
    } catch (error) {
      organization = await store.findOrganizationBySlug(
        plan.organizationSlug,
      );
      if (!organization) {
        throw error;
      }
    }
  }

  if (organization.status !== 'active') {
    throw new Error(
      `Organization "${plan.organizationSlug}" is not active.`,
    );
  }

  if (organization.name.trim() !== plan.organizationName) {
    throw new Error(
      `Organization slug "${plan.organizationSlug}" belongs to "${organization.name}", not "${plan.organizationName}".`,
    );
  }

  const membershipKey = {
    organizationId: organization.id,
    userId: user.id,
  };
  let membership = await store.findMembership(membershipKey);

  if (!membership) {
    try {
      membership = await store.createMembership({
        ...membershipKey,
        status: 'active',
      });
    } catch (error) {
      membership = await store.findMembership(membershipKey);
      if (!membership) {
        throw error;
      }
    }
  }

  if (membership.status !== 'active') {
    throw new Error(
      `Existing membership is ${membership.status}, not active.`,
    );
  }

  await store.insertProfileIfMissing({
    userId: user.id,
    displayName: plan.email.split('@')[0] || 'Owner',
  });

  await store.insertOwnerRoleIfMissing({
    organizationId: organization.id,
    membershipId: membership.id,
  });

  return {
    organizationId: organization.id,
    userId: user.id,
    membershipId: membership.id,
  };
}

export interface AuthAdminGateway {
  listUsers(input: {
    page: number;
    perPage: number;
  }): Promise<{
    data: {
      users: Array<{ id: string; email?: string | null }>;
    };
    error: { message: string } | null;
  }>;
}

export async function findAuthUserByEmail(
  admin: AuthAdminGateway,
  email: string,
  perPage = 1_000,
): Promise<Identifier | null> {
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.listUsers({ page, perPage });

    if (error) {
      throw new Error('Could not list Auth users.', { cause: error });
    }

    const user = data.users.find(
      (candidate) => candidate.email?.trim().toLowerCase() === email,
    );

    if (user) {
      return { id: user.id };
    }

    if (data.users.length < perPage) {
      return null;
    }
  }
}

class SupabaseBootstrapStore implements BootstrapStore {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findAuthUserByEmail(email: string): Promise<Identifier | null> {
    return findAuthUserByEmail(this.client.auth.admin, email);
  }

  async createAuthUser(email: string): Promise<Identifier> {
    const { data, error } = await this.client.auth.admin.createUser({
      email,
      email_confirm: true,
    });

    if (error || !data.user) {
      throw new Error('Could not create the Auth user.', {
        cause: error ?? undefined,
      });
    }

    return { id: data.user.id };
  }

  async findOrganizationBySlug(
    slug: string,
  ): Promise<OrganizationRecord | null> {
    const { data, error } = await this.client
      .from('organizations')
      .select('id,name,status')
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      throw new Error('Could not find the organization.', { cause: error });
    }

    return data;
  }

  async createOrganization(input: {
    name: string;
    slug: string;
  }): Promise<OrganizationRecord> {
    const { data, error } = await this.client
      .from('organizations')
      .insert({ name: input.name, slug: input.slug, status: 'active' })
      .select('id')
      .single();

    if (error || !data) {
      throw new Error('Could not create the organization.', {
        cause: error ?? undefined,
      });
    }

    return {
      id: data.id,
      name: input.name,
      status: 'active',
    };
  }

  async insertProfileIfMissing(input: {
    userId: string;
    displayName: string;
  }): Promise<void> {
    const { error } = await this.client.from('profiles').upsert(
      {
        id: input.userId,
        display_name: input.displayName,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    );

    if (error) {
      throw new Error('Could not create the owner profile.', { cause: error });
    }
  }

  async findMembership(input: {
    organizationId: string;
    userId: string;
  }): Promise<MembershipRecord | null> {
    const { data, error } = await this.client
      .from('organization_memberships')
      .select('id,status')
      .eq('organization_id', input.organizationId)
      .eq('user_id', input.userId)
      .maybeSingle();

    if (error) {
      throw new Error('Could not find the owner membership.', {
        cause: error,
      });
    }

    return data;
  }

  async createMembership(input: {
    organizationId: string;
    userId: string;
    status: 'active';
  }): Promise<MembershipRecord> {
    const { data, error } = await this.client
      .from('organization_memberships')
      .insert({
        organization_id: input.organizationId,
        user_id: input.userId,
        status: input.status,
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new Error('Could not create the owner membership.', {
        cause: error ?? undefined,
      });
    }

    return { id: data.id, status: 'active' };
  }

  async insertOwnerRoleIfMissing(input: {
    organizationId: string;
    membershipId: string;
  }): Promise<void> {
    const { error } = await this.client.from('membership_roles').upsert(
      {
        organization_id: input.organizationId,
        membership_id: input.membershipId,
        role: 'owner',
      },
      {
        onConflict: 'membership_id,role',
        ignoreDuplicates: true,
      },
    );

    if (error) {
      throw new Error('Could not create the owner role.', { cause: error });
    }
  }
}

export async function main(): Promise<void> {
  const environment = readBootstrapEnvironment(process.env);
  const client = createClient<Database>(
    environment.supabaseUrl,
    environment.serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    },
  );
  const identifiers = await bootstrapOwner(
    new SupabaseBootstrapStore(client),
    environment.owner,
  );

  console.log('Owner bootstrap complete.');
  console.log(`Organization ID: ${identifiers.organizationId}`);
  console.log(`User ID: ${identifiers.userId}`);
  console.log(`Membership ID: ${identifiers.membershipId}`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Owner bootstrap failed: ${message}`);
    process.exitCode = 1;
  });
}
