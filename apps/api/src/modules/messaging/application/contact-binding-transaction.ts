import { DialogActionMutations } from './dialog-sessions.js';
import { workspaceKind } from './cabinet-credentials.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  TransactionScope,
  LockPlan,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import { ContactBindingConflictError } from '../domain/contact-binding.js';
import { matchDialogCommand } from '../domain/dialog-command.js';
import { DialogSessionRepository } from './dialog-session.repository.js';
import type { BindingExecution, ContactBindingResponse } from './contact-binding.js';
import { BindingPlanChangedError } from './contact-binding-operation.js';

function authorityLock(tenantId: string): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
  ];
}
function ledgerLock(binding: TrustedTenantBinding, key: string): LockPlan {
  return [
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId: binding.tenantId,
      resourceId: binding.actorId + ':' + key,
      mode: 'exclusive',
    },
  ];
}
export function bindingLocks(binding: TrustedTenantBinding, execution: BindingExecution): LockPlan {
  const tenantId = binding.tenantId;
  const ids = [...new Set([execution.command.sourceSubjectId, execution.targetSubjectId])].sort();
  const subjects: LockPlan = ids.map((id) => ({
    rank: 30,
    namespace: 'messaging-subject',
    tenantId,
    resourceId: id,
    mode: 'exclusive',
  }));
  return [
    ...authorityLock(tenantId),
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: execution.command.accountId,
      mode: 'shared',
    },
    ...subjects,
    ...ledgerLock(binding, execution.command.idempotencyKey),
  ];
}
export function assertBindingPlan(
  transactions: TransactionRunner,
  scope: TransactionScope,
  execution: BindingExecution,
): void {
  const binding = transactions.assertActive(scope, {
    rank: 10,
    namespace: 'tenant-authority',
    tenantId: scope.tenantId,
    resourceId: scope.tenantId,
    mode: 'shared',
  });
  for (const lock of bindingLocks(binding, execution)) transactions.assertActive(scope, lock);
}
type Operation = (
  scope: TransactionScope,
  context: unknown,
  execution: BindingExecution,
) => Promise<ContactBindingResponse>;
@Injectable()
export class ContactBindingTransaction {
  constructor(
    @Inject(DialogActionMutations) private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly sessions: DialogSessionRepository,
  ) {}
  execute(
    headers: LocalMutationHeaders,
    captured: BindingExecution,
    operation: Operation,
  ): Promise<ContactBindingResponse> {
    const originalHeaders = Object.freeze({ ...headers });
    workspaceKind(originalHeaders);
    return this.attempts(originalHeaders, captured, operation);
  }
  private async inMutation<Result>(
    headers: LocalMutationHeaders,
    work: (intent: object) => Promise<Result>,
  ): Promise<Result> {
    const intent = await this.mutations.prepare(headers);
    try {
      return await work(intent);
    } finally {
      this.mutations.finish(intent);
    }
  }
  private async attempts(
    headers: LocalMutationHeaders,
    captured: BindingExecution,
    operation: Operation,
  ): Promise<ContactBindingResponse> {
    let candidate = captured;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const targetSubjectId = await this.discover(headers, candidate);
      const execution = Object.freeze({ ...captured, targetSubjectId });
      try {
        return await this.run(headers, execution, operation);
      } catch (error: unknown) {
        if (!(error instanceof BindingPlanChangedError)) throw error;
        if (captured.command.target.kind === 'new')
          candidate = Object.freeze({ ...captured, targetSubjectId: randomUUID() });
      }
    }
    throw new ContactBindingConflictError('VERSION_CONFLICT');
  }
  private discover(headers: LocalMutationHeaders, captured: BindingExecution): Promise<string> {
    const kind = workspaceKind(headers);
    return this.inMutation(headers, (intent) => this.discoverCurrent(intent, captured, kind));
  }
  private discoverCurrent(
    intent: object,
    captured: BindingExecution,
    kind: ReturnType<typeof workspaceKind>,
  ): Promise<string> {
    const binding = this.mutations.resolve(intent),
      proof = this.mutations.proof(intent);
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'bind-plan:' + captured.command.conversationId,
        locks: [
          ...authorityLock(binding.tenantId),
          ...ledgerLock(binding, captured.command.idempotencyKey),
        ],
      },
      async (scope) => {
        const context = await this.access.resolveCurrentContext(scope, { kind, proof });
        await this.access.currentProjection(scope, context);
        const identity = {
          tenantId: scope.tenantId,
          actorUserId: binding.actorId,
          clientKey: captured.command.idempotencyKey,
        };
        const existing = await this.sessions.find(scope, identity);
        await this.mutations.revalidate(scope, intent);
        if (existing === null) return captured.targetSubjectId;
        matchDialogCommand(existing, {
          ...existing,
          ...identity,
          operation: 'bind:' + captured.command.conversationId,
          requestHash: captured.requestHash,
          subjectId: captured.command.sourceSubjectId,
        });
        if (existing.result.kind !== 'binding')
          throw new ContactBindingConflictError('IDEMPOTENCY_CONFLICT');
        return existing.result.subjectId;
      },
    );
  }
  private run(
    headers: LocalMutationHeaders,
    execution: BindingExecution,
    operation: Operation,
  ): Promise<ContactBindingResponse> {
    const kind = workspaceKind(headers);
    return this.inMutation(headers, (intent) => this.runCurrent(intent, execution, operation, kind));
  }
  private runCurrent(
    intent: object,
    execution: BindingExecution,
    operation: Operation,
    kind: ReturnType<typeof workspaceKind>,
  ): Promise<ContactBindingResponse> {
    const binding = this.mutations.resolve(intent),
      proof = this.mutations.proof(intent);
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'bind:' + execution.command.conversationId,
        locks: bindingLocks(binding, execution),
      },
      async (scope) => {
        assertBindingPlan(this.transactions, scope, execution);
        const context = await this.access.resolveCurrentContext(scope, { kind, proof });
        const result = await operation(scope, context, execution);
        await this.mutations.revalidate(scope, intent);
        return result;
      },
    );
  }
}
