import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { IntegrationRevocationFacade, RevocationFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from './provider-accounts.js';
import {
  ProviderAccountUnavailableError,
  type ProviderAccount,
} from '../domain/provider-accounts.js';
import { requireAuthAccount, ProviderAuthConflictError } from '../domain/provider-auth.js';

export interface AuthAuthority {
  readonly continuation: object;
  readonly integrated?: boolean;
  readonly account: ProviderAccount & {
    readonly nativeBinding: NonNullable<ProviderAccount['nativeBinding']>;
  };
}
@Injectable()
export class ProviderAuthAccess {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(IntegrationRevocationFacade)
  private readonly integrated: IntegrationRevocationFacade | null = null;
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly revocation: RevocationFacade,
  ) {}
  async capture(scope: TransactionScope, proof: object, accountId: string): Promise<AuthAuthority> {
    const account = await this.accounts.findAdministration(scope, proof, accountId);
    if (!account) throw new ProviderAccountUnavailableError();
    requireAuthAccount(account);
    if (this.cabinet?.owns(proof)) {
      if (!this.integrated) throw new ProviderAccountUnavailableError();
      const continuation = await this.integrated.capture(scope, proof, 'http_mutation');
      return { continuation, account, integrated: true };
    }
    const continuation = await this.revocation.capture(
      scope,
      { kind: 'local_cookie', proof },
      'http_mutation',
    );
    return { continuation, account };
  }
  async checkpoint(scope: TransactionScope, proof: object, previous: AuthAuthority): Promise<void> {
    const owner = previous.integrated ? this.integrated : this.revocation;
    if (!owner || Boolean(previous.integrated) !== Boolean(this.cabinet?.owns(proof)))
      throw new ProviderAccountUnavailableError();
    await owner.checkpoint(scope, previous.continuation, 'http_mutation');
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
    (authority.integrated ? this.integrated : this.revocation)?.retire(authority.continuation);
  }
}
