import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { resolveWorkspaceRead } from './private-delivery-credentials.js';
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

  async execute(credential: unknown, query: DialogListQuery): Promise<DialogListResult> {
    const { read, tenantId } = resolveWorkspaceRead(credential, this.authentication);
    const input = Object.freeze({ ...query, groupIds: Object.freeze([...query.groupIds]) });
    // Uncapped account discovery and the unread snapshot require T10X throughout.
    // A session transition can take T10S + T30X. T10S alone cannot freeze this list.
    const snapshot = await this.transactions.run(
      {
        admission: read.proof,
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
      async (scope) => {
        const { plan, authority, snapshot, cursorScope } = await this.operation.execute(
          scope,
          credential,
          input,
        );
        await this.operation.revalidate(scope, plan);
        return { authority, snapshot, cursorScope };
      },
    );
    // Only the immutable, ACL-filtered rows cross commit. Hashing every visible
    // field and sealing a cursor do not need a connection or a tenant lock.
    return this.page(snapshot, input);
  }

  private page(
    read: Omit<Awaited<ReturnType<ListDialogsOperation['execute']>>, 'plan'>,
    query: DialogListQuery,
  ): DialogListResult {
    const page = this.cursors.page({
      context: {
        authority: read.authority,
        purpose: 'dialogs',
        scope: { kind: 'local_cookie' },
        query: {
          q: query.q,
          // The shared list codec only has a local scope tag. Its authenticated queue slot
          // is unused by dialogs and binds the cabinet purpose and session without changing local cursors.
          queue: read.cursorScope,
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
    return Object.freeze({ items: page.items, next_cursor: page.nextCursor });
  }
}
