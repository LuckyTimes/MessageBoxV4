import { Injectable } from '@nestjs/common';
import { RevocationFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from './provider-accounts.js';
import {
  ProviderAccountUnavailableError,
  type ProviderAccount,
} from '../domain/provider-accounts.js';
import { requireAuthAccount, ProviderAuthConflictError } from '../domain/provider-auth.js';

export interface AuthAuthority {
  readonly continuation: object;
  readonly account: ProviderAccount & {
    readonly nativeBinding: NonNullable<ProviderAccount['nativeBinding']>;
  };
}
@Injectable()
export class ProviderAuthAccess {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly revocation: RevocationFacade,
  ) {}
  async capture(scope: TransactionScope, proof: object, accountId: string): Promise<AuthAuthority> {
    const account = await this.accounts.findAdministration(scope, proof, accountId);
    if (!account) throw new ProviderAccountUnavailableError();
    requireAuthAccount(account);
    const continuation = await this.revocation.capture(
      scope,
      { kind: 'local_cookie', proof },
      'http_mutation',
    );
    return { continuation, account };
  }
  async checkpoint(scope: TransactionScope, proof: object, previous: AuthAuthority): Promise<void> {
    await this.revocation.checkpoint(scope, previous.continuation, 'http_mutation');
    const account = await this.accounts.findAdministration(scope, proof, previous.account.id);
    if (!account) throw new ProviderAccountUnavailableError();
    requireAuthAccount(account);
    if (
      JSON.stringify({ ...account, nativeConnected: null }) !==
      JSON.stringify({ ...previous.account, nativeConnected: null })
    )
      throw new ProviderAuthConflictError();
  }
  retire(authority: AuthAuthority): void {
    this.revocation.retire(authority.continuation);
  }
}
