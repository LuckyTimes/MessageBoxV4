import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import {
  IdentityFacade,
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import {
  IntegrationAdminFacade,
  IntegrationAuthorityRegistration,
  type IntegrationAuthorityProducer,
  type IntegrationCommand,
} from '#modules/integrations';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
class IntegrationAdministrationDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Integration administration is not permitted.');
  }
}
@Injectable()
export class IntegrationAdministrationAuthority
  implements IntegrationAuthorityProducer, OnModuleInit
{
  constructor(
    private readonly access: AccessFacade,
    private readonly identity: IdentityFacade,
    private readonly registration: IntegrationAuthorityRegistration,
  ) {}
  onModuleInit(): void {
    this.registration.register(this);
  }
  async requireAdmin(scope: TransactionScope, proof: unknown): Promise<void> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const current = await this.access.currentProjection(scope, context);
    if (current.role !== 'tenant_admin') throw new IntegrationAdministrationDenied();
  }
  async requireUser(scope: TransactionScope, userId: string): Promise<void> {
    const current = await this.identity.findMembership(scope, { userId });
    if (!current || !current.userEnabled || !current.membershipEnabled)
      throw new IntegrationAdministrationDenied();
  }
}
@Injectable()
export class IntegrationAdministrationUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly integrations: IntegrationAdminFacade,
  ) {}
  async execute(headers: LocalMutationHeaders, command: IntegrationCommand): Promise<unknown> {
    const input = structuredClone(command);
    const read = ['list', 'read', 'mappings'].includes(input.operation);
    const proof = await (read
      ? this.cookies.verify(headers)
      : this.cookies.verifyMutation(headers));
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
            mode: read ? 'shared' : 'exclusive',
          },
        ],
      },
      (scope) => this.integrations.execute(scope, proof, input),
    );
  }
}
