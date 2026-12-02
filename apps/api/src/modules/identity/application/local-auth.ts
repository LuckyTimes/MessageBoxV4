import type { MessageBoxLocalSessionResponse } from '@app/contracts';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { IdentityFacade } from './memberships.js';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { IdentityTenantAdmissionVerifier } from '#platform/database/tenant-admission';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type {
  LocalOriginalSessionReference,
  CurrentLocalSession,
  LocalSessionEvidence,
} from '../domain/local-auth.js';

export abstract class LocalSessionReader {
  abstract requireCurrentCsrf(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    reference: LocalSessionEvidence,
    expectedCsrfHash: Buffer,
  ): Promise<void>;
  abstract csrfToken(credential: string): string;
  abstract findByCookie(
    credential: string,
    signal?: AbortSignal,
  ): Promise<LocalSessionEvidence | null>;
  abstract findForReadMutation(
    credential: string,
    presented: unknown,
    signal?: AbortSignal,
  ): Promise<LocalSessionEvidence | null>;
  abstract findCurrent(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    reference: LocalSessionEvidence,
  ): Promise<CurrentLocalSession | null>;
}

export abstract class LocalAuthenticationFacade extends IdentityTenantAdmissionVerifier {
  abstract verifyCookie(credential: string, signal?: AbortSignal): Promise<object>;
}

export type LocalCookieHeaders = Readonly<{ cookie: unknown; authorization: unknown }>;
export type LocalMutationHeaders = LocalCookieHeaders &
  Readonly<{ origin: unknown; csrfToken: unknown }>;
export abstract class LocalSessionCsrfChecker {
  abstract require(credential: string, presented: unknown, signal?: AbortSignal): Promise<void>;
}
export abstract class LocalCookieAuthenticationFacade {
  abstract verifyMutation(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object>;
  abstract verifyReadMutation(
    headers: LocalMutationHeaders,
    signal?: AbortSignal,
  ): Promise<object | null>;
  abstract verify(headers: LocalCookieHeaders, signal?: AbortSignal): Promise<object>;
}

export type AuthenticatedLocalSession = Extract<
  MessageBoxLocalSessionResponse,
  { state: 'authenticated' }
>;
@Injectable()
export class LocalSessionRestore {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly identity: IdentityFacade,
    private readonly reader: LocalSessionReader,
  ) {}
  async execute(credential: string, signal?: AbortSignal): Promise<AuthenticatedLocalSession> {
    const proof = await this.authentication.verifyCookie(credential, signal);
    const binding = this.authentication.resolve(proof);
    const reference = await this.reader.findByCookie(credential, signal);
    if (!reference) throw new LocalAuthenticationUnavailableError();
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
        ],
        ...(signal ? { signal } : {}),
      },
      async (scope) => {
        const member = await this.identity.findMembership(scope, { userId: binding.actorId });
        if (!member) throw new LocalAuthenticationUnavailableError();
        return {
          state: 'authenticated' as const,
          csrfToken: this.reader.csrfToken(credential),
          expiresAt: reference.expiresAt,
          principal: {
            tenantId: binding.tenantId,
            userId: binding.actorId,
            membershipId: member.membershipId,
            sessionId: reference.sessionId,
            authKind: 'local_cookie' as const,
            purpose: 'cabinet' as const,
            role: member.role,
            hasOwnerGrant: member.hasOwnerGrant,
            membershipRevision: member.membershipRevision.toString(),
            credentialRevision: member.credentialRevision.toString(),
            authRevision: member.authRevision.toString(),
          },
        };
      },
    );
  }
}

export abstract class LocalOriginalSessionReader {
  abstract parse(reference: unknown): LocalOriginalSessionReference;
  abstract seal(reference: LocalSessionEvidence): LocalOriginalSessionReference;
  abstract findOriginal(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    reference: LocalOriginalSessionReference,
  ): Promise<CurrentLocalSession | null>;
}
