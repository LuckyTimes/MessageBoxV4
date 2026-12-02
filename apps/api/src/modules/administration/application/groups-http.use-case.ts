import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { AuditFacade } from '#modules/audit';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  ManageGroupsUseCase,
  type ManageGroupsCommand,
  type ManageGroupsResult,
} from './manage-groups.use-case.js';

@Injectable()
export class GroupsHttpCommands {
  constructor(
    private readonly access: AccessFacade,
    private readonly management: ManageGroupsUseCase,
    private readonly audit: AuditFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: ManageGroupsCommand;
      binding: TrustedTenantBinding;
      correlationId: string;
    }>,
  ): Promise<ManageGroupsResult> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const result = await this.management.execute(scope, context, input.command);
    if (
      result.operation !== 'group_list' &&
      (result.operation === 'group_create' || result.changed)
    ) {
      await this.audit.execute(scope, input.binding, {
        schemaVersion: 1,
        id: randomUUID(),
        tenantId: input.binding.tenantId,
        actorId: input.binding.actorId,
        entityId: result.group.id,
        correlationId: input.correlationId,
        occurredAt: new Date().toISOString(),
        action: 'admin.change',
        level: 'info',
        outcome: 'staged',
        reason: 'none',
      });
    }
    return result;
  }
}
@Injectable()
export class GroupsHttpUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly commands: GroupsHttpCommands,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: ManageGroupsCommand,
    correlationId: string,
  ): Promise<ManageGroupsResult> {
    const snapshot = Object.freeze({ ...command });
    const read = snapshot.operation === 'group_list';
    const proof = read
      ? await this.cookies.verify(headers)
      : await this.cookies.verifyMutation(headers);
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
      (scope) => this.commands.execute(scope, proof, { command: snapshot, binding, correlationId }),
    );
  }
}
