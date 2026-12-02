import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  ProviderAccountLifecycleFacade,
  ProviderStopRepository,
  type AccountStopStatus,
} from '../application/provider-account-lifecycle.js';
import type { StopSnapshot, StopOutcome } from '../domain/provider-account-lifecycle.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';

@Injectable()
export class CurrentProviderAccountLifecycle extends ProviderAccountLifecycleFacade {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly stops: ProviderStopRepository,
  ) {
    super();
  }
  async status(scope: TransactionScope, proof: unknown, id: string): Promise<AccountStopStatus> {
    const account = await this.accounts.findAdministration(scope, proof, id);
    if (!account) throw new ProviderAccountUnavailableError();
    const intents = await this.stops.list(scope, id);
    const latest = intents.at(-1);
    return {
      state: latest?.state ?? 'none',
      accountGeneration: latest?.accountGeneration ?? null,
      current: latest?.accountGeneration === account.accountGeneration,
    };
  }
  async open(scope: TransactionScope, proof: unknown, id: string): Promise<StopSnapshot | null> {
    const account = await this.accounts.findAdministration(scope, proof, id);
    if (!account) throw new ProviderAccountUnavailableError();
    if (account.enabled) return null;
    const intents = await this.stops.list(scope, id);
    const intent = intents.find(
      (entry) =>
        entry.accountGeneration === account.accountGeneration &&
        (entry.state === 'pending' || entry.state === 'unknown'),
    );
    if (!intent) return null;
    if (JSON.stringify(intent.nativeBinding) !== JSON.stringify(account.nativeBinding))
      throw new ProviderAccountUnavailableError();
    return Object.freeze({ account, intent });
  }
  async finish(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ snapshot: StopSnapshot; outcome: StopOutcome }>,
  ): Promise<boolean> {
    const current = await this.open(scope, proof, input.snapshot.account.id);
    if (!current || JSON.stringify(current) !== JSON.stringify(input.snapshot)) return false;
    return this.stops.finish(scope, current, input.outcome);
  }
}
