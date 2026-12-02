import { Inject, Injectable, type Provider } from '@nestjs/common';
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { AccessFacade, SendEligibilityFacade } from '#modules/access';
import {
  ConnectionFacade,
  ProviderDirectResolve,
  type NativeAccountBinding,
  type ProviderAccount,
  type ProviderDirectResolveRoute,
} from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ConversationResolveChannel,
  ConversationResolveStore,
  ResolveConversationUseCase,
  type ResolveChannel,
} from '../application/conversation-resolve.js';
import { ResolveConversationMutation } from '../application/conversation-resolve-mutation.js';
import { SessionStateReader } from '../application/session-state.facade.js';
import {
  ConversationResolveCreationDenied,
  ConversationResolveProvider,
  type CanonicalDirectIdentity,
  type ConversationResolveAddress,
  type ConversationResolveCandidate,
  type ConversationResolveCapabilities,
  type ConversationResolveLookup,
} from '../domain/conversation-resolve.js';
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

function isCurrentAccount(
  account: ProviderAccount | null,
  scope: TransactionScope,
  accountId: string,
): account is ProviderAccount & { nativeBinding: NativeAccountBinding } {
  return (
    account !== null &&
    account.tenantId === scope.tenantId &&
    account.id === accountId &&
    account.enabled &&
    !account.archived &&
    account.nativeConnected === true &&
    account.nativeBinding !== null
  );
}

@Injectable()
export class CurrentConversationResolveChannel extends ConversationResolveChannel {
  constructor(
    private readonly access: AccessFacade,
    private readonly sendEligibility: SendEligibilityFacade,
    private readonly connections: ConnectionFacade,
    private readonly authentication: LocalAuthenticationFacade,
  ) {
    super();
  }

  tenantId(proof: unknown): string {
    return this.authentication.resolve(proof).tenantId;
  }

  async find(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<ResolveChannel | null> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const account = await this.connections.findCurrent(scope, accountId);
    if (!isCurrentAccount(account, scope, accountId)) return null;
    const eligible = await this.sendEligibility.candidates(scope, context, {
      accountIds: [accountId],
    });
    if (!eligible.accountIds.includes(accountId)) return null;
    const { connectorId, companyId, nativeAccountId, profile } = account.nativeBinding;
    const route: ProviderDirectResolveRoute = Object.freeze({
      account: Object.freeze({
        tenantId: scope.tenantId,
        accountId,
        provider: account.provider,
        accountGeneration: account.accountGeneration,
        configVersion: account.configVersion,
        resourceRevision: account.resourceRevision,
      }),
      connectorId,
      companyId,
      nativeAccountId,
      profile,
    });
    return Object.freeze({
      account: route.account,
      route,
      accessRevision: eligible.accessRevision,
      accessConfigVersion: eligible.accessConfigVersion,
    });
  }
}

@Injectable()
export class CurrentConversationResolveProvider extends ConversationResolveProvider {
  constructor(private readonly runtime: ProviderDirectResolve) {
    super();
  }

  capabilities(
    _account: ProviderDirectResolveRoute['account'],
    kind: ConversationResolveAddress['kind'],
    route: ProviderDirectResolveRoute,
  ): ConversationResolveCapabilities | null {
    return this.runtime.current(route, kind);
  }

  lookup(input: ConversationResolveLookup): Promise<unknown> {
    return this.runtime.lookup(input.route, input.address, input.runtimeEpoch, input.signal);
  }
}

export const conversationResolveProviders: readonly Provider[] = [
  ResolveConversationUseCase,
  ResolveConversationMutation,
  { provide: ConversationResolveChannel, useClass: CurrentConversationResolveChannel },
  { provide: ConversationResolveProvider, useClass: CurrentConversationResolveProvider },
  { provide: ConversationResolveStore, useClass: PostgresConversationResolveStore },
];
