import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  type IdentitySessionRevocation,
  type LocalMutationHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { IdentityTerminalMutationPort } from '#platform/database/identity-terminal-mutation';
import type { TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  SelfMembershipWorkflow,
  type MembershipMutationOutcome,
} from './self-membership-workflow.js';
import { RevokeAccessUseCase } from './revoke-access.use-case.js';

type RevocationRoute =
  | Readonly<{ kind: 'terminal'; result: MembershipMutationOutcome }>
  | Readonly<{
      kind: 'ordinary';
      proof: object;
      binding: TrustedTenantBinding;
      command: IdentitySessionRevocation;
    }>;
@Injectable()
export class RevocationRouting {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly workflow: SelfMembershipWorkflow,
    private readonly terminal: IdentityTerminalMutationPort,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    input: IdentitySessionRevocation,
    correlationId: string,
  ): Promise<RevocationRoute> {
    const command = Object.freeze({
      userId: input.userId.toLowerCase(),
      expectedConfigVersion: input.expectedConfigVersion,
    });
    const transport = Object.freeze({ ...headers });
    const proof = await this.cookies.verifyMutation(transport);
    const binding = this.authentication.resolve(proof);
    if (command.userId !== binding.actorId) return { kind: 'ordinary', proof, binding, command };
    const intent = await this.workflow.prepareRevocation(transport, { ...command, correlationId });
    try {
      await this.terminal.execute(intent);
      return { kind: 'terminal', result: this.workflow.takeResult(intent) };
    } finally {
      this.workflow.release(intent);
    }
  }
}
@Injectable()
export class RevocationHttpUseCase {
  constructor(
    private readonly routing: RevocationRouting,
    private readonly runner: TransactionRunner,
    private readonly management: RevokeAccessUseCase,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: IdentitySessionRevocation,
    correlationId: string,
  ): Promise<MembershipMutationOutcome> {
    const route = await this.routing.execute(headers, command, correlationId);
    if (route.kind === 'terminal') return route.result;
    const member = await this.runner.run(
      {
        admission: route.proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: route.binding.tenantId,
            resourceId: route.binding.tenantId,
            mode: 'exclusive',
          },
        ],
      },
      (scope) =>
        this.management.execute(scope, route.proof, { command: route.command, correlationId }),
    );
    return Object.freeze({ member, expireSession: false });
  }
}
