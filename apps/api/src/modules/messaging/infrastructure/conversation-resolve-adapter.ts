import { Inject, Injectable, type Provider } from '@nestjs/common';
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ConversationResolveChannel,
  ConversationResolveStore,
  ResolveConversationUseCase,
} from '../application/conversation-resolve.js';
import { ConversationResolveAccounts } from '../application/conversation-resolve-accounts.js';
import { ResolveConversationMutation } from '../application/conversation-resolve-mutation.js';
import { SessionStateReader } from '../application/session-state.facade.js';
import {
  ConversationResolveCreationDenied,
  ConversationResolveProvider,
  type CanonicalDirectIdentity,
  type ConversationResolveCandidate,
} from '../domain/conversation-resolve.js';
import { CurrentConversationResolveChannel } from './current-conversation-resolve-channel.js';
import { CurrentConversationResolveProvider } from './current-conversation-resolve-provider.js';
import { inboundId } from './inbound-identity.js';
import { conversations } from './persistence/conversations.table.js';
import { subjects } from './persistence/subjects.table.js';

@Injectable()
export class PostgresConversationResolveStore extends ConversationResolveStore {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly states: SessionStateReader,
  ) {
    super();
  }

  async find(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<ConversationResolveCandidate | undefined> {
    const tenantId = scope.tenantId;
    const peer = { messenger: identity.provider, external_peer_id: identity.peerId };
    const [row] = await this.accountDatabase(scope, accountId)
      .select({
        conversationId: conversations.id,
        subjectId: subjects.id,
        subjectVersion: subjects.version,
        assignmentVersion: subjects.assignmentVersion,
        dialogGeneration: subjects.dialogGeneration,
      })
      .from(conversations)
      .innerJoin(
        subjects,
        and(
          eq(subjects.tenantId, conversations.tenantId),
          eq(subjects.id, conversations.subjectId),
        ),
      )
      .where(
        and(
          eq(conversations.tenantId, tenantId),
          eq(conversations.accountId, accountId),
          eq(conversations.externalId, identity.conversationId),
          eq(conversations.kind, 'direct'),
          sql`${conversations.identity} @> ${JSON.stringify(peer)}::jsonb`,
          isNull(subjects.archivedAt),
        ),
      );
    return row;
  }

  private accountDatabase(scope: TransactionScope, accountId: string) {
    const tenantId = scope.tenantId;
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    const binding = this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }

  newSubjectIds(
    tenantId: string,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): readonly [string, ...string[]] {
    const key = (id: string) => inboundId([tenantId, accountId, 'subject', id]);
    return [
      key(identity.conversationId),
      ...(identity.alternateId ? [key(identity.alternateId)] : []),
    ];
  }

  async create(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<ConversationResolveCandidate | undefined> {
    const tenantId = scope.tenantId;
    const [subjectId, ...aliases] = this.newSubjectIds(tenantId, accountId, identity);
    for (const resourceId of [subjectId, ...aliases]) {
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId,
        mode: 'exclusive',
      });
    }
    const db = this.accountDatabase(scope, accountId);
    if (await this.hasIdentity(scope, accountId, identity)) return undefined;
    const conversationId = inboundId([
      tenantId,
      accountId,
      'conversation',
      identity.conversationId,
    ]);
    const [subject] = await db
      .insert(subjects)
      .values({ id: subjectId, tenantId, kind: 'conversation', displayName: 'New conversation' })
      .onConflictDoNothing({ target: subjects.id })
      .returning({ id: subjects.id });
    if (!subject) return undefined;
    await this.insertConversation(db, { subjectId, conversationId, accountId, tenantId }, identity);
    return {
      conversationId,
      subjectId,
      subjectVersion: 0,
      assignmentVersion: 0,
      dialogGeneration: 0,
    };
  }

  private async insertConversation(
    db: ReturnType<PostgresConversationResolveStore['accountDatabase']>,
    ids: { subjectId: string; conversationId: string; accountId: string; tenantId: string },
    identity: CanonicalDirectIdentity,
  ): Promise<void> {
    const { subjectId, conversationId, accountId, tenantId } = ids;
    const [conversation] = await db
      .insert(conversations)
      .values({
        id: conversationId,
        tenantId,
        subjectId,
        accountId,
        externalId: identity.conversationId,
        identity: {
          messenger: identity.provider,
          external_peer_id: identity.peerId,
          ...(identity.phone ? { phone: identity.phone } : {}),
        },
        kind: 'direct',
      })
      .onConflictDoNothing({
        target: [conversations.tenantId, conversations.accountId, conversations.externalId],
      })
      .returning({ id: conversations.id });
    if (!conversation) throw new ConversationResolveCreationDenied();
  }

  private async hasIdentity(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<boolean> {
    const tenantId = scope.tenantId;
    const db = this.accountDatabase(scope, accountId);
    const keys = [identity.conversationId, ...(identity.alternateId ? [identity.alternateId] : [])];
    const [existing] = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, tenantId),
          eq(conversations.accountId, accountId),
          or(
            inArray(conversations.externalId, keys),
            identity.provider === 'whatsapp' && identity.phone
              ? sql`${conversations.identity} @> ${JSON.stringify({ messenger: 'whatsapp', phone: identity.phone })}::jsonb`
              : undefined,
          ),
        ),
      )
      .limit(1);
    return existing !== undefined;
  }

  async allows(
    scope: TransactionScope,
    proof: unknown,
    candidate: ConversationResolveCandidate,
  ): Promise<boolean> {
    const state = await this.states.findCurrent(scope, proof, candidate.subjectId);
    return (
      state?.subject_id === candidate.subjectId &&
      state.subject_version === candidate.subjectVersion &&
      state.assignment_version === candidate.assignmentVersion &&
      state.dialog_generation === candidate.dialogGeneration
    );
  }
}

export { CurrentConversationResolveChannel };

export const conversationResolveProviders: readonly Provider[] = [
  ResolveConversationUseCase,
  ConversationResolveAccounts,
  ResolveConversationMutation,
  { provide: ConversationResolveChannel, useClass: CurrentConversationResolveChannel },
  { provide: ConversationResolveProvider, useClass: CurrentConversationResolveProvider },
  { provide: ConversationResolveStore, useClass: PostgresConversationResolveStore },
];
