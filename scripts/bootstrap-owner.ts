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
  owner: BootstrapPlanInput;
}

export interface BootstrapIdentifiers {
  organizationId: string;
  userId: string;
  membershipId: string;
}

interface Identifier {
  id: string;
}

export interface BootstrapStore {
  findAuthUserByEmail(email: string): Promise<Identifier | null>;
  createAuthUser(email: string): Promise<Identifier>;
  upsertOrganization(input: {
    name: string;
    slug: string;
  }): Promise<Identifier>;
  upsertProfile(input: {
    userId: string;
    displayName: string;
  }): Promise<void>;
  upsertMembership(input: {
    organizationId: string;
    userId: string;
    status: 'active';
  }): Promise<Identifier>;
  upsertOwnerRole(input: {
    organizationId: string;
    membershipId: string;
  }): Promise<void>;
}

export function buildBootstrapPlan(input: BootstrapPlanInput): BootstrapPlan {
  return {
    email: input.email.trim().toLowerCase(),
    organizationName: input.organizationName.trim(),
    organizationSlug: input.organizationSlug.trim().toLowerCase(),
    roles: ['owner'],
  };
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

  return {
    supabaseUrl: environment.SUPABASE_URL!,
    serviceRoleKey: environment.SUPABASE_SERVICE_ROLE_KEY!,
    owner: {
      email: environment.BOOTSTRAP_OWNER_EMAIL!,
      organizationName: environment.BOOTSTRAP_ORGANIZATION_NAME!,
      organizationSlug: environment.BOOTSTRAP_ORGANIZATION_SLUG!,
    },
  };
}

export async function bootstrapOwner(
  store: BootstrapStore,
  plan: BootstrapPlan,
): Promise<BootstrapIdentifiers> {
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

  const organization = await store.upsertOrganization({
    name: plan.organizationName,
    slug: plan.organizationSlug,
  });

  await store.upsertProfile({
    userId: user.id,
    displayName: plan.email.split('@')[0] || 'Owner',
  });

  const membership = await store.upsertMembership({
    organizationId: organization.id,
    userId: user.id,
    status: 'active',
  });

  await store.upsertOwnerRole({
    organizationId: organization.id,
    membershipId: membership.id,
  });

  return {
    organizationId: organization.id,
    userId: user.id,
    membershipId: membership.id,
  };
}

class SupabaseBootstrapStore implements BootstrapStore {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findAuthUserByEmail(email: string): Promise<Identifier | null> {
    const perPage = 1_000;

    for (let page = 1; ; page += 1) {
      const { data, error } = await this.client.auth.admin.listUsers({
        page,
        perPage,
      });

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

  async upsertOrganization(input: {
    name: string;
    slug: string;
  }): Promise<Identifier> {
    const { data, error } = await this.client
      .from('organizations')
      .upsert(
        { name: input.name, slug: input.slug, status: 'active' },
        { onConflict: 'slug' },
      )
      .select('id')
      .single();

    if (error || !data) {
      throw new Error('Could not upsert the organization.', {
        cause: error ?? undefined,
      });
    }

    return data;
  }

  async upsertProfile(input: {
    userId: string;
    displayName: string;
  }): Promise<void> {
    const { error } = await this.client.from('profiles').upsert(
      {
        id: input.userId,
        display_name: input.displayName,
      },
      { onConflict: 'id' },
    );

    if (error) {
      throw new Error('Could not upsert the owner profile.', { cause: error });
    }
  }

  async upsertMembership(input: {
    organizationId: string;
    userId: string;
    status: 'active';
  }): Promise<Identifier> {
    const { data, error } = await this.client
      .from('organization_memberships')
      .upsert(
        {
          organization_id: input.organizationId,
          user_id: input.userId,
          status: input.status,
        },
        { onConflict: 'organization_id,user_id' },
      )
      .select('id')
      .single();

    if (error || !data) {
      throw new Error('Could not upsert the owner membership.', {
        cause: error ?? undefined,
      });
    }

    return data;
  }

  async upsertOwnerRole(input: {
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
      throw new Error('Could not upsert the owner role.', { cause: error });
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
    buildBootstrapPlan(environment.owner),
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
