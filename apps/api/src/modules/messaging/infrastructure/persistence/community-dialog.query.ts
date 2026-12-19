import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { isWhatsAppCommunityId } from '#modules/connections';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CommunityDialogQuery,
  CommunityDialogReader,
  communityPeerId,
  communityPeerKind,
  CurrentCommunityDialogReader,
  type CommunityDialogCandidate,
  type CommunityDialogLookup,
  type CommunityOpenProjection,
  type CommunityOpenTarget,
} from '../../application/community-dialog-reader.js';
import { GetSessionStateUseCase } from '../../application/get-session-state.use-case.js';
import {
  SessionStateReader,
  SessionResourceUnavailableError,
} from '../../application/session-state.facade.js';
import { inboundId } from '../inbound-identity.js';
import { currentSubjectAccess } from './contact-list.query.js';
import { conversations } from './conversations.table.js';
import { subjects } from './subjects.table.js';

@Injectable()
export class PostgresCommunityDialogQuery extends CommunityDialogQuery {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async findScopedGroupId(
    scope: TransactionScope,
    { account, subjectScope }: Parameters<CommunityDialogQuery['findScopedGroupId']>[1],
    facts: CheckedAccessReadPlan,
  ): Promise<string | null> {
    const db = this.accountDatabase(scope, account.accountId);
    const rows = await db
      .select({ id: conversations.externalId })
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
          eq(conversations.tenantId, facts.tenantId),
          eq(conversations.accountId, account.accountId),
          eq(conversations.subjectId, subjectScope.subjectId),
          inArray(conversations.kind, ['group', 'channel']),
          sql`${conversations.identity}->>'messenger' = 'whatsapp'`,
          sql`${conversations.identity}->>'external_peer_id' = ${conversations.externalId}`,
          isNull(subjects.archivedAt),
          currentSubjectAccess(facts),
        ),
      )
      .limit(2);
    return rows.length === 1 ? (rows[0]?.id ?? null) : null;
  }

  async find(
    scope: TransactionScope,
    input: CommunityDialogLookup | CommunityOpenTarget,
    facts: CheckedAccessReadPlan,
  ): Promise<CommunityDialogCandidate | undefined> {
    const db = this.accountDatabase(scope, input.account.accountId);
    const peerId = communityPeerId(input);
    const [row] = await db
      .select({
        subjectId: subjects.id,
        conversationId: conversations.id,
        generation: subjects.dialogGeneration,
        version: subjects.version,
        assignmentVersion: subjects.assignmentVersion,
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
          eq(conversations.tenantId, facts.tenantId),
          eq(conversations.accountId, input.account.accountId),
          eq(conversations.externalId, peerId),
          eq(conversations.kind, communityPeerKind(peerId)),
          sql`${conversations.identity}->>'messenger' = 'whatsapp'`,
          sql`${conversations.identity}->>'external_peer_id' = ${peerId}`,
          isNull(subjects.archivedAt),
          'destination' in input && input.destination.kind === 'root'
            ? eq(subjects.dialogGeneration, input.destination.generation)
            : undefined,
          'sourceSubjectId' in input
            ? ne(subjects.id, input.sourceSubjectId)
            : input.subjectScope.kind === 'dialog_iframe'
              ? eq(subjects.id, input.subjectScope.subjectId)
              : undefined,
          currentSubjectAccess(facts),
        ),
      );
    return row;
  }

  async findOpenPeers(
    scope: TransactionScope,
    input: CommunityOpenProjection,
    facts: CheckedAccessReadPlan,
  ): Promise<readonly string[]> {
    const { tenantId } = scope;
    // Subject writers hold at least a shared tenant fence. This read holds it exclusively.
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    });
    const db = this.accountDatabase(scope, input.account.accountId);
    const rows = await db
      .select({ peerId: conversations.externalId, kind: conversations.kind })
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
          eq(conversations.tenantId, facts.tenantId),
          eq(conversations.accountId, input.account.accountId),
          inArray(conversations.externalId, [...input.peers]),
          input.rootRevision === null
            ? inArray(conversations.kind, ['group', 'channel'])
            : eq(conversations.kind, 'group'),
          sql`${conversations.identity}->>'messenger' = 'whatsapp'`,
          sql`${conversations.identity}->>'external_peer_id' = ${conversations.externalId}`,
          isNull(subjects.archivedAt),
          input.rootRevision === null
            ? undefined
            : eq(subjects.dialogGeneration, input.rootRevision),
          ne(subjects.id, input.sourceSubjectId),
          currentSubjectAccess(facts),
        ),
      );
    return rows
      .filter(
        ({ peerId, kind }) =>
          (kind === 'group' || kind === 'channel') && isWhatsAppCommunityId(peerId, kind),
      )
      .map(({ peerId }) => peerId);
  }

  newSubjectId(input: CommunityOpenTarget): string {
    return inboundId([
      input.account.tenantId,
      input.account.accountId,
      'subject',
      input.destination.peerId,
    ]);
  }

  async createUnassigned(scope: TransactionScope, input: CommunityOpenTarget): Promise<boolean> {
    const { accountId } = input.account;
    const { tenantId } = scope;
    const { peerId } = input.destination;
    const subjectId = this.newSubjectId(input);
    const db = this.creationDatabase(scope, accountId, subjectId);
    // Archived, rebound or differently typed rows still own their external identity.
    const [occupied] = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, tenantId),
          eq(conversations.accountId, accountId),
          eq(conversations.externalId, peerId),
        ),
      );
    if (occupied) return false;
    const [subject] = await db
      .insert(subjects)
      .values({
        id: subjectId,
        tenantId,
        kind: 'conversation',
        displayName: peerId,
      })
      .onConflictDoNothing()
      .returning({ id: subjects.id });
    if (!subject) return false;
    const [conversation] = await db
      .insert(conversations)
      .values({
        id: inboundId([tenantId, accountId, 'conversation', peerId]),
        tenantId,
        accountId,
        subjectId,
        externalId: peerId,
        kind: communityPeerKind(peerId),
        identity: { messenger: 'whatsapp', external_peer_id: peerId, username: null, phone: null },
      })
      .onConflictDoNothing()
      .returning({ id: conversations.id });
    if (!conversation) throw new SessionResourceUnavailableError();
    return true;
  }

  private creationDatabase(scope: TransactionScope, accountId: string, subjectId: string) {
    const { tenantId } = scope;
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    return this.accountDatabase(scope, accountId);
  }

  private accountDatabase(scope: TransactionScope, accountId: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

export const sessionReadExports = [SessionStateReader, CommunityDialogReader];
export const sessionReadProviders = [
  GetSessionStateUseCase,
  { provide: CommunityDialogReader, useClass: CurrentCommunityDialogReader },
  { provide: CommunityDialogQuery, useClass: PostgresCommunityDialogQuery },
];
