import { describe, expect, it } from 'vitest';
import {
  DefinitiveProviderError,
  InvitationInProgressError,
  ProviderDuplicateError,
  runInvitationWorkflow,
  type InvitationWorkflowInput,
  type InvitationWorkflowGateway,
} from './invitationWorkflow';

const input: InvitationWorkflowInput = {
  organizationId: '10000000-0000-4000-8000-000000000001',
  email: 'member@example.com',
  roles: ['coach'],
  teamIds: ['30000000-0000-4000-8000-000000000001'],
  invitedBy: '20000000-0000-4000-8000-000000000001',
  expiresAt: '2026-07-26T00:00:00.000Z',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
}

describe('runInvitationWorkflow', () => {
  it('allows only the claim owner to call the provider', async () => {
    const sending = deferred<void>();
    const release = deferred<{ userId: string }>();
    let claims = 0;
    let providerCalls = 0;
    const gateway: InvitationWorkflowGateway = {
      claim: async () => {
        claims += 1;
        return claims === 1
          ? {
              outcome: 'claimed',
              invitationId: 'invite-1',
              claimToken: 'claim-1',
              phase: 'checking',
              createdByClaim: true,
            }
          : {
              outcome: 'in_progress',
              invitationId: 'invite-1',
              status: 'pending',
            };
      },
      findAuthUserByEmail: async () => null,
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        providerCalls += 1;
        sending.resolve();
        return release.promise;
      },
      finalize: async () => undefined,
      fail: async () => undefined,
    };

    const winner = runInvitationWorkflow(gateway, input);
    await sending.promise;
    await expect(runInvitationWorkflow(gateway, input)).rejects.toBeInstanceOf(
      InvitationInProgressError,
    );
    release.resolve({ userId: 'user-new' });
    await expect(winner).resolves.toEqual({
      invitationId: 'invite-1',
      status: 'pending',
    });
    expect(providerCalls).toBe(1);
  });

  it('reconciles a stale sending claim after a crash following provider success', async () => {
    let attempt = 0;
    let existingUser: {
      userId: string;
      invitationId: string | null;
    } | null = null;
    let providerCalls = 0;
    let finalized = false;
    const gateway: InvitationWorkflowGateway = {
      claim: async () => {
        attempt += 1;
        return {
          outcome: 'claimed',
          invitationId: 'invite-1',
          claimToken: `claim-${attempt}`,
          phase: attempt === 1 ? 'checking' : 'sending',
          createdByClaim: attempt === 1,
        };
      },
      findAuthUserByEmail: async () => existingUser,
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        providerCalls += 1;
        existingUser = {
          userId: 'provider-user',
          invitationId: 'invite-1',
        };
        throw new Error('simulated process crash');
      },
      finalize: async (_id, _token, providerUserId) => {
        expect(providerUserId).toBe('provider-user');
        finalized = true;
      },
      fail: async () => undefined,
    };

    await expect(runInvitationWorkflow(gateway, input)).rejects.toThrow(
      'simulated process crash',
    );
    await expect(runInvitationWorkflow(gateway, input)).resolves.toEqual({
      invitationId: 'invite-1',
      status: 'pending',
    });
    expect(providerCalls).toBe(1);
    expect(finalized).toBe(true);
  });

  it('treats a committed finalize with a lost response as sent on retry', async () => {
    let attempt = 0;
    let providerCalls = 0;
    const gateway: InvitationWorkflowGateway = {
      claim: async () => {
        attempt += 1;
        return attempt === 1
          ? {
              outcome: 'claimed',
              invitationId: 'invite-1',
              claimToken: 'claim-1',
              phase: 'checking',
              createdByClaim: true,
            }
          : {
              outcome: 'sent',
              invitationId: 'invite-1',
              status: 'pending',
            };
      },
      findAuthUserByEmail: async () => null,
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        providerCalls += 1;
        return { userId: 'provider-user' };
      },
      finalize: async () => {
        throw new Error('response lost after commit');
      },
      fail: async () => undefined,
    };

    await expect(runInvitationWorkflow(gateway, input)).rejects.toThrow(
      'response lost after commit',
    );
    await expect(runInvitationWorkflow(gateway, input)).resolves.toEqual({
      invitationId: 'invite-1',
      status: 'pending',
    });
    expect(providerCalls).toBe(1);
  });

  it('uses the current claim token for a definitive failure without revoking preexisting work', async () => {
    let failedToken = '';
    let revoked = false;
    const gateway: InvitationWorkflowGateway = {
      claim: async () => ({
        outcome: 'claimed',
        invitationId: 'invite-existing',
        claimToken: 'claim-current',
        phase: 'checking',
        createdByClaim: false,
      }),
      findAuthUserByEmail: async () => null,
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        throw new DefinitiveProviderError();
      },
      finalize: async () => undefined,
      fail: async (_id, token) => {
        failedToken = token;
        revoked = false;
      },
    };

    await expect(runInvitationWorkflow(gateway, input)).rejects.toBeInstanceOf(
      DefinitiveProviderError,
    );
    expect(failedToken).toBe('claim-current');
    expect(revoked).toBe(false);
  });

  it('rejects a preexisting Auth user while still in checking phase', async () => {
    let failed = false;
    let providerCalls = 0;
    const gateway: InvitationWorkflowGateway = {
      claim: async () => ({
        outcome: 'claimed',
        invitationId: 'invite-1',
        claimToken: 'claim-1',
        phase: 'checking',
        createdByClaim: true,
      }),
      findAuthUserByEmail: async () => ({
        userId: 'existing-user',
        invitationId: null,
      }),
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        providerCalls += 1;
        return { userId: 'unused' };
      },
      finalize: async () => undefined,
      fail: async () => {
        failed = true;
      },
    };

    await expect(runInvitationWorkflow(gateway, input)).rejects.toBeInstanceOf(
      DefinitiveProviderError,
    );
    expect(failed).toBe(true);
    expect(providerCalls).toBe(0);
  });

  it('fails a stale sending claim when an external registration has no matching attribution', async () => {
    let failedToken = '';
    let providerCalls = 0;
    const gateway: InvitationWorkflowGateway = {
      claim: async () => ({
        outcome: 'claimed',
        invitationId: 'invite-1',
        claimToken: 'claim-current',
        phase: 'sending',
        createdByClaim: true,
      }),
      findAuthUserByEmail: async () => ({
        userId: 'external-user',
        invitationId: null,
      }),
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        providerCalls += 1;
        return { userId: 'unused' };
      },
      finalize: async () => undefined,
      fail: async (_id, token) => {
        failedToken = token;
      },
    };

    await expect(runInvitationWorkflow(gateway, input)).rejects.toBeInstanceOf(
      DefinitiveProviderError,
    );
    expect(failedToken).toBe('claim-current');
    expect(providerCalls).toBe(0);
  });

  it('reconciles one provider duplicate race only when the Auth marker matches', async () => {
    let lookups = 0;
    let finalizedUser = '';
    const gateway: InvitationWorkflowGateway = {
      claim: async () => ({
        outcome: 'claimed',
        invitationId: 'invite-1',
        claimToken: 'claim-1',
        phase: 'checking',
        createdByClaim: true,
      }),
      findAuthUserByEmail: async () => {
        lookups += 1;
        return lookups === 1
          ? null
          : { userId: 'provider-user', invitationId: 'invite-1' };
      },
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        throw new ProviderDuplicateError();
      },
      finalize: async (_id, _token, userId) => {
        finalizedUser = userId;
      },
      fail: async () => undefined,
    };

    await expect(runInvitationWorkflow(gateway, input)).resolves.toEqual({
      invitationId: 'invite-1',
      status: 'pending',
    });
    expect(lookups).toBe(2);
    expect(finalizedUser).toBe('provider-user');
  });

  it('rejects a provider duplicate race attributed to another invitation', async () => {
    let lookups = 0;
    let failedToken = '';
    const gateway: InvitationWorkflowGateway = {
      claim: async () => ({
        outcome: 'claimed',
        invitationId: 'invite-1',
        claimToken: 'claim-current',
        phase: 'checking',
        createdByClaim: false,
      }),
      findAuthUserByEmail: async () => {
        lookups += 1;
        return lookups === 1
          ? null
          : { userId: 'other-user', invitationId: 'invite-other' };
      },
      beginSending: async () => undefined,
      sendProviderInvitation: async () => {
        throw new ProviderDuplicateError();
      },
      finalize: async () => undefined,
      fail: async (_id, token) => {
        failedToken = token;
      },
    };

    await expect(runInvitationWorkflow(gateway, input)).rejects.toBeInstanceOf(
      DefinitiveProviderError,
    );
    expect(lookups).toBe(2);
    expect(failedToken).toBe('claim-current');
  });
});
