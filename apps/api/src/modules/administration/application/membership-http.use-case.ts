import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { LocalMutationHeaders, MembershipState } from '#modules/identity';
import {
  MembershipMutationRouting,
  type MembershipHttpCommand,
} from './membership-mutation-routing.js';
import {
  membershipIdentityUpdate,
  type MembershipMutationOutcome,
} from './self-membership-workflow.js';
export type { MembershipHttpCommand } from './membership-mutation-routing.js';
import { AuditFacade } from '#modules/audit';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { CreateMembershipUseCase } from './create-membership.use-case.js';
import { ManageMembershipUseCase } from './manage-membership.use-case.js';

@Injectable()
export class MembershipCommands {
  constructor(
    private readonly creation: CreateMembershipUseCase,
    private readonly management: ManageMembershipUseCase,
    private readonly audit: AuditFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: MembershipHttpCommand;
      binding: TrustedTenantBinding;
      correlationId: string;
    }>,
  ): Promise<MembershipState> {
    const result = await this.apply(scope, proof, input.command);
    await this.audit.execute(scope, input.binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: input.binding.tenantId,
      actorId: input.binding.actorId,
      entityId: result.userId,
      correlationId: input.correlationId,
      occurredAt: new Date().toISOString(),
      action: 'admin.change',
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
    return result;
  }
  private async apply(
    scope: TransactionScope,
    proof: unknown,
    command: MembershipHttpCommand,
  ): Promise<MembershipState> {
    if (command.kind === 'create')
      return (await this.creation.execute(scope, proof, command.input)).membership;
    return this.management.execute(scope, proof, membershipIdentityUpdate(command));
  }
}
@Injectable()
export class MembershipHttpUseCase {
  constructor(
    private readonly routing: MembershipMutationRouting,
    private readonly runner: TransactionRunner,
    private readonly commands: MembershipCommands,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: MembershipHttpCommand,
    correlationId: string,
  ): Promise<MembershipMutationOutcome> {
    const route = await this.routing.execute(headers, command, correlationId);
    if (route.kind === 'terminal') return route.result;
    const { proof, binding } = route;
    const member = await this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => {
        const result = await this.commands.execute(scope, route.full ?? proof, {
          command: route.command,
          binding,
          correlationId,
        });
        await route.full?.revalidate(scope);
        return result;
      },
    );
    return Object.freeze({ member, expireSession: false });
  }
}
