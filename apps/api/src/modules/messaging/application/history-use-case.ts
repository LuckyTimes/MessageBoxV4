import { Injectable } from '@nestjs/common';
import type { MessageBoxHistoryResponse, MessageBoxHistoryResponseWithCalls } from '@app/contracts';
import type { CallHistoryTimelineReader } from './call-history.repository.js';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { HistoryFacade, type HistoryReadQuery, type HistoryIntegratedRead } from './history.js';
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

type LocalHistoryPage<Result> = (
  scope: TransactionScope,
  authorization: object,
  query: HistoryReadQuery,
) => Promise<Result>;

@Injectable()
export class ReadHistoryUseCase extends HistoryFacade {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: HistoryOperation,
    private readonly pages: HistoryPage,
  ) {
    super();
  }

  execute(proof: unknown, query: HistoryReadQuery): Promise<MessageBoxHistoryResponse> {
    return this.readLocal(proof, query, (scope, authorization, prepared) =>
      this.pages.execute(scope, authorization, prepared),
    );
  }

  executeWithCalls(
    proof: unknown,
    query: HistoryReadQuery,
    calls: CallHistoryTimelineReader,
  ): Promise<MessageBoxHistoryResponseWithCalls> {
    return this.readLocal(proof, query, (scope, authorization, prepared) =>
      this.pages.executeWithCalls(scope, authorization, prepared, calls),
    );
  }

  private async readLocal<Result>(
    proof: unknown,
    input: HistoryReadQuery,
    read: LocalHistoryPage<Result>,
  ): Promise<Result> {
    const query = prepareHistoryRead(input);
    const tenantId = this.authentication.resolve(proof).tenantId;
    let accounts = await this.discoverLocal(proof, tenantId, query);
    for (let replan = 0; replan <= 3; replan += 1) {
      try {
        return await this.transactions.run(
          {
            admission: proof,
            operationId: 'history:read',
            locks: historyReadLocks(tenantId, query.subjectId, accounts),
          },
          (scope) => this.localPage(scope, proof, query, read),
        );
      } catch (error: unknown) {
        if (!(error instanceof HistoryAccountPlanChangedError)) throw error;
        if (replan === 3) throw new DatabaseUnavailableError();
        accounts = error.accountIds;
      }
    }
    throw new DatabaseUnavailableError();
  }

  private discoverLocal(
    proof: unknown,
    tenantId: string,
    query: HistoryReadQuery,
  ): Promise<readonly string[]> {
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'history:discover',
        locks: historyReadLocks(tenantId, query.subjectId, []),
      },
      async (scope) => {
        const admission = await this.operation.admitLocal(scope, proof);
        const plan = await this.operation.plan(scope, admission);
        const subject = await this.pages.subject(scope, plan, query.subjectId);
        const authorization = await this.operation.authorizeLocal(scope, admission, subject);
        const current = await this.operation.revalidate(scope, authorization);
        return Object.freeze([...current.subject.conversationAccountIds]);
      },
    );
  }

  private async localPage<Result>(
    scope: TransactionScope,
    proof: unknown,
    query: HistoryReadQuery,
    read: LocalHistoryPage<Result>,
  ): Promise<Result> {
    const admission = await this.operation.admitLocal(scope, proof);
    const plan = await this.operation.plan(scope, admission);
    const subject = await this.pages.subject(scope, plan, query.subjectId);
    const authorization = await this.operation.authorizeLocal(scope, admission, subject);
    const current = await this.operation.revalidate(scope, authorization);
    assertHistoryAccountPlan(this.transactions, scope, current.subject);
    const result = await read(scope, authorization, query);
    await this.operation.revalidate(scope, authorization);
    return result;
  }

  async executeInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<MessageBoxHistoryResponse> {
    const request = prepareIntegratedHistoryRead(input);
    try {
      const authorization = await this.integratedAuthorization(scope, context, request);
      const current = await this.operation.revalidate(scope, authorization);
      assertHistoryAccountPlan(this.transactions, scope, current.subject);
      const result = await this.pages.execute(scope, authorization, request.query);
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
