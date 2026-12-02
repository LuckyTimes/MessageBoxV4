import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessContextResolver,
  type CurrentAccessAuthority,
} from '../application/access-context.js';
import {
  CurrentAccessFactsPort,
  type AccessContextRequest,
  type CurrentAccessFacts,
} from '../application/access-policy.js';
import { RevocationFacade } from '../application/revocation.js';
import {
  RevocationDeniedError,
  requireRevocationUse,
  sameRevocationAuthority,
  validateRevocationAuthority,
  type CheckedRevocationAuthority,
  type RevocationUse,
} from '../domain/revocation.js';

interface Continuation {
  readonly request: AccessContextRequest;
  readonly authority: CheckedRevocationAuthority;
}
function snapshot(
  authority: CurrentAccessAuthority,
  facts: CurrentAccessFacts,
  use: RevocationUse,
): CheckedRevocationAuthority {
  if (facts.tenantId !== authority.actor.tenantId || facts.userId !== authority.actor.userId)
    throw new RevocationDeniedError();
  const result = Object.freeze({
    tenantId: authority.actor.tenantId,
    actorUserId: authority.actor.userId,
    authKind: 'local_cookie' as const,
    use,
    lifecycleRevision: authority.workspace.lifecycleRevision,
    membershipRevision: authority.actor.membershipRevision,
    credentialRevision: authority.actor.credentialRevision,
    authRevision: authority.actor.authRevision,
    accessRevision: facts.accessRevision,
    configVersion: facts.configVersion,
  });
  validateRevocationAuthority(result);
  return result;
}
@Injectable()
export class CurrentRevocationFacade extends RevocationFacade {
  private readonly continuations = new WeakMap<object, Continuation>();
  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly facts: CurrentAccessFactsPort,
  ) {
    super();
  }
  async capture(
    scope: TransactionScope,
    request: AccessContextRequest,
    use: RevocationUse,
  ): Promise<object> {
    requireRevocationUse(use);
    const input = Object.freeze({ kind: request.kind, proof: request.proof });
    const authority = await this.load(scope, input, use);
    const continuation = Object.freeze({});
    this.continuations.set(continuation, { request: input, authority });
    return continuation;
  }
  async checkpoint(
    scope: TransactionScope,
    continuation: unknown,
    use: RevocationUse,
  ): Promise<CheckedRevocationAuthority> {
    const entry = this.entry(continuation);
    try {
      requireRevocationUse(use);
      if (use !== entry.authority.use || scope.tenantId !== entry.authority.tenantId)
        throw new RevocationDeniedError();
      const current = await this.load(scope, entry.request, use);
      if (!sameRevocationAuthority(entry.authority, current)) throw new RevocationDeniedError();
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
    request: AccessContextRequest,
    use: RevocationUse,
  ): Promise<CheckedRevocationAuthority> {
    const context = await this.contexts.create(scope, request);
    const before = await this.contexts.current(scope, context, 'shared');
    const result = await this.facts.find(scope, {
      userId: before.actor.userId,
      accountIds: [],
    });
    const after = await this.contexts.current(scope, context, 'shared');
    if (result.status !== 'found') throw new RevocationDeniedError();
    const current = snapshot(after, result.facts, use);
    if (!sameRevocationAuthority(snapshot(before, result.facts, use), current))
      throw new RevocationDeniedError();
    return current;
  }
}
