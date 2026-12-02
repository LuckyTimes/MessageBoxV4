import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MessageBoxUuid, type MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { LocalCookieAuthenticationFacade, LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderCapabilitiesFacade } from './provider-contract.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';

type Headers = Readonly<{ cookie: unknown; authorization: unknown }>;
@Injectable()
export class ReadProviderCapabilities {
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
    const headers = Object.freeze({ cookie: input.cookie, authorization: input.authorization });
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
    const proof = await this.cookies.verify(headers, signal);
    const binding = this.authentication.resolve(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: randomUUID(),
        signal,
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
          {
            rank: 20,
            namespace: 'connections-account',
            tenantId: binding.tenantId,
            resourceId: accountId,
            mode: 'shared',
          },
        ],
      },
      (scope) => work(scope, proof),
    );
  }
}
