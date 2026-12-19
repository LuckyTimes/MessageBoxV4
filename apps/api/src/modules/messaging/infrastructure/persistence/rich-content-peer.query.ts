import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  RichContentPeerFacade,
  type RichContentPeerTarget,
  type RichContentPeer,
} from '../../application/rich-content-peer.facade.js';
import { currentSubjectAccess } from './contact-list.query.js';
import { conversations } from './conversations.table.js';
import { subjects } from './subjects.table.js';

const identity = z.object({
  messenger: z.enum(['whatsapp', 'max']),
  external_peer_id: z.string().max(128),
});

function matchesPeer(provider: 'whatsapp' | 'max', peer: string, conversation: string): boolean {
  if (provider === 'whatsapp')
    return peer === conversation && /^[0-9]+@(?:s\.whatsapp\.net|lid)$/u.test(peer);
  return /^[1-9][0-9]{0,18}$/u.test(peer) && /^[1-9][0-9]{0,18}$/u.test(conversation);
}

function findDirectPeers(
  db: DatabaseConnection,
  facts: CheckedAccessReadPlan,
  target: RichContentPeerTarget,
) {
  // The story store authenticates this canonical author by subject and account. A second
  // direct peer under the same tuple makes that attribution ambiguous at read time.
  return db
    .select({
      id: conversations.id,
      identity: conversations.identity,
      external: conversations.externalId,
      name: subjects.displayName,
      version: subjects.version,
      assignment: subjects.assignmentVersion,
    })
    .from(conversations)
    .innerJoin(
      subjects,
      and(eq(subjects.tenantId, conversations.tenantId), eq(subjects.id, conversations.subjectId)),
    )
    .where(
      and(
        eq(conversations.tenantId, facts.tenantId),
        eq(conversations.subjectId, target.subjectId),
        eq(conversations.accountId, target.accountId),
        eq(conversations.kind, 'direct'),
        eq(subjects.dialogGeneration, target.expectedGeneration),
        isNull(subjects.archivedAt),
        currentSubjectAccess(facts),
      ),
    )
    .limit(2);
}

@Injectable()
export class PostgresRichContentPeer extends RichContentPeerFacade {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly reads: AccessReadFacade,
  ) {
    super();
  }

  async find(
    scope: TransactionScope,
    plan: unknown,
    target: RichContentPeerTarget,
  ): Promise<RichContentPeer | null> {
    const binding = this.assertFences(scope, target);
    const facts = await this.reads.revalidate(scope, plan);
    if (!facts.isTenantAdmin && !facts.permittedAccountIds.includes(target.accountId)) return null;
    const rows = await findDirectPeers(this.database.resolve(scope, binding), facts, target);
    const [row] = rows;
    if (rows.length !== 1 || row?.id !== target.conversationId) return null;
    const parsed = identity.safeParse(row.identity);
    if (!parsed.success) return null;
    const { messenger, external_peer_id: peer } = parsed.data;
    if (!matchesPeer(messenger, peer, row.external)) return null;
    await this.reads.revalidate(scope, plan);
    return Object.freeze({
      provider: messenger,
      nativeConversationId: row.external,
      nativePeerId: peer,
      displayName: row.name,
      subjectVersion: row.version,
      assignmentVersion: row.assignment,
    });
  }

  private assertFences(scope: TransactionScope, target: RichContentPeerTarget) {
    const { tenantId } = scope;
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: target.accountId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: target.subjectId,
      mode: 'shared',
    });
    return binding;
  }
}
