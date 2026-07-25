import { describe, expect, it } from 'vitest';

import {
  bootstrapOwner,
  buildBootstrapPlan,
  readBootstrapEnvironment,
  type BootstrapStore,
} from './bootstrap-owner';

describe('buildBootstrapPlan', () => {
  it('normalizes the owner email and organization fields', () => {
    expect(
      buildBootstrapPlan({
        email: ' Owner@Example.COM ',
        organizationName: ' Club Uno ',
        organizationSlug: 'Club-Uno',
      }),
    ).toEqual({
      email: 'owner@example.com',
      organizationName: 'Club Uno',
      organizationSlug: 'club-uno',
      roles: ['owner'],
    });
  });
});

describe('readBootstrapEnvironment', () => {
  it('returns the five required process variables', () => {
    expect(
      readBootstrapEnvironment({
        SUPABASE_URL: 'http://127.0.0.1:54321',
        SUPABASE_SERVICE_ROLE_KEY: 'server-secret',
        BOOTSTRAP_OWNER_EMAIL: ' Owner@Example.COM ',
        BOOTSTRAP_ORGANIZATION_NAME: ' Club Uno ',
        BOOTSTRAP_ORGANIZATION_SLUG: 'Club-Uno',
      }),
    ).toEqual({
      supabaseUrl: 'http://127.0.0.1:54321',
      serviceRoleKey: 'server-secret',
      owner: {
        email: ' Owner@Example.COM ',
        organizationName: ' Club Uno ',
        organizationSlug: 'Club-Uno',
      },
    });
  });

  it('rejects missing variables without including configured values', () => {
    expect(() =>
      readBootstrapEnvironment({
        SUPABASE_URL: 'http://sensitive-host.invalid',
        SUPABASE_SERVICE_ROLE_KEY: 'sensitive-key',
      }),
    ).toThrow(
      'Missing required environment variables: BOOTSTRAP_OWNER_EMAIL, BOOTSTRAP_ORGANIZATION_NAME, BOOTSTRAP_ORGANIZATION_SLUG',
    );
  });
});

class MemoryBootstrapStore implements BootstrapStore {
  readonly users = new Map<string, { id: string }>();
  readonly organizations = new Map<string, { id: string; name: string }>();
  readonly profiles = new Map<string, { displayName: string }>();
  readonly memberships = new Map<
    string,
    { id: string; organizationId: string; userId: string; status: 'active' }
  >();
  readonly roles = new Set<string>();

  async findAuthUserByEmail(email: string) {
    return this.users.get(email) ?? null;
  }

  async createAuthUser(email: string) {
    const user = { id: `user-${this.users.size + 1}` };
    this.users.set(email, user);
    return user;
  }

  async upsertOrganization(input: { name: string; slug: string }) {
    const existing = this.organizations.get(input.slug);
    if (existing) {
      existing.name = input.name;
      return existing;
    }

    const organization = {
      id: `organization-${this.organizations.size + 1}`,
      name: input.name,
    };
    this.organizations.set(input.slug, organization);
    return organization;
  }

  async upsertProfile(input: { userId: string; displayName: string }) {
    this.profiles.set(input.userId, { displayName: input.displayName });
  }

  async upsertMembership(input: {
    organizationId: string;
    userId: string;
    status: 'active';
  }) {
    const key = `${input.organizationId}:${input.userId}`;
    const existing = this.memberships.get(key);
    if (existing) {
      existing.status = input.status;
      return existing;
    }

    const membership = {
      id: `membership-${this.memberships.size + 1}`,
      ...input,
    };
    this.memberships.set(key, membership);
    return membership;
  }

  async upsertOwnerRole(input: {
    organizationId: string;
    membershipId: string;
  }) {
    this.roles.add(`${input.organizationId}:${input.membershipId}:owner`);
  }
}

describe('bootstrapOwner', () => {
  it('returns stable identifiers without duplicating bootstrap records', async () => {
    const store = new MemoryBootstrapStore();
    const plan = buildBootstrapPlan({
      email: 'owner@example.com',
      organizationName: 'Club Uno',
      organizationSlug: 'club-uno',
    });

    const first = await bootstrapOwner(store, plan);
    const second = await bootstrapOwner(store, plan);

    expect(second).toEqual(first);
    expect(first).toEqual({
      organizationId: 'organization-1',
      userId: 'user-1',
      membershipId: 'membership-1',
    });
    expect(store.users.size).toBe(1);
    expect(store.organizations.size).toBe(1);
    expect(store.profiles.size).toBe(1);
    expect(store.memberships.size).toBe(1);
    expect(store.roles.size).toBe(1);
  });

  it('retrieves the user after a concurrent create wins the race', async () => {
    const store = new MemoryBootstrapStore();
    let lookupCount = 0;
    store.findAuthUserByEmail = async (email) => {
      lookupCount += 1;
      if (lookupCount === 1) {
        return null;
      }
      return store.users.get(email) ?? null;
    };
    store.createAuthUser = async (email) => {
      store.users.set(email, { id: 'concurrent-user' });
      throw new Error('User already registered');
    };

    await expect(
      bootstrapOwner(
        store,
        buildBootstrapPlan({
          email: 'owner@example.com',
          organizationName: 'Club Uno',
          organizationSlug: 'club-uno',
        }),
      ),
    ).resolves.toMatchObject({ userId: 'concurrent-user' });
  });
});
