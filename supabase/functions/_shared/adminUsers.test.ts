import { describe, expect, it } from 'vitest';
import {
  AdminUserResolutionError,
  findAuthUserByEmail,
  resolveAuthEmails,
} from './adminUsers';

describe('resolveAuthEmails', () => {
  it('reads Auth users sequentially across multiple pages', async () => {
    const requestedPages: number[] = [];
    const gateway = {
      listUsers: async (page: number) => {
        requestedPages.push(page);
        return page === 1
          ? [
              { id: 'user-1', email: 'one@example.test' },
              { id: 'other', email: 'other@example.test' },
            ]
          : [{ id: 'user-2', email: 'two@example.test' }];
      },
    };

    await expect(
      resolveAuthEmails(gateway, ['user-1', 'user-2'], {
        perPage: 2,
        maxPages: 3,
      }),
    ).resolves.toEqual(
      new Map([
        ['user-1', 'one@example.test'],
        ['user-2', 'two@example.test'],
      ]),
    );
    expect(requestedPages).toEqual([1, 2]);
  });

  it('fails safely when an approved member has no resolvable Auth email', async () => {
    const gateway = {
      listUsers: async () => [{ id: 'user-1', email: undefined }],
    };

    await expect(
      resolveAuthEmails(gateway, ['user-1'], {
        perPage: 1000,
        maxPages: 2,
      }),
    ).rejects.toEqual(
      expect.objectContaining<Partial<AdminUserResolutionError>>({
        message: 'Member email resolution failed',
      }),
    );
  });

  it('stops at the explicit page bound', async () => {
    const gateway = {
      listUsers: async () => [{ id: 'other', email: 'other@example.test' }],
    };

    await expect(
      resolveAuthEmails(gateway, ['missing'], {
        perPage: 1,
        maxPages: 2,
      }),
    ).rejects.toBeInstanceOf(AdminUserResolutionError);
  });
});

describe('findAuthUserByEmail', () => {
  it('finds a normalized email on a later page without concurrent requests', async () => {
    const requestedPages: number[] = [];
    const gateway = {
      listUsers: async (page: number) => {
        requestedPages.push(page);
        return page === 1
          ? [{ id: 'other', email: 'other@example.test' }]
          : [
              {
                id: 'target',
                email: 'member@example.test',
                userMetadata: { invitation_id: 'invite-1' },
              },
            ];
      },
    };

    await expect(
      findAuthUserByEmail(gateway, 'MEMBER@example.test', {
        perPage: 1,
        maxPages: 3,
      }),
    ).resolves.toEqual({
      userId: 'target',
      invitationId: 'invite-1',
    });
    expect(requestedPages).toEqual([1, 2]);
  });

  it('returns a null marker for malformed or absent invitation attribution', async () => {
    const gateway = {
      listUsers: async () => [
        {
          id: 'target',
          email: 'member@example.test',
          userMetadata: { invitation_id: 42 },
        },
      ],
    };

    await expect(
      findAuthUserByEmail(gateway, 'member@example.test', {
        perPage: 2,
        maxPages: 1,
      }),
    ).resolves.toEqual({ userId: 'target', invitationId: null });
  });

  it('fails safely when the last allowed Auth page is full', async () => {
    const requestedPages: number[] = [];
    const gateway = {
      listUsers: async (page: number) => {
        requestedPages.push(page);
        return [{ id: `other-${page}`, email: `other-${page}@example.test` }];
      },
    };

    await expect(
      findAuthUserByEmail(gateway, 'missing@example.test', {
        perPage: 1,
        maxPages: 2,
      }),
    ).rejects.toBeInstanceOf(AdminUserResolutionError);
    expect(requestedPages).toEqual([1, 2]);
  });
});
