import { Injectable } from '@nestjs/common';
import {
  ConnectionFacade,
  HistoryAccountsFacade,
  type ProviderAccount,
  type HistoryAccount,
} from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { OutboundWorkerRows } from './outbound-worker.repository.js';
@Injectable()
export class OutboundWorkerAccount {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
  ) {}
  async current(
    scope: TransactionScope,
    rows: OutboundWorkerRows,
  ): Promise<Readonly<{ account: ProviderAccount; history: HistoryAccount }>> {
    const account = await this.accounts.findCurrent(scope, rows.seed.accountId);
    const history = (await this.histories.read(scope, { accountIds: [rows.seed.accountId] }))[0];
    if (!account || !history?.nativeIdentityFingerprint) throw new DatabaseUnavailableError();
    requireEnabled(account);
    requireOrigin(account, history, rows);
    return { account, history };
  }
}

function requireEnabled(account: ProviderAccount): void {
  if (
    !account.enabled ||
    account.archived ||
    account.nativeConnected !== true ||
    !account.nativeBinding
  )
    throw new DatabaseUnavailableError();
}
function requireOrigin(
  account: ProviderAccount,
  history: HistoryAccount,
  rows: OutboundWorkerRows,
): void {
  if (
    !history.nativeIdentityFingerprint ||
    account.provider !== rows.provider ||
    account.accountGeneration !== rows.accountGeneration ||
    history.accountGeneration !== rows.accountGeneration ||
    account.configVersion !== rows.configVersion ||
    history.configVersion !== rows.configVersion
  )
    throw new DatabaseUnavailableError();
}
