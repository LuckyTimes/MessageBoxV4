import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  AccessContextRequest,
  CheckedAccessReadPlan,
  CheckedSessionResourcePermission,
} from '#modules/access';
import { DialogActionMutations } from './dialog-sessions.js';
import type { LocalMutationHeaders } from '#modules/identity';
import { HistoryAccountsFacade } from '#modules/connections';
import { AuditFacade } from '#modules/audit';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { MessageReadEligibility } from './message-read-eligibility.js';
import {
  messageReadLocks,
  assertReadAccounts,
  captureReadCommand,
} from './message-read-planning.js';
import { HistoryAccountPlanChangedError } from './history-planning.js';
import type { HistoryCutoffAccount } from './history-repository.js';
import { selectAcceptedReadIds, type ReadBatchFact } from '../domain/message-reads.js';

export interface MarkReadCommand {
  readonly subjectId: string;
  readonly sessionId: string;
  readonly dialogGeneration: number;
  readonly expectedAssignmentVersion: number;
  readonly messageIds: readonly string[];
}
export interface MarkReadResult {
  readonly subjectId: string;
  readonly sessionId: string;
  readonly acceptedMessageIds: readonly string[];
  readonly unreadCount: number;
}
export interface MarkReadInput {
  readonly command: MarkReadCommand;
  readonly binding: TrustedTenantBinding;
  readonly correlationId: string;
}
export interface ReadQuery {
  readonly command: MarkReadCommand;
  readonly accounts: readonly HistoryCutoffAccount[];
}
export interface ReadInsertInput {
  readonly permission: CheckedSessionResourcePermission;
  readonly sessionId: string;
  readonly messageIds: readonly string[];
}
export abstract class MessageReadRepository {
  abstract relevantAccounts(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    command: MarkReadCommand,
  ): Promise<readonly string[]>;
  abstract facts(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    query: ReadQuery,
  ): Promise<readonly ReadBatchFact[]>;
  abstract insert(scope: TransactionScope, input: ReadInsertInput): Promise<number>;
  abstract count(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    query: ReadQuery,
  ): Promise<number>;
}

@Injectable()
export class WriteReadBatch {
  constructor(
    private readonly receipts: MessageReadRepository,
    private readonly audit: AuditFacade,
  ) {}
  relevantAccounts(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    command: MarkReadCommand,
  ): Promise<readonly string[]> {
    return this.receipts.relevantAccounts(scope, plan, command);
  }
  async execute(
    scope: TransactionScope,
    input: MarkReadInput,
    checked: Readonly<{
      plan: CheckedAccessReadPlan;
      permission: CheckedSessionResourcePermission;
    }>,
    accounts: readonly HistoryCutoffAccount[],
  ): Promise<MarkReadResult> {
    const { plan, permission } = checked;
    const query = { command: input.command, accounts };
    const command = input.command;
    const facts = await this.receipts.facts(scope, plan, query);
    const acceptedMessageIds = selectAcceptedReadIds(command.messageIds, facts);
    const inserted = await this.receipts.insert(scope, {
      permission,
      sessionId: command.sessionId,
      messageIds: acceptedMessageIds,
    });
    if (inserted > 0)
      await this.audit.execute(scope, input.binding, {
        schemaVersion: 1,
        id: randomUUID(),
        tenantId: scope.tenantId,
        actorId: permission.actorUserId,
        entityId: command.subjectId,
        correlationId: input.correlationId,
        occurredAt: new Date().toISOString(),
        action: 'message.read',
        level: 'info',
        outcome: 'completed',
        reason: 'none',
      });
    return Object.freeze({
      subjectId: command.subjectId,
      sessionId: command.sessionId,
      acceptedMessageIds,
      unreadCount: await this.receipts.count(scope, plan, query),
    });
  }
}

