import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/shared/api/database.types';
import {
  InvitationRepositoryError,
  createInvitationRepository,
} from './invitationRepository';

const organizationId = '10000000-0000-4000-8000-000000000001';
const membershipId = '50000000-0000-4000-8000-000000000002';
const invitationId = '60000000-0000-4000-8000-000000000001';

function clientWith(
  invoke: ReturnType<typeof vi.fn>,
  rpc: ReturnType<typeof vi.fn> = vi.fn(),
): SupabaseClient<Database> {
  return {
    functions: { invoke },
    rpc,
  } as unknown as SupabaseClient<Database>;
}

describe('createInvitationRepository', () => {
  it('invites a member through the protected Edge Function', async () => {
    const invoke = vi.fn().mockResolvedValue({
      data: {
        invitationId,
        status: 'pending',
        providerSecret: 'must-not-escape',
      },
      error: null,
    });
    const repository = createInvitationRepository(clientWith(invoke));
    const input = {
      organizationId,
      email: 'member@example.com',
      roles: ['coach'] as const,
    };

    await expect(repository.inviteMember(input)).resolves.toEqual({
      invitationId,
      status: 'pending',
    });
    expect(invoke).toHaveBeenCalledWith('invite-member', { body: input });
  });

  it('rejects invalid runtime input before invoking the function', async () => {
    const invoke = vi.fn();
    const repository = createInvitationRepository(clientWith(invoke));

    await expect(
      repository.inviteMember({
        organizationId: 'not-a-uuid',
        email: 'member@example.com',
        roles: ['coach'],
      }),
    ).rejects.toEqual(
      expect.objectContaining<Partial<InvitationRepositoryError>>({
        code: 'validation',
      }),
    );
    await expect(
      repository.inviteMember({
        organizationId,
        email: 'member@example.com',
        roles: ['coach', 'coach'],
      }),
    ).rejects.toEqual(
      expect.objectContaining<Partial<InvitationRepositoryError>>({
        code: 'validation',
      }),
    );
    expect(invoke).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'unauthenticated', 'Please sign in and try again.'],
    [403, 'forbidden', 'You do not have permission to manage members.'],
    [409, 'conflict', 'A conflicting invitation already exists.'],
    [422, 'validation', 'Check the invitation details and try again.'],
    [500, 'unexpected', 'Member management is temporarily unavailable.'],
  ] as const)(
    'maps an HTTP %s response to a safe %s error',
    async (status, code, message) => {
      const rawResponse = new Response(
        JSON.stringify({ error: 'password postgres service_role internal' }),
        { status },
      );
      const invoke = vi.fn().mockResolvedValue({
        data: null,
        error: new FunctionsHttpError(rawResponse),
        response: rawResponse,
      });
      const repository = createInvitationRepository(clientWith(invoke));

      const promise = repository.inviteMember({
        organizationId,
        email: 'member@example.com',
        roles: ['coach'],
      });

      await expect(promise).rejects.toEqual(
        expect.objectContaining<Partial<InvitationRepositoryError>>({
          code,
          message,
        }),
      );
      await expect(promise).rejects.not.toThrow(
        /password|postgres|service_role|internal/i,
      );
    },
  );

  it('lists only the approved member representation returned by the admin function', async () => {
    const members = [
      {
        membershipId,
        userId: '20000000-0000-4000-8000-000000000002',
        displayName: 'Coach Local',
        email: 'coach@example.test',
        status: 'active' as const,
        roles: ['coach'] as const,
      },
    ];
    const invoke = vi.fn().mockResolvedValue({ data: members, error: null });
    const repository = createInvitationRepository(clientWith(invoke));

    await expect(repository.listAdminMembers(organizationId)).resolves.toEqual(
      members,
    );
    expect(invoke).toHaveBeenCalledWith('list-members-admin', {
      body: { organizationId },
    });
  });

  it('constructs an exact member DTO without forwarding extra fields', async () => {
    const invoke = vi.fn().mockResolvedValue({
      data: [
        {
          membershipId,
          userId: '20000000-0000-4000-8000-000000000002',
          displayName: 'Coach Local',
          email: 'coach@example.test',
          status: 'active',
          roles: ['coach'],
          serviceRole: 'must-not-escape',
        },
      ],
      error: null,
    });
    const repository = createInvitationRepository(clientWith(invoke));

    await expect(repository.listAdminMembers(organizationId)).resolves.toEqual([
      {
        membershipId,
        userId: '20000000-0000-4000-8000-000000000002',
        displayName: 'Coach Local',
        email: 'coach@example.test',
        status: 'active',
        roles: ['coach'],
      },
    ]);
  });

  it('rejects malformed function DTO identifiers and roles', async () => {
    const repository = createInvitationRepository(
      clientWith(
        vi
          .fn()
          .mockResolvedValueOnce({
            data: { invitationId: 'invite-1', status: 'pending' },
            error: null,
          })
          .mockResolvedValueOnce({
            data: [
              {
                membershipId,
                userId: 'not-a-uuid',
                displayName: 'Coach Local',
                email: 'coach@example.test',
                status: 'active',
                roles: ['coach'],
              },
            ],
            error: null,
          })
          .mockResolvedValueOnce({
            data: [
              {
                membershipId,
                userId: '20000000-0000-4000-8000-000000000002',
                displayName: 'Coach Local',
                email: 'coach@example.test',
                status: 'active',
                roles: ['coach', 'coach'],
              },
            ],
            error: null,
          }),
      ),
    );

    await expect(
      repository.inviteMember({
        organizationId,
        email: 'member@example.com',
        roles: ['coach'],
      }),
    ).rejects.toEqual(
      expect.objectContaining<Partial<InvitationRepositoryError>>({
        code: 'unexpected',
      }),
    );
    await expect(repository.listAdminMembers(organizationId)).rejects.toEqual(
      expect.objectContaining<Partial<InvitationRepositoryError>>({
        code: 'unexpected',
      }),
    );
    await expect(repository.listAdminMembers(organizationId)).rejects.toEqual(
      expect.objectContaining<Partial<InvitationRepositoryError>>({
        code: 'unexpected',
      }),
    );
  });

  it('sets membership roles only through the audited RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: undefined, error: null });
    const repository = createInvitationRepository(
      clientWith(vi.fn(), rpc),
    );

    await repository.setMembershipRoles(organizationId, membershipId, [
      'coach',
      'analyst',
    ]);

    expect(rpc).toHaveBeenCalledWith('set_membership_roles', {
      target_organization_id: organizationId,
      target_membership_id: membershipId,
      assigned_roles: ['coach', 'analyst'],
    });
  });
});
