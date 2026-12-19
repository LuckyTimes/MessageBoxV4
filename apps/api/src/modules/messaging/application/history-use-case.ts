import { Inject, Injectable } from '@nestjs/common';
import type { MessageBoxHistoryResponse, MessageBoxHistoryResponseWithCalls } from '@app/contracts';
import { CallHistoryTimelineReader } from './call-history.repository.js';
import { resolveWorkspaceRead, type WorkspaceRead } from './private-delivery-credentials.js';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  HistoryFacade,
  HistoryCallHistoryUnavailableError,
  type HistoryReadQuery,
  type HistoryIntegratedRead,
} from './history.js';
import { HistoryOperation } from './history-operation.js';
import { HistoryPage } from './history-page.js';
import {
  prepareHistoryRead,
  prepareIntegratedHistoryRead,
  historyReadLocks,
  assertHistoryAccountPlan,
  HistoryAccountPlanChangedError,
  unavailableHistoryPlan,
} from './history-planning.js';

type ReadPage<Result> = (
  scope: TransactionScope,
  authorization: object,
  query: HistoryReadQuery,
) => Promise<Result>;

@Injectable()
export class ReadHistoryUseCase extends HistoryFacade {
  @Inject(CallHistoryTimelineReader)
  private readonly callHistory: CallHistoryTimelineReader | null = null;

  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: HistoryOperation,
    private readonly pages: HistoryPage,
  ) {
    super();
  }

  execute(proof: unknown, query: HistoryReadQuery): Promise<MessageBoxHistoryResponse> {
    return this.readWorkspace(proof, query, (scope, authorization, prepared) =>
      this.pages.execute(scope, authorization, prepared),
    );
  }

  executeWithCalls(
    proof: unknown,
    query: HistoryReadQuery,
    calls: CallHistoryTimelineReader,
  ): Promise<MessageBoxHistoryResponseWithCalls> {
    return this.readWorkspace(proof, query, (scope, authorization, prepared) =>
      this.pages.executeWithCalls(scope, authorization, prepared, calls),
    );
  }

  private async readWorkspace<Result>(
    credential: unknown,
    input: HistoryReadQuery,
    read: ReadPage<Result>,
  ): Promise<Result> {
    const query = prepareHistoryRead(input);
    const { read: source, tenantId } = resolveWorkspaceRead(credential, this.authentication);
    let accounts = await this.discoverWorkspace(source, tenantId, query);
    for (let replan = 0; replan <= 3; replan += 1) {
      try {
        return await this.transactions.run(
          {
            admission: source.proof,
            operationId: 'history:read',
            locks: historyReadLocks(tenantId, query.subjectId, accounts),
          },
          (scope) => this.workspacePage(scope, source, query, read),
        );
      } catch (error: unknown) {
        if (!(error instanceof HistoryAccountPlanChangedError)) throw error;
        if (replan === 3) throw new DatabaseUnavailableError();
        accounts = error.accountIds;
      }
    }
    throw new DatabaseUnavailableError();
  }

  private discoverWorkspace(
    source: WorkspaceRead,
    tenantId: string,
    query: HistoryReadQuery,
  ): Promise<readonly string[]> {
    return this.transactions.run(
      {
        admission: source.proof,
        operationId: 'history:discover',
        locks: historyReadLocks(tenantId, query.subjectId, []),
      },
      async (scope) => {
        const admission = await this.operation.admitWorkspace(scope, source);
        const plan = await this.operation.plan(scope, admission);
        const subject = await this.pages.subject(scope, plan, query.subjectId);
        const authorization = await this.operation.authorizeWorkspace(scope, admission, subject);
        const current = await this.operation.revalidate(scope, authorization);
        return Object.freeze([...current.subject.conversationAccountIds]);
      },
    );
  }

  private async workspacePage<Result>(
    scope: TransactionScope,
    source: WorkspaceRead,
    query: HistoryReadQuery,
    read: ReadPage<Result>,
  ): Promise<Result> {
    const admission = await this.operation.admitWorkspace(scope, source);
    const plan = await this.operation.plan(scope, admission);
    const subject = await this.pages.subject(scope, plan, query.subjectId);
    const authorization = await this.operation.authorizeWorkspace(scope, admission, subject);
    const current = await this.operation.revalidate(scope, authorization);
    assertHistoryAccountPlan(this.transactions, scope, current.subject);
    const result = await read(scope, authorization, query);
    await this.operation.revalidate(scope, authorization);
    return result;
  }

  executeInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<MessageBoxHistoryResponse> {
    return this.readIntegrated(scope, context, input, (tx, authorization, query) =>
      this.pages.execute(tx, authorization, query),
    );
  }

  executeWithCallsInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<MessageBoxHistoryResponseWithCalls> {
    const reader = this.callHistory;
    if (reader === null) throw new HistoryCallHistoryUnavailableError();
    return this.readIntegrated(scope, context, input, (tx, authorization, query) =>
      this.pages.executeWithCalls(tx, authorization, query, reader),
    );
  }

  private async readIntegrated<Result>(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
    read: ReadPage<Result>,
  ): Promise<Result> {
    const request = prepareIntegratedHistoryRead(input);
    try {
      const authorization = await this.integratedAuthorization(scope, context, request);
      const current = await this.operation.revalidate(scope, authorization);
      assertHistoryAccountPlan(this.transactions, scope, current.subject);
      const result = await read(scope, authorization, request.query);
      await this.operation.revalidate(scope, authorization);
      return result;
    } catch (error: unknown) {
      unavailableHistoryPlan(error);
    }
  }

  async discoverInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<readonly string[]> {
    const request = prepareIntegratedHistoryRead(input);
    const authorization = await this.integratedAuthorization(scope, context, request);
    const current = await this.operation.revalidate(scope, authorization);
    return Object.freeze([...current.subject.conversationAccountIds]);
  }

  private async integratedAuthorization(
    scope: TransactionScope,
    context: unknown,
    request: HistoryIntegratedRead,
  ): Promise<object> {
    const admission = await this.operation.admitInScope(scope, context);
    const plan = await this.operation.plan(scope, admission);
    const subject = await this.pages.subject(scope, plan, request.query.subjectId);
    return this.operation.authorizeInScope(scope, admission, subject, request.integrationProof);
  }
}
