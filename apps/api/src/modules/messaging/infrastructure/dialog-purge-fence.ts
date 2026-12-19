import { Inject, Injectable } from '@nestjs/common';
import { and, eq, exists, or, sql } from 'drizzle-orm';
import type { NativeInboundEnvelope } from '#modules/connections';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DeliveryDiscovery } from '../application/delivery-observations.js';
import type { DeliveryClaim, DeliveryCorrelation } from './delivery-observation-correlation.js';
import {
  currentLocalAttempt,
  localAttemptProof,
  type LocalAttemptProof,
} from './dialog-purge-delivery.js';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import type { CreationEvidence } from '../application/inbound-creation.repository.js';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { conversations } from './persistence/conversations.table.js';
import {
  dialogPurgeBoundaries,
  dialogPurgeTombstones,
  dialogPurgeRoutes,
} from './persistence/dialog-purge-state.js';

type Route = Readonly<
  { accountId: string } & ({ conversationId: string } | { externalConversationId: string })
>;
type RouteState = Readonly<{ subjectId: string; purged: boolean }>;

@Injectable()
export class DialogPurgeFence {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {}

  async deliveryDiscovery(
    scope: TransactionScope,
    state: DeliveryCorrelation,
    claim: DeliveryClaim,
    discovery: DeliveryDiscovery,
  ): Promise<DeliveryDiscovery> {
    const current = await this.route(scope, claim);
    const subjectIds = [
      ...new Set([
        ...discovery.subjectIds,
        ...state.rows.map((row) => row.routeSubjectId),
        ...(current === null ? [] : [current.subjectId]),
      ]),
    ].sort();
    return { subjectIds, fingerprint: JSON.stringify([discovery.fingerprint, subjectIds]) };
  }

  async requireDeliveryClosure(
    scope: TransactionScope,
    state: DeliveryCorrelation,
    claim: DeliveryClaim,
  ): Promise<void> {
    const routes = new Set([
      claim.conversationId,
      ...state.rows.map(({ origin }) => origin.conversationId),
    ]);
    const proof = routes.size === 1 ? localAttemptProof(state, claim) : undefined;
    for (const conversationId of routes) {
      await this.requireDelivery(scope, { accountId: claim.accountId, conversationId }, proof);
    }
  }

  async requireDelivery(
    scope: TransactionScope,
    route: Pick<DeliveryClaim, 'accountId' | 'conversationId'>,
    proof?: LocalAttemptProof,
  ): Promise<void> {
    const current = await this.route(scope, route);
    if (!current) return;
    this.lockSubject(scope, current.subjectId);
    if (!current.purged) return;
    if (
      proof?.tenantId !== scope.tenantId ||
      proof.accountId !== route.accountId ||
      proof.conversationId !== route.conversationId ||
      !(await currentLocalAttempt(
        this.connection(scope, route.accountId),
        current.subjectId,
        proof,
      ))
    )
      throw new DeliveryEvidenceUnavailableError();
  }

  async requireIngress(
    scope: TransactionScope,
    accountId: string,
    event: NativeInboundEnvelope,
    admission?: { ignored: boolean; creation: CreationEvidence | undefined },
  ): Promise<void> {
    if (event.kind === 'call') await this.requireCall(scope, accountId, event);
    const peer = inboundPeer(event);
    if (peer === null) return;
    const current = await this.route(scope, { accountId, externalConversationId: peer });
    if (!current) return;
    if (admission?.ignored) {
      if (current.purged) throw new InboundIdentityConflictError();
      return;
    }
    this.lockSubject(scope, current.subjectId);
    if (
      current.purged &&
      !allowsCreation(admission?.creation, event, {
        accountId,
        subjectId: current.subjectId,
        tenantId: scope.tenantId,
      })
    )
      throw new InboundIdentityConflictError();
  }
  private async requireCall(
    scope: TransactionScope,
    accountId: string,
    event: Extract<NativeInboundEnvelope, { kind: 'call' }>,
  ) {
    const t = dialogPurgeTombstones;
    const tenantId = scope.tenantId;
    const binding = this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    const rows = await this.database
      .resolve(scope, binding)
      .select({ id: t.id })
      .from(t)
      .where(
        and(
          eq(t.tenantId, tenantId),
          eq(t.accountId, accountId),
          eq(t.kind, 'call'),
          eq(t.identityId, event.payload.call_id),
          eq(t.nativeGeneration, event.payload.generation),
        ),
      )
      .limit(1);
    if (rows.length) throw new InboundIdentityConflictError();
  }

  private lockSubject(scope: TransactionScope, subjectId: string): void {
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
  }

  private connection(scope: TransactionScope, accountId: string): DatabaseConnection {
    const { tenantId } = scope;
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }

  private async route(scope: TransactionScope, route: Route): Promise<RouteState | null> {
    const { tenantId } = scope;
    const db = this.connection(scope, route.accountId);
    const c = conversations;
    const [row] = await db
      .select({ subjectId: c.subjectId, purged: purgeProof(db) })
      .from(c)
      .where(
        and(
          eq(c.tenantId, tenantId),
          eq(c.accountId, route.accountId),
          'conversationId' in route
            ? eq(c.id, route.conversationId)
            : eq(c.externalId, route.externalConversationId),
        ),
      )
      .limit(1);
    return row ?? null;
  }
}

function inboundPeer(event: NativeInboundEnvelope): string | null {
  switch (event.kind) {
    case 'message':
    case 'status':
    case 'call':
    case 'read_receipt':
    case 'conversation':
      return event.payload.external_conversation_id;
    case 'account':
    case 'history':
    case 'contact_story':
      return null;
  }
}

function purgeProof(db: DatabaseConnection) {
  const b = dialogPurgeBoundaries;
  const r = dialogPurgeRoutes;
  const t = dialogPurgeTombstones;
  const c = conversations;
  const boundary = db
    .select({ one: sql`1` })
    .from(b)
    .where(and(eq(b.tenantId, c.tenantId), eq(b.subjectId, c.subjectId)));
  const route = db
    .select({ one: sql`1` })
    .from(r)
    .where(
      and(eq(r.tenantId, c.tenantId), eq(r.accountId, c.accountId), eq(r.conversationId, c.id)),
    );
  const tombstone = db
    .select({ one: sql`1` })
    .from(t)
    .where(
      and(
        eq(t.tenantId, c.tenantId),
        eq(t.accountId, c.accountId),
        eq(t.conversationId, c.id),
        eq(t.kind, 'message'),
      ),
    );
  return sql<boolean>`${or(exists(boundary), exists(route), exists(tombstone))}`;
}

function allowsCreation(
  evidence: CreationEvidence | undefined,
  event: NativeInboundEnvelope,
  current: { accountId: string; subjectId: string; tenantId: string },
) {
  if (!evidence || event.kind !== 'message') return false;
  const { route } = evidence.binding;
  return (
    evidence.nativeMessageId === event.payload.external_message_id &&
    route.tenantId === current.tenantId &&
    route.accountId === current.accountId &&
    route.subjectId === current.subjectId &&
    route.peerId === event.payload.external_conversation_id
  );
}
