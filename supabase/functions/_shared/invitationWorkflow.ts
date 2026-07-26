import type { NormalizedInvitationInput } from './authz.ts';

export type ClaimResult =
  | {
      outcome: 'claimed';
      invitationId: string;
      claimToken: string;
      phase: 'checking' | 'sending';
      createdByClaim: boolean;
    }
  | {
      outcome: 'in_progress';
      invitationId: string;
      status: 'pending' | 'accepted';
    }
  | {
      outcome: 'sent';
      invitationId: string;
      status: 'pending' | 'accepted';
    }
  | {
      outcome: 'accepted';
      invitationId: string;
      status: 'pending' | 'accepted';
    }
  | {
      outcome: 'conflict';
      invitationId: string;
      status: 'pending' | 'accepted';
    };

export interface InvitationWorkflowInput extends NormalizedInvitationInput {
  invitedBy: string;
  expiresAt: string;
}

export interface InvitationWorkflowGateway {
  claim(input: InvitationWorkflowInput): Promise<ClaimResult>;
  findAuthUserByEmail(
    email: string,
  ): Promise<{ userId: string; invitationId: string | null } | null>;
  beginSending(invitationId: string, claimToken: string): Promise<void>;
  sendProviderInvitation(
    email: string,
    invitationId: string,
  ): Promise<{ userId: string }>;
  finalize(
    invitationId: string,
    claimToken: string,
    providerUserId: string,
  ): Promise<void>;
  fail(invitationId: string, claimToken: string): Promise<void>;
}

export class InvitationInProgressError extends Error {
  constructor() {
    super('Invitation delivery is already in progress');
    this.name = 'InvitationInProgressError';
  }
}

export class InvitationWorkflowConflictError extends Error {
  constructor() {
    super('Invitation request conflicts with existing state');
    this.name = 'InvitationWorkflowConflictError';
  }
}

export class DefinitiveProviderError extends Error {
  constructor() {
    super('The invitation cannot be created');
    this.name = 'DefinitiveProviderError';
  }
}

export class ProviderDuplicateError extends Error {
  constructor() {
    super('The provider already has a user for this email');
    this.name = 'ProviderDuplicateError';
  }
}

async function failAsDefinitive(
  gateway: InvitationWorkflowGateway,
  invitationId: string,
  claimToken: string,
): Promise<never> {
  await gateway.fail(invitationId, claimToken);
  throw new DefinitiveProviderError();
}

export async function runInvitationWorkflow(
  gateway: InvitationWorkflowGateway,
  input: InvitationWorkflowInput,
): Promise<{ invitationId: string; status: 'pending' | 'accepted' }> {
  const claim = await gateway.claim(input);

  if (claim.outcome === 'accepted') {
    return { invitationId: claim.invitationId, status: 'accepted' };
  }
  if (claim.outcome === 'sent') {
    return { invitationId: claim.invitationId, status: 'pending' };
  }
  if (claim.outcome === 'in_progress') {
    throw new InvitationInProgressError();
  }
  if (claim.outcome === 'conflict') {
    throw new InvitationWorkflowConflictError();
  }

  const existingUser = await gateway.findAuthUserByEmail(input.email);
  if (claim.phase === 'checking' && existingUser) {
    return failAsDefinitive(
      gateway,
      claim.invitationId,
      claim.claimToken,
    );
  }

  if (claim.phase === 'sending' && existingUser) {
    if (existingUser.invitationId !== claim.invitationId) {
      return failAsDefinitive(
        gateway,
        claim.invitationId,
        claim.claimToken,
      );
    }
    await gateway.finalize(
      claim.invitationId,
      claim.claimToken,
      existingUser.userId,
    );
    return { invitationId: claim.invitationId, status: 'pending' };
  }

  if (claim.phase === 'checking') {
    await gateway.beginSending(claim.invitationId, claim.claimToken);
  }

  let providerUser: { userId: string };
  try {
    providerUser = await gateway.sendProviderInvitation(
      input.email,
      claim.invitationId,
    );
  } catch (error) {
    if (error instanceof ProviderDuplicateError) {
      const duplicateUser = await gateway.findAuthUserByEmail(input.email);
      if (
        duplicateUser?.invitationId !== claim.invitationId
      ) {
        return failAsDefinitive(
          gateway,
          claim.invitationId,
          claim.claimToken,
        );
      }
      await gateway.finalize(
        claim.invitationId,
        claim.claimToken,
        duplicateUser.userId,
      );
      return { invitationId: claim.invitationId, status: 'pending' };
    }
    if (error instanceof DefinitiveProviderError) {
      await gateway.fail(claim.invitationId, claim.claimToken);
    }
    throw error;
  }

  await gateway.finalize(
    claim.invitationId,
    claim.claimToken,
    providerUser.userId,
  );
  return { invitationId: claim.invitationId, status: 'pending' };
}
