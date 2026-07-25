import { describe, expect, it } from 'vitest';

import {
  bootstrapOwner,
  buildBootstrapPlan,
  findAuthUserByEmail,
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

  it('accepts an organization name at the 160-character schema limit', () => {
    expect(
      buildBootstrapPlan({
        email: 'owner@example.com',
        organizationName: 'x'.repeat(160),
        organizationSlug: 'club-uno',
      }).organizationName,
    ).toHaveLength(160);
  });
});

describe('readBootstrapEnvironment', () => {
  it('trims and validates the five required process variables', () => {
    expect(
      readBootstrapEnvironment({
        SUPABASE_URL: ' http://127.0.0.1:54321 ',
        SUPABASE_SERVICE_ROLE_KEY: ' server-secret ',
        BOOTSTRAP_OWNER_EMAIL: ' Owner@Example.COM ',
        BOOTSTRAP_ORGANIZATION_NAME: ' Club Uno ',
        BOOTSTRAP_ORGANIZATION_SLUG: 'Club-Uno',
      }),
    ).toEqual({
      supabaseUrl: 'http://127.0.0.1:54321',
      serviceRoleKey: 'server-secret',
      owner: {
        email: 'owner@example.com',
        organizationName: 'Club Uno',
        organizationSlug: 'club-uno',
        roles: ['owner'],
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

  it.each([
    ['ftp://127.0.0.1', 'SUPABASE_URL must be a valid HTTP(S) URL.'],
    ['not a url', 'SUPABASE_URL must be a valid HTTP(S) URL.'],
  ])('rejects invalid server URLs before creating a client', (url, message) => {
    expect(() =>
      readBootstrapEnvironment({
        SUPABASE_URL: url,
        SUPABASE_SERVICE_ROLE_KEY: 'server-secret',
        BOOTSTRAP_OWNER_EMAIL: 'owner@example.com',
        BOOTSTRAP_ORGANIZATION_NAME: 'Club Uno',
        BOOTSTRAP_ORGANIZATION_SLUG: 'club-uno',
      }),
    ).toThrow(message);
  });
});

class MemoryBootstrapStore implements BootstrapStore {
  readonly users = new Map<string, { id: string }>();
  readonly organizations = new Map<
    string,
    { id: string; name: string; status: 'active' | 'suspended' }
  >();
  readonly profiles = new Map<string, { displayName: string }>();
  readonly memberships = new Map<
    string,
    {
      id: string;
      organizationId: string;
      userId: string;
      status: 'invited' | 'active' | 'suspended' | 'left';
    }
  >();
  readonly roles = new Set<string>();
  operationCount = 0;

  async findAuthUserByEmail(email: string) {
    this.operationCount += 1;
    return this.users.get(email) ?? null;
  }

  async createAuthUser(email: string) {
    this.operationCount += 1;
    const user = { id: `user-${this.users.size + 1}` };
    this.users.set(email, user);
    return user;
  }

  async findOrganizationBySlug(slug: string) {
    this.operationCount += 1;
    return this.organizations.get(slug) ?? null;
  }

  async createOrganization(input: { name: string; slug: string }) {
    this.operationCount += 1;
    const organization = {
      id: `organization-${this.organizations.size + 1}`,
      name: input.name,
      status: 'active' as const,
    };
    this.organizations.set(input.slug, organization);
    return organization;
  }

  async insertProfileIfMissing(input: {
    userId: string;
    displayName: string;
  }) {
    this.operationCount += 1;
    if (!this.profiles.has(input.userId)) {
      this.profiles.set(input.userId, { displayName: input.displayName });
    }
  }

  async findMembership(input: {
    organizationId: string;
    userId: string;
  }) {
    this.operationCount += 1;
    const key = `${input.organizationId}:${input.userId}`;
    return this.memberships.get(key) ?? null;
  }

  async createMembership(input: {
    organizationId: string;
    userId: string;
    status: 'active';
  }) {
    this.operationCount += 1;
    const key = `${input.organizationId}:${input.userId}`;
    const membership = {
      id: `membership-${this.memberships.size + 1}`,
      ...input,
    };
    this.memberships.set(key, membership);
    return membership;
  }

  async insertOwnerRoleIfMissing(input: {
    organizationId: string;
    membershipId: string;
  }) {
    this.operationCount += 1;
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

  it('rejects an existing suspended organization without mutating it', async () => {
    const store = new MemoryBootstrapStore();
    store.users.set('owner@example.com', { id: 'user-1' });
    store.organizations.set('club-uno', {
      id: 'organization-1',
      name: 'Club Uno',
      status: 'suspended',
    });

    await expect(
      bootstrapOwner(store, {
        email: 'owner@example.com',
        organizationName: 'Club Uno',
        organizationSlug: 'club-uno',
      }),
    ).rejects.toThrow('Organization "club-uno" is not active.');

    expect(store.organizations.get('club-uno')).toEqual({
      id: 'organization-1',
      name: 'Club Uno',
      status: 'suspended',
    });
    expect(store.profiles.size).toBe(0);
    expect(store.memberships.size).toBe(0);
    expect(store.roles.size).toBe(0);
  });

  it('rejects a slug owned by a differently named organization', async () => {
    const store = new MemoryBootstrapStore();
    store.users.set('owner@example.com', { id: 'user-1' });
    store.organizations.set('club-uno', {
      id: 'organization-1',
      name: 'Different Club',
      status: 'active',
    });

    await expect(
      bootstrapOwner(store, {
        email: 'owner@example.com',
        organizationName: 'Club Uno',
        organizationSlug: 'club-uno',
      }),
    ).rejects.toThrow(
      'Organization slug "club-uno" belongs to "Different Club", not "Club Uno".',
    );

    expect(store.organizations.get('club-uno')?.name).toBe('Different Club');
    expect(store.profiles.size).toBe(0);
    expect(store.memberships.size).toBe(0);
    expect(store.roles.size).toBe(0);
  });

  it.each(['invited', 'suspended', 'left'] as const)(
    'rejects an existing %s membership without reactivating it',
    async (status) => {
      const store = new MemoryBootstrapStore();
      store.users.set('owner@example.com', { id: 'user-1' });
      store.organizations.set('club-uno', {
        id: 'organization-1',
        name: 'Club Uno',
        status: 'active',
      });
      store.memberships.set('organization-1:user-1', {
        id: 'membership-1',
        organizationId: 'organization-1',
        userId: 'user-1',
        status,
      });

      await expect(
        bootstrapOwner(store, {
          email: 'owner@example.com',
          organizationName: 'Club Uno',
          organizationSlug: 'club-uno',
        }),
      ).rejects.toThrow(`Existing membership is ${status}, not active.`);

      expect(
        store.memberships.get('organization-1:user-1')?.status,
      ).toBe(status);
      expect(store.roles.size).toBe(0);
    },
  );

  it('preserves an existing profile display name', async () => {
    const store = new MemoryBootstrapStore();
    store.users.set('owner@example.com', { id: 'user-1' });
    store.organizations.set('club-uno', {
      id: 'organization-1',
      name: 'Club Uno',
      status: 'active',
    });
    store.profiles.set('user-1', { displayName: 'Existing Owner Name' });

    await bootstrapOwner(store, {
      email: 'owner@example.com',
      organizationName: 'Club Uno',
      organizationSlug: 'club-uno',
    });

    expect(store.profiles.get('user-1')).toEqual({
      displayName: 'Existing Owner Name',
    });
  });

  it.each([
    [
      {
        email: 'not-an-email',
        organizationName: 'Club Uno',
        organizationSlug: 'club-uno',
      },
      'Owner email is invalid.',
    ],
    [
      {
        email: 'owner@example.com',
        organizationName: 'x'.repeat(161),
        organizationSlug: 'club-uno',
      },
      'Organization name must contain between 1 and 160 characters.',
    ],
    [
      {
        email: 'owner@example.com',
        organizationName: 'Club Uno',
        organizationSlug: 'bad_slug',
      },
      'Organization slug must contain 1 to 63 lowercase letters, numbers, or single hyphens.',
    ],
    [
      {
        email: 'owner@example.com',
        organizationName: 'Club Uno',
        organizationSlug: 'x'.repeat(64),
      },
      'Organization slug must contain 1 to 63 lowercase letters, numbers, or single hyphens.',
    ],
  ])('rejects invalid owner input before store access', async (input, message) => {
    const store = new MemoryBootstrapStore();

    await expect(bootstrapOwner(store, input)).rejects.toThrow(message);
    expect(store.operationCount).toBe(0);
  });
});

describe('findAuthUserByEmail', () => {
  it('searches subsequent Auth pages without losing the normalized email', async () => {
    const requestedPages: number[] = [];
    const admin = {
      async listUsers({ page }: { page: number; perPage: number }) {
        requestedPages.push(page);
        return {
          data: {
            users:
              page === 1
                ? [
                    { id: 'user-1', email: 'first@example.com' },
                    { id: 'user-2', email: 'second@example.com' },
                  ]
                : [{ id: 'target-user', email: 'OWNER@EXAMPLE.COM' }],
          },
          error: null,
        };
      },
    };

    await expect(
      findAuthUserByEmail(admin, 'owner@example.com', 2),
    ).resolves.toEqual({ id: 'target-user' });
    expect(requestedPages).toEqual([1, 2]);
  });
});
