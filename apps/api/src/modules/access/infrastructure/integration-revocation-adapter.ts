import { DialogAccessRegistration } from '#modules/integrations';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextUnavailableError } from '../application/access-policy.js';
import {
  IntegrationRevocationFacade,
  type IntegrationRevocationRegistration,
  type IntegrationRevocationProducer,
} from '../application/revocation.js';
import {
  RevocationDeniedError,
  requireRevocationUse,
  snapshotIntegrationRevocation,
  sameIntegrationRevocation,
  type CheckedIntegrationRevocationAuthority,
  type RevocationUse,
} from '../domain/revocation.js';
import { IntegrationRevocationAuthority } from './integration-revocation-authority.js';

interface Continuation {
  readonly context: unknown;
  readonly authority: CheckedIntegrationRevocationAuthority;
}
@Injectable()
export class CurrentIntegrationRevocation
  extends IntegrationRevocationFacade
  implements IntegrationRevocationRegistration, OnModuleInit
{
  private producer: IntegrationRevocationProducer | undefined;
  private readonly continuations = new WeakMap<object, Continuation>();
  constructor(
    private readonly authority: IntegrationRevocationAuthority,
    private readonly dialogs?: DialogAccessRegistration,
  ) {
    super();
  }
  onModuleInit(): void {
    if (!this.dialogs) throw new RevocationDeniedError();
    this.dialogs.register(this.authority);
  }
  registerProducer(producer: IntegrationRevocationProducer): void {
    if (this.producer) throw new RevocationDeniedError();
    this.producer = producer;
  }
  async capture(
    scope: TransactionScope,
    opaqueContext: unknown,
    use: RevocationUse,
  ): Promise<object> {
    const authority = await this.load(scope, opaqueContext, use);
    const continuation = Object.freeze({});
    this.continuations.set(continuation, { context: opaqueContext, authority });
    return continuation;
  }
  async checkpoint(
    scope: TransactionScope,
    continuation: unknown,
    use: RevocationUse,
  ): Promise<CheckedIntegrationRevocationAuthority> {
    const entry = this.entry(continuation);
    try {
      if (use !== entry.authority.use) throw new RevocationDeniedError();
      const current = await this.load(scope, entry.context, use);
      if (!sameIntegrationRevocation(entry.authority, current)) throw new RevocationDeniedError();
      this.entry(continuation);
      return current;
    } catch (error) {
      this.retire(continuation);
      throw error;
    }
  }
  retire(continuation: unknown): void {
    if (typeof continuation === 'object' && continuation !== null)
      this.continuations.delete(continuation);
  }
  private entry(continuation: unknown): Continuation {
    if (typeof continuation !== 'object' || continuation === null)
      throw new RevocationDeniedError();
    const entry = this.continuations.get(continuation);
    if (!entry) throw new RevocationDeniedError();
    return entry;
  }
  private async load(
    scope: TransactionScope,
    context: unknown,
    use: RevocationUse,
  ): Promise<CheckedIntegrationRevocationAuthority> {
    requireRevocationUse(use);
    const producer = this.producer;
    if (!producer) throw new AccessContextUnavailableError();
    const binding = this.authority.binding(scope);
    const before = snapshotIntegrationRevocation(await producer.requireCurrent(scope, context));
    const local = await this.authority.load(scope);
    const after = snapshotIntegrationRevocation(await producer.requireCurrent(scope, context));
    this.authority.binding(scope);
    if (before.tenantId !== binding.tenantId || before.actorUserId !== binding.actorId)
      throw new RevocationDeniedError();
    const result = Object.freeze({ ...local, use, integration: after });
    if (!sameIntegrationRevocation({ ...local, use, integration: before }, result))
      throw new RevocationDeniedError();
    return result;
  }
}
