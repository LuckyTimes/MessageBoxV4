import { DomainError } from '#shared/domain/domain-error';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  MembershipDirectoryFacade,
  type LocalMutationHeaders,
  type MembershipDirectoryQuery,
  type MembershipDirectoryPage,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';

class DirectoryDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Membership directory is not permitted.');
  }
}
@Injectable()
export class ListMembershipsQuery {
  constructor(
    private readonly access: AccessFacade,
    private readonly directory: MembershipDirectoryFacade,
  ) {}

  async execute(
    scope: TransactionScope,
    proof: unknown,
    query: MembershipDirectoryQuery,
  ): Promise<MembershipDirectoryPage> {
    const input = Object.freeze({ ...query });
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'membership_list',
      targetUserIds: [],
    });
    await this.validate(scope, permission);
    const result = await this.directory.list(scope, input);
    await this.validate(scope, permission);
    return result;
  }
  private async validate(scope: TransactionScope, permission: unknown): Promise<void> {
    const checked = await this.access.revalidateAdministration(scope, permission);
    if (
      checked.operation !== 'membership_list' ||
      checked.tenantId !== scope.tenantId ||
      checked.targets.length !== 0
    )
      throw new DirectoryDeniedError();
  }
}
@Injectable()
export class ListMembershipsUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly query: ListMembershipsQuery,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    query: MembershipDirectoryQuery,
  ): Promise<MembershipDirectoryPage> {
    const input = Object.freeze({ ...query });
    const proof = await this.cookies.verify(headers);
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
      (scope) => this.query.execute(scope, proof, input),
    );
  }
}
