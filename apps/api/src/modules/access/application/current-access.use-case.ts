import { CabinetSsoFacade, type CabinetRequestHeaders } from '#modules/integrations';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { MessageBoxResolveAccountsResponse } from '@app/contracts';
import { LocalAuthenticationFacade, LocalCookieAuthenticationFacade } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  AccessContextUnavailableError,
  AccessFacade,
  type CurrentAccessProjection,
} from './access-policy.js';
import { IntegrationRevocationFacade, RevocationFacade } from './revocation.js';

export type CurrentAccessRequest = CabinetRequestHeaders;
export type ReadCurrentAccess = (scope: TransactionScope) => Promise<CurrentAccessProjection>;

type ReadResolveAccounts = (
  proof: object,
  signal: AbortSignal,
  current: ReadCurrentAccess,
) => Promise<MessageBoxResolveAccountsResponse>;

@Injectable()
export class ResolveAccountsProjection {
  private reader: ReadResolveAccounts | undefined;

  private admit: ((headers: CabinetRequestHeaders) => Promise<object>) | undefined;

  register(
    reader: ReadResolveAccounts,
    admit?: (headers: CabinetRequestHeaders) => Promise<object>,
  ): void {
    if (this.reader) throw new AccessContextUnavailableError();
    this.reader = reader;
    this.admit = admit;
  }

  cabinetProof(headers: CabinetRequestHeaders): Promise<object> {
    if (!this.admit) throw new AccessContextUnavailableError();
    return this.admit(headers);
  }

  read(...args: Parameters<ReadResolveAccounts>): Promise<MessageBoxResolveAccountsResponse> {
    if (!this.reader) throw new AccessContextUnavailableError();
    return this.reader(...args);
  }
}

@Injectable()
export class CurrentAccessQuery {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(IntegrationRevocationFacade)
  private readonly integrated: IntegrationRevocationFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly revocation: RevocationFacade,
    private readonly resolveProjection: ResolveAccountsProjection,
  ) {}

  resolveAccounts(proof: object, signal: AbortSignal): Promise<MessageBoxResolveAccountsResponse> {
    return this.resolveProjection.read(proof, signal, (scope) => this.execute(scope, proof));
  }

  async cabinetAccounts(
    request: CurrentAccessRequest,
    signal: AbortSignal,
  ): Promise<MessageBoxResolveAccountsResponse> {
    const proof = await this.resolveProjection.cabinetProof(request);
    if (!this.cabinet?.owns(proof)) throw new AccessContextUnavailableError();
    return this.resolveAccounts(proof, signal);
  }

  async execute(scope: TransactionScope, proof: object): Promise<CurrentAccessProjection> {
    const full = this.cabinet?.owns(proof);
    const owner = full ? this.integrated : this.revocation;
    if (!owner) throw new AccessContextUnavailableError();
    const kind = full ? 'full_iframe' : 'local_cookie';
    const continuation = full && this.integrated
      ? await this.integrated.capture(scope, proof, 'http_read')
      : await this.revocation.capture(scope, { kind: 'local_cookie', proof }, 'http_read');
    try {
      const context = await this.access.resolveCurrentContext(scope, { kind, proof });
      const projection = await this.access.currentProjection(scope, context);
      await owner.checkpoint(scope, continuation, 'http_read');
      return projection;
    } finally {
      owner.retire(continuation);
    }
  }
}
@Injectable()
export class CurrentAccessUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly query: CurrentAccessQuery,
  ) {}

  async resolveAccounts(
    request: CurrentAccessRequest,
    signal: AbortSignal,
  ): Promise<MessageBoxResolveAccountsResponse> {
    if (request.authorization === undefined)
      return this.query.resolveAccounts(await this.cookies.verify(request), signal);
    return this.query.cabinetAccounts(request, signal);
  }

  async execute(request: CurrentAccessRequest): Promise<CurrentAccessProjection> {
    const proof = await this.cookies.verify(request);
    const routing = this.authentication.resolve(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: routing.tenantId,
            resourceId: routing.tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.query.execute(scope, proof),
    );
  }
}
