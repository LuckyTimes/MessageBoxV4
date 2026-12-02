import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  IdentityFacade,
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  type LocalCookieHeaders,
} from '#modules/identity';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';

export type CurrentRevocation = Readonly<{ userId: string; configVersion: string }>;
@Injectable()
export class CurrentRevocationUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly identity: IdentityFacade,
  ) {}
  async execute(headers: LocalCookieHeaders): Promise<CurrentRevocation> {
    const proof = await this.cookies.verify(Object.freeze({ ...headers }));
    const binding = this.authentication.resolve(proof);
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.current(scope, proof, binding),
    );
  }
  private async current(
    scope: TransactionScope,
    proof: object,
    binding: TrustedTenantBinding,
  ): Promise<CurrentRevocation> {
    const member = await this.identity.findMembership(scope, { userId: binding.actorId });
    await this.authentication.revalidate(scope, proof);
    if (
      member?.tenantId !== binding.tenantId ||
      member.userId !== binding.actorId ||
      member.configVersion < 1n ||
      member.configVersion > 9223372036854775807n
    )
      throw new DatabaseUnavailableError();
    return Object.freeze({ userId: member.userId, configVersion: member.configVersion.toString() });
  }
}
