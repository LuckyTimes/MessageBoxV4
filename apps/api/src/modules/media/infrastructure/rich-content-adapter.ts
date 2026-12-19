import { Injectable, Optional } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AvatarAuthority } from '../application/avatar-authority.js';
import {
  StoryAuthority,
  CurrentRichContentSource,
  type RichContentReadRegistration,
  type RichContentReadSource,
  type RichContentRequest,
  isLocalId,
  matchesRichContentRequest,
  type AvatarReadRequest,
  type StoryIngress,
  type StoryIngressRequest,
  type StoryReadAccess,
  type StoryReadRequest,
  storyAuthorLock,
} from '../application/rich-content.js';

@Injectable()
export class PostgresRichContentAuthority
  extends StoryAuthority
  implements AvatarAuthority, RichContentReadRegistration
{
  private reader: RichContentReadSource | undefined;

  registerReader(reader: RichContentReadSource): void {
    if (this.reader) throw new Error('Rich content reader already registered');
    this.reader = reader;
  }

  private plan(request: RichContentRequest) {
    if (request.operation !== 'ingress' && this.reader) return this.reader.transaction(request);
    return this.source?.transaction(request);
  }
  constructor(
    private readonly transactions: TransactionRunner,
    @Optional() private readonly source?: CurrentRichContentSource,
  ) {
    super();
  }

  override async withScope<T>(
    request: RichContentRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T | null> {
    if (request.operation !== 'ingress' && !validTarget(request)) return null;
    const transaction = await this.plan(request);
    return transaction ? this.transactions.run(transaction, work) : null;
  }

  override async publish(
    request: StoryReadRequest | AvatarReadRequest,
    check: (scope: TransactionScope) => Promise<boolean>,
    write: () => void,
  ): Promise<boolean> {
    if (!validTarget(request)) return false;
    const transaction = await this.plan(request);
    if (!transaction) return false;

    // Keep the authority locks until publication, even after the read transaction commits.
    const input = { ...transaction, timeoutMs: Math.min(transaction.timeoutMs ?? 5000, 5000) };
    return this.transactions.withSessionLocks(input, async (handle) => {
      if (!(await this.transactions.runWithSessionLocks(handle, input, check))) return false;
      this.transactions.assertSessionActive(handle);
      write();
      return true;
    });
  }

  override async read(
    scope: TransactionScope,
    request: StoryReadRequest | AvatarReadRequest,
  ): Promise<StoryReadAccess | null> {
    const source = this.reader ?? this.source;
    if (!source || !validTarget(request)) return null;
    const tenantId = scope.tenantId;
    const { actorId } = this.tenant(scope);
    this.account(scope, request.accountId);
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: request.subjectId,
      mode: 'shared',
    });
    const current = await source.read(scope, request);
    if (
      !current?.authorizationRevision ||
      current.actorId !== actorId ||
      !matchesRichContentRequest(scope, request, current)
    )
      return null;
    if (!this.bindReadAuthor(scope, request.accountId, current)) return null;
    return current;
  }

  private bindReadAuthor(
    scope: TransactionScope,
    accountId: string,
    current: StoryReadAccess,
  ): boolean {
    const authorId = current.author?.id;
    if (!authorId || !isLocalId(authorId)) return current.chatKind !== 'direct';
    this.transactions.assertActive(
      scope,
      storyAuthorLock({ tenantId: scope.tenantId, accountId, authorId }, 'shared'),
    );
    return true;
  }

  override async ingress(
    scope: TransactionScope,
    request: StoryIngressRequest,
  ): Promise<StoryIngress | null> {
    if (!this.source) return null;
    this.tenant(scope);
    const current = await this.source.ingress(scope, request);
    if (
      !current?.authorId ||
      !isLocalId(current.authorId) ||
      !isLocalId(current.account.accountId) ||
      current.account.tenantId !== scope.tenantId
    )
      return null;
    const { accountId, tenantId } = current.account;
    this.account(scope, accountId);
    this.transactions.assertActive(
      scope,
      storyAuthorLock(
        {
          tenantId,
          accountId,
          authorId: current.authorId,
        },
        'exclusive',
      ),
    );
    return current;
  }

  private tenant(scope: TransactionScope) {
    const tenantId = scope.tenantId;
    return this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
  }

  private account(scope: TransactionScope, accountId: string) {
    return this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
  }
}

function validTarget(request: StoryReadRequest | AvatarReadRequest): boolean {
  return (
    [request.accountId, request.subjectId, request.conversationId].every(isLocalId) &&
    (request.participantId === undefined || isLocalId(request.participantId)) &&
    (request.operation !== 'open' || isLocalId(request.storyId))
  );
}
