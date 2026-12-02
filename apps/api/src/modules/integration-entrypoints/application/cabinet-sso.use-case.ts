import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  MessageBoxCabinetExchangeRequest,
  MessageBoxIntegrationOrigin,
  type MessageBoxCabinetLaunchRequest,
  type MessageBoxCabinetRevokeRequest,
} from '@app/contracts';
import { CabinetSsoFacade } from '#modules/integrations';
import { AccessFacade, IntegrationRevocationFacade } from '#modules/access';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
class CabinetHttpDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
export type CabinetHeaders = Readonly<{ authorization: unknown; cookie: unknown; origin: unknown }>;
function onlyCredential(
  headers: CabinetHeaders,
  prefix: 'Integration' | 'Bearer',
  requireOrigin: boolean,
): string {
  if (typeof headers.authorization !== 'string' || headers.cookie !== undefined)
    throw new CabinetHttpDenied();
  const match = new RegExp('^' + prefix + ' ([A-Za-z0-9_.-]{1,256})$').exec(headers.authorization);
  const value = match?.[1];
  if (!value) throw new CabinetHttpDenied();
  if (requireOrigin && typeof headers.origin !== 'string') throw new CabinetHttpDenied();
  return value;
}
@Injectable()
export class CabinetSsoUseCase {
  constructor(
    private readonly sso: CabinetSsoFacade,
    private readonly runner: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly revocation: IntegrationRevocationFacade,
  ) {}
  bootstrap(reference: string): Promise<unknown> {
    return this.sso.bootstrap(reference);
  }
  async launch(headers: CabinetHeaders, input: MessageBoxCabinetLaunchRequest): Promise<unknown> {
    const proof = await this.sso.launch(
      onlyCredential(headers, 'Integration', false),
      input.assertion,
      input.parentOrigin,
      input.predecessor,
    );
    return this.run(proof, (scope) => this.sso.issue(scope, proof));
  }
  async validateFrame(rawCode: unknown): Promise<Readonly<{ parentOrigin: string }>> {
    const code = MessageBoxCabinetExchangeRequest.shape.code.safeParse(rawCode);
    if (!code.success) throw new CabinetHttpDenied();
    const proof = await this.sso.exchangeProof(code.data);
    return this.run(
      proof,
      async (scope) => {
        const { parentOrigin } = await this.sso.revalidate(scope, proof);
        const origin = MessageBoxIntegrationOrigin.safeParse(parentOrigin);
        if (!origin.success) throw new CabinetHttpDenied();
        return { parentOrigin: origin.data };
      },
      'shared',
    );
  }
  async exchange(
    headers: CabinetHeaders,
    input: MessageBoxCabinetExchangeRequest,
  ): Promise<unknown> {
    if (headers.cookie !== undefined) throw new CabinetHttpDenied();
    const proof = await this.sso.exchangeProof(input.code);
    const predecessor =
      headers.authorization === undefined
        ? undefined
        : await this.sso.bearerProof(onlyCredential(headers, 'Bearer', true));
    return this.run(proof, async (scope) => {
      const state = await this.sso.revalidate(scope, proof);
      const local = await this.sso.currentLocal(scope, state.userId);
      const result = z
        .object({
          bearer: z.string(),
          expiresAt: z.string(),
          sessionId: z.string(),
          purpose: z.literal('cabinet'),
        })
        .parse(await this.sso.exchange(scope, proof, input.reference, predecessor));
      return {
        bearer: result.bearer,
        expiresAt: result.expiresAt,
        purpose: result.purpose,
        principal: {
          tenantId: scope.tenantId,
          userId: state.userId,
          membershipId: local.membershipId,
          sessionId: state.id,
          authKind: 'full_iframe',
          role: local.role,
          membershipRevision: local.membershipRevision,
          accessRevision: await this.accessRevision(scope, proof),
        },
      };
    });
  }
  async current(headers: CabinetHeaders): Promise<unknown> {
    // The controller admits the exact compatible browser read before resolving its bearer.
    const proof = await this.sso.bearerProof(onlyCredential(headers, 'Bearer', false));
    return this.run(proof, async (scope) => {
      const continuation = await this.revocation.capture(scope, proof, 'http_read');
      try {
        const context = await this.access.resolveCurrentContext(scope, {
          kind: 'full_iframe',
          proof,
        });
        const projection = await this.access.currentProjection(scope, context);
        await this.revocation.checkpoint(scope, continuation, 'http_read');
        return projection;
      } finally {
        this.revocation.retire(continuation);
      }
    });
  }
  async logout(headers: CabinetHeaders): Promise<unknown> {
    const proof = await this.sso.bearerProof(onlyCredential(headers, 'Bearer', true), true);
    await this.run(proof, (scope) => this.sso.revoke(scope, proof));
    return { state: 'revoked' };
  }
  async revoke(headers: CabinetHeaders, input: MessageBoxCabinetRevokeRequest): Promise<unknown> {
    const proof = await this.sso.externalRevokeProof(
      onlyCredential(headers, 'Integration', false),
      input.assertion,
      input.parentOrigin,
    );
    await this.run(proof, (scope) => this.sso.revoke(scope, proof));
    return { state: 'revoked' };
  }
  private async accessRevision(scope: TransactionScope, proof: unknown): Promise<number> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'full_iframe', proof });
    return (await this.access.currentProjection(scope, context)).accessRevision;
  }
  private run<T>(
    proof: unknown,
    work: (scope: TransactionScope) => Promise<T>,
    mode: LockMode = 'exclusive',
  ): Promise<T> {
    const b = this.sso.resolve(proof);
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: b.tenantId,
            resourceId: b.tenantId,
            mode,
          },
        ],
      },
      work,
    );
  }
}
