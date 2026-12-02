import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CurrentAccessFactsPort,
  AccessContextUnavailableError,
  maxCurrentAccessAccountIds,
  type CurrentAccessFacts,
  type CurrentAccountGroupFacts,
} from './access-policy.js';
import { SendAccountFactsRegistry } from './send-account-facts.registry.js';
import type { CurrentSendAccountFlags } from './send-eligibility.facade.js';
export interface CurrentSendProjection {
  readonly facts: CurrentAccessFacts;
  readonly flags: readonly CurrentSendAccountFlags[];
}
function policyKey(facts: CurrentAccessFacts): string {
  return JSON.stringify({
    tenantId: facts.tenantId,
    userId: facts.userId,
    accessRevision: facts.accessRevision,
    configVersion: facts.configVersion,
    groups: [...facts.userGroupIds].sort(),
    policy:
      facts.sendPolicy.mode === 'inherit'
        ? { mode: 'inherit' }
        : { mode: 'selected', accountIds: [...facts.sendPolicy.accountIds].sort() },
  });
}
@Injectable()
export class SendEligibilityFactsReader {
  constructor(
    private readonly access: CurrentAccessFactsPort,
    private readonly owners: SendAccountFactsRegistry,
  ) {}
  async load(
    scope: TransactionScope,
    userId: string,
    ids: readonly string[],
  ): Promise<CurrentSendProjection> {
    let current: CurrentAccessFacts | null = null;
    const accounts: CurrentAccountGroupFacts[] = [],
      flags: CurrentSendAccountFlags[] = [];
    for (let offset = 0; offset < Math.max(ids.length, 1); offset += maxCurrentAccessAccountIds) {
      const batch = ids.slice(offset, offset + maxCurrentAccessAccountIds);
      const next = await this.batch(scope, userId, batch);
      if (current !== null && policyKey(current) !== policyKey(next.facts))
        throw new AccessContextUnavailableError();
      current = next.facts;
      accounts.push(...next.facts.accountGroups);
      flags.push(...next.flags);
    }
    if (current === null) throw new AccessContextUnavailableError();
    return Object.freeze({
      facts: Object.freeze({ ...current, accountGroups: Object.freeze(accounts) }),
      flags: Object.freeze(flags),
    });
  }
  private async batch(
    scope: TransactionScope,
    userId: string,
    ids: readonly string[],
  ): Promise<CurrentSendProjection> {
    const [result, flags] = await Promise.all([
      this.access.find(scope, { userId, accountIds: ids }),
      this.owners.find(scope, { accountIds: ids }),
    ]);
    if (
      result.status !== 'found' ||
      result.facts.tenantId !== scope.tenantId ||
      result.facts.userId !== userId
    )
      throw new AccessContextUnavailableError();
    return Object.freeze({ facts: result.facts, flags });
  }
}
