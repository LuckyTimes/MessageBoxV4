import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ListDialogsOperation } from './list-dialogs.operation.js';
import { ListCursor } from './list-cursor.js';
import {
  serializeVisibleDialog,
  type DialogListQuery,
  type DialogListResult,
} from './dialog-list.js';

@Injectable()
export class ListDialogsUseCase {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: ListDialogsOperation,
    private readonly cursors: ListCursor,
  ) {}

  execute(proof: unknown, query: DialogListQuery): Promise<DialogListResult> {
    const tenantId = this.authentication.resolve(proof).tenantId;
    const input = Object.freeze({ ...query, groupIds: Object.freeze([...query.groupIds]) });
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'dialogs:list',
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'exclusive',
          },
        ],
      },
      (scope) => this.page(scope, proof, input),
    );
  }

  private async page(
    scope: TransactionScope,
    proof: unknown,
    query: DialogListQuery,
  ): Promise<DialogListResult> {
    const read = await this.operation.execute(scope, proof, query);
    const page = this.cursors.page({
      context: {
        authority: read.authority,
        purpose: 'dialogs',
        scope: { kind: 'local_cookie' },
        query: {
          q: query.q,
          queue: null,
          groupIds: query.groupIds.join(','),
          accountId: query.accountId,
          mode: query.mode,
        },
      },
      orderedItems: read.snapshot.items,
      serializeVisibleItem: serializeVisibleDialog,
      cursor: query.cursor === '' ? undefined : query.cursor,
      nowEpochSeconds: read.snapshot.nowEpochSeconds,
    });
    await this.operation.revalidate(scope, read.plan);
    return Object.freeze({ items: page.items, next_cursor: page.nextCursor });
  }
}