@Injectable()
export class MarkReadOperation {
  constructor(
    private readonly eligibility: MessageReadEligibility,
    private readonly accounts: HistoryAccountsFacade,
    private readonly transactions: TransactionRunner,
    private readonly writer: WriteReadBatch,
  ) {}
  async discover(
    scope: TransactionScope,
    principal: AccessContextRequest,
    command: MarkReadCommand,
  ): Promise<readonly string[]> {
    const authorization = await this.eligibility.authorize(scope, principal, command);
    const checked = await this.eligibility.revalidate(scope, authorization);
    return Object.freeze([...checked.permission.resource.conversationAccountIds]);
  }
  async execute(
    scope: TransactionScope,
    principal: AccessContextRequest,
    input: MarkReadInput,
  ): Promise<MarkReadResult> {
    const authorization = await this.eligibility.authorize(scope, principal, input.command);
    const checked = await this.eligibility.revalidate(scope, authorization);
    const accountIds = checked.permission.resource.conversationAccountIds;
    assertReadAccounts(this.transactions, scope, accountIds);
    const relevantIds = await this.writer.relevantAccounts(scope, checked.plan, input.command);
    const accounts = await this.accounts.read(scope, { accountIds: relevantIds });
    const cutoffs = accounts.map((account) => {
      if (account.effectiveCutoff === null) throw new DatabaseUnavailableError();
      return Object.freeze({
        accountId: account.accountId,
        effectiveCutoff: account.effectiveCutoff,
      });
    });
    const current = await this.eligibility.revalidate(scope, authorization);
    const result = await this.writer.execute(scope, input, current, cutoffs);
    await this.eligibility.revalidate(scope, authorization);
    return result;
  }
}

interface CapturedReadRequest {
  readonly headers: LocalMutationHeaders;
  readonly command: MarkReadCommand;
  readonly correlationId: string;
}
class ReadCsrfInvalidError extends DomainError {
  readonly code = 'csrf_invalid';
  readonly kind = 'forbidden';
}

@Injectable()
export class MarkReadUseCase {
  constructor(
    private readonly mutations: DialogActionMutations,
    private readonly transactions: TransactionRunner,
    private readonly operation: MarkReadOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: MarkReadCommand,
    correlationId: string,
  ): Promise<MarkReadResult> {
    const input: CapturedReadRequest = Object.freeze({
      headers: Object.freeze({ ...headers }),
      command: captureReadCommand(command),
      correlationId,
    });
    let accounts = await this.discover(input);
    for (let replan = 0; replan <= 3; replan += 1) {
      try {
        return await this.write(input, accounts);
      } catch (error: unknown) {
        if (!(error instanceof HistoryAccountPlanChangedError)) throw error;
        if (replan === 3) throw new DatabaseUnavailableError();
        accounts = error.accountIds;
      }
    }
    throw new DatabaseUnavailableError();
  }
  private async prepare(headers: LocalMutationHeaders): Promise<object> {
    const preparation = await this.mutations.prepareRead(headers);
    if (preparation.kind === 'read_session_unavailable') {
      throw new ReadCsrfInvalidError('Access denied.');
    }
    return preparation.intent;
  }
  private async discover(input: CapturedReadRequest): Promise<readonly string[]> {
    const intent = await this.prepare(input.headers);
    try {
      const binding = this.mutations.resolve(intent),
        proof = this.mutations.proof(intent);
      return await this.transactions.run(
        {
          admission: proof,
          operationId: 'message:read:discover',
          locks: messageReadLocks(binding.tenantId, input.command.subjectId, []),
        },
        async (scope) => {
          const principal = await this.mutations.credentials.principal(
            scope,
            proof,
            input.command.subjectId,
          );
          const ids = await this.operation.discover(scope, principal, input.command);
          await this.mutations.revalidate(scope, intent);
          return ids;
        },
      );
    } finally {
      this.mutations.finish(intent);
    }
  }
  private async write(
    input: CapturedReadRequest,
    accounts: readonly string[],
  ): Promise<MarkReadResult> {
    const intent = await this.prepare(input.headers);
    try {
      const binding = this.mutations.resolve(intent),
        proof = this.mutations.proof(intent);
      const current = Object.freeze({
        binding,
        command: input.command,
        correlationId: input.correlationId,
      });
      return await this.transactions.run(
        {
          admission: proof,
          operationId: 'message:read',
          locks: messageReadLocks(binding.tenantId, input.command.subjectId, accounts),
        },
        async (scope) => {
          const principal = await this.mutations.credentials.principal(
            scope,
            proof,
            input.command.subjectId,
          );
          const result = await this.operation.execute(scope, principal, current);
          await this.mutations.revalidate(scope, intent);
          return result;
        },
      );
    } finally {
      this.mutations.finish(intent);
    }
  }
}
