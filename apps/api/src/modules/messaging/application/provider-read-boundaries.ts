import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { AuditFacade } from '#modules/audit';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type {
  LockPlan,
  TransactionScope,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import { ProviderReadBoundaryAuthority } from './provider-read-boundary-authority.js';
import type { ProviderReadBoundary } from '../domain/provider-receipts.js';

export type ProviderBoundaryCommand = Readonly<{
  subjectId: string;
  conversationId: string;
  commandId: string;
  operation: 'block' | 'reopen';
  expectedSubjectVersion: number;
  expectedDialogGeneration: number;
  expectedAccountGeneration: number;
  expectedEpoch: number;
}>;
export type ProviderBoundaryRoute = Readonly<{ accountId: string; peerId: string }>;
export type ProviderBoundaryResult = Readonly<{
  commandId: string;
  replayed: boolean;
  applied: ProviderReadBoundary;
  current: ProviderReadBoundary;
}>;
export class ProviderBoundaryPlanChangedError extends Error {}
export abstract class ProviderBoundaryRepository {
  abstract discover(
    scope: TransactionScope,
    permission: unknown,
    command: ProviderBoundaryCommand,
  ): Promise<ProviderBoundaryRoute>;
  abstract apply(
    scope: TransactionScope,
    permission: unknown,
    input: Readonly<{ command: ProviderBoundaryCommand; route: ProviderBoundaryRoute }>,
  ): Promise<ProviderBoundaryResult>;
}
function boundaryLocks(
  tenantId: string,
  subjectId: string,
  route?: ProviderBoundaryRoute,
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'exclusive' },
    ...(route
      ? [
          {
            rank: 20 as const,
            namespace: 'connections-account',
            tenantId,
            resourceId: route.accountId,
            mode: 'exclusive' as const,
          },
        ]
      : []),
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    },
    ...(route
      ? [
          {
            rank: 40 as const,
            namespace: 'messaging-provider-read-peer',
            tenantId,
            resourceId: JSON.stringify([route.accountId, route.peerId]),
            mode: 'exclusive' as const,
          },
        ]
      : []),
  ];
}
@Injectable()
export class ProviderBoundaryOperation {
  constructor(
    private readonly authority: ProviderReadBoundaryAuthority,
    private readonly repository: ProviderBoundaryRepository,
    private readonly audit: AuditFacade,
  ) {}
  async discover(
    scope: TransactionScope,
    proof: unknown,
    command: ProviderBoundaryCommand,
  ): Promise<ProviderBoundaryRoute> {
    const permission = await this.authority.authorize(scope, proof, {
      subjectId: command.subjectId,
      accountId: null,
    });
    return this.repository.discover(scope, permission, command);
  }
  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: ProviderBoundaryCommand;
      route: ProviderBoundaryRoute;
      binding: TrustedTenantBinding;
      correlationId: string;
    }>,
  ): Promise<ProviderBoundaryResult> {
    const permission = await this.authority.authorize(scope, proof, {
      subjectId: input.command.subjectId,
      accountId: input.route.accountId,
    });
    const result = await this.repository.apply(scope, permission, input);
    if (!result.replayed) {
      const outcome = await this.audit.execute(scope, input.binding, {
        schemaVersion: 1,
        id: randomUUID(),
        tenantId: scope.tenantId,
        actorId: input.binding.actorId,
        entityId: input.command.subjectId,
        correlationId: input.correlationId,
        occurredAt: new Date().toISOString(),
        action:
          input.command.operation === 'block'
            ? 'provider_read.boundary_block'
            : 'provider_read.boundary_reopen',
        level: 'info',
        outcome: 'completed',
        reason: 'none',
      });
      if (outcome !== 'staged') throw new DatabaseUnavailableError();
    }
    await this.authority.revalidate(scope, permission);
    return result;
  }
}
type CapturedBoundary = Readonly<{
  headers: LocalMutationHeaders;
  command: ProviderBoundaryCommand;
  correlationId: string;
}>;
@Injectable()
export class PublishProviderBoundary {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: ProviderBoundaryOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: ProviderBoundaryCommand,
    correlationId: string,
  ): Promise<ProviderBoundaryResult> {
    const input = Object.freeze({
      headers: Object.freeze({ ...headers }),
      command: Object.freeze({ ...command }),
      correlationId,
    });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const route = await this.discover(input);
      try {
        return await this.write(input, route);
      } catch (error: unknown) {
        if (!(error instanceof ProviderBoundaryPlanChangedError)) throw error;
      }
    }
    throw new DatabaseUnavailableError();
  }
  private async discover(input: CapturedBoundary): Promise<ProviderBoundaryRoute> {
    const intent = await this.mutations.prepare(input.headers);
    try {
      const binding = this.mutations.resolve(intent),
        proof = this.mutations.proof(intent);
      return await this.transactions.run(
        {
          admission: proof,
          operationId: 'provider-boundary:discover',
          locks: boundaryLocks(binding.tenantId, input.command.subjectId),
        },
        async (scope) => {
          const route = await this.operation.discover(scope, proof, input.command);
          await this.mutations.revalidate(scope, intent);
          return route;
        },
      );
    } finally {
      this.mutations.finish(intent);
    }
  }
  private async write(
    input: CapturedBoundary,
    route: ProviderBoundaryRoute,
  ): Promise<ProviderBoundaryResult> {
    const intent = await this.mutations.prepare(input.headers);
    try {
      const binding = this.mutations.resolve(intent),
        proof = this.mutations.proof(intent);
      return await this.transactions.run(
        {
          admission: proof,
          operationId: 'provider-boundary:publish',
          locks: boundaryLocks(binding.tenantId, input.command.subjectId, route),
        },
        async (scope) => {
          const result = await this.operation.execute(scope, proof, { ...input, route, binding });
          await this.mutations.revalidate(scope, intent);
          return result;
        },
      );
    } finally {
      this.mutations.finish(intent);
    }
  }
}
