import {
  CabinetRequestFacade,
  CabinetSsoFacade,
  type CabinetRequestHeaders as Headers,
} from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { MessageBoxUuid, type MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { LocalCookieAuthenticationFacade, LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderCapabilitiesFacade } from './provider-contract.js';
import {
  ProviderAccountAdministrationDeniedError,
  ProviderAccountUnavailableError,
} from '../domain/provider-accounts.js';

export type AccountReadPorts = Readonly<{
  cookies: Pick<LocalCookieAuthenticationFacade, 'verify'>;
  authentication: Pick<LocalAuthenticationFacade, 'resolve'>;
  transactions: Pick<TransactionRunner, 'run'>;
  cabinet?: CabinetSsoFacade | null;
  config?: AppConfig | null;
}>;

export async function runAccountRead<T>(
  ports: AccountReadPorts,
  input: Readonly<{ headers: Headers; accountId: string; signal: AbortSignal }>,
  work: (scope: TransactionScope, proof: object) => Promise<T>,
): Promise<T> {
  const { headers, accountId, signal } = input;
  const cabinet = headers.authorization === undefined ? null : ports.cabinet;
  if (headers.authorization !== undefined && !cabinet)
    throw new ProviderAccountAdministrationDeniedError();
  const proof = cabinet
    ? await cabinet.bearerProof(
        CabinetRequestFacade.bearer(headers, ports.config?.localAuthPublicOrigin, false),
      )
    : await ports.cookies.verify(headers, signal);
  const { tenantId } = (cabinet ?? ports.authentication).resolve(proof);
  return ports.transactions.run(
    {
      admission: proof,
      operationId: randomUUID(),
      signal,
      locks: [
        { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
        { rank: 20, namespace: 'connections-account', tenantId, resourceId: accountId, mode: 'shared' },
      ],
    },
    async (scope) => {
      if (cabinet) await cabinet.requireSession(scope, proof);
      const result = await work(scope, proof);
      if (cabinet) await cabinet.requireSession(scope, proof);
      return result;
    },
  );
}

@Injectable()
export class ReadProviderCapabilities {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly capabilities: ProviderCapabilitiesFacade,
  ) {}
  async execute(
    input: Headers,
    value: string,
    signal: AbortSignal,
  ): Promise<MessageBoxProviderCapabilitiesResponse> {
    const parsed = MessageBoxUuid.safeParse(value);
    if (!parsed.success) throw new ProviderAccountUnavailableError();
    const accountId = parsed.data.toLowerCase();
    const headers = Object.freeze({ ...input });
    const previous = await this.run(headers, accountId, signal, (scope, proof) =>
      this.capabilities.open(scope, proof, accountId),
    );
    const observation = await this.capabilities.observe(previous, signal);
    return this.run(headers, accountId, signal, async (scope, proof) => {
      const fresh = await this.capabilities.refresh(scope, proof, previous);
      return this.capabilities.project(scope, fresh, observation);
    });
  }
  private async run<T>(
    headers: Headers,
    accountId: string,
    signal: AbortSignal,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const { cookies, authentication, transactions, cabinet, config } = this;
    return runAccountRead(
      { cookies, authentication, transactions, cabinet, config },
      { headers, accountId, signal },
      work,
    );
  }
}
