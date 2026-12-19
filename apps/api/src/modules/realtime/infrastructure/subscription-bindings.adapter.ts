import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { SubscriptionAuthorityReader } from '#modules/access';
import { CabinetSsoFacade } from '#modules/integrations';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import { subscriptionBindings as bindings } from './persistence/subscription-bindings.table.js';
import { CentrifugoLocalRevocation } from './centrifugo-local-revocation.adapter.js';
import { PrivacyPartitions } from './privacy-partitions.js';

type SignedBinding = Readonly<{
  subject: string;
  tenantId: string;
  actorId: string;
  sessionId: string;
  channel: string;
}>;
type CabinetBinding = Pick<
  typeof bindings.$inferSelect,
  'integrationId' | 'integrationRevision' | 'lineageId' | 'externalHash'
>;

const localSession = {
  integrationId: null,
  integrationRevision: null,
  lineageId: null,
  externalHash: null,
};
const bindingFields = [
  'userId',
  'sessionId',
  'membershipRevision',
  'credentialRevision',
  'authRevision',
  'lifecycleRevision',
  'accessRevision',
  'integrationId',
  'integrationRevision',
  'lineageId',
  'externalHash',
] as const;

@Injectable()
export class PostgresSubscriptionBindings {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly runner: TransactionRunner,
    private readonly authority: SubscriptionAuthorityReader,
  ) {}
  async bind(
    scope: TransactionScope,
    subject: string,
    session: Readonly<{ sessionId: string; userId: string }>,
    cabinet?: CabinetBinding,
  ): Promise<void> {
    const tenantId = scope.tenantId;
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      mode: 'shared',
      resourceId: tenantId,
      tenantId,
    });
    const authority = await this.authority.load(scope);
    if (binding.actorId !== authority.actorUserId || authority.actorUserId !== session.userId)
      throw new DatabaseUnavailableError();
    const db = this.database.resolve(scope, binding);
    const values = {
      tenantId,
      ...session,
      brokerSubject: subject,
      membershipRevision: authority.membershipRevision,
      credentialRevision: authority.credentialRevision,
      authRevision: authority.authRevision,
      lifecycleRevision: authority.lifecycleRevision,
      accessRevision: authority.accessRevision,
      ...(cabinet ?? localSession),
    };
    const added = await db
      .insert(bindings)
      .values({ id: randomUUID(), ...values })
      .onConflictDoNothing({ target: bindings.brokerSubject })
      .returning({ id: bindings.id });
    if (added.length === 1) return;
    const [existing] = await db
      .select()
      .from(bindings)
      .where(
        and(
          eq(bindings.tenantId, tenantId),
          eq(bindings.brokerSubject, subject),
          isNull(bindings.disconnectedAt),
        ),
      );
    if (!existing || !bindingFields.every((field) => existing[field] === values[field]))
      throw new DatabaseUnavailableError();
  }
}

@Injectable()
export class RealtimeSubscriptionBindings {
  constructor(
    private readonly grants: CentrifugoLocalRevocation,
    private readonly partitions: PrivacyPartitions,
    private readonly store: PostgresSubscriptionBindings,
    private readonly cabinets: CabinetSsoFacade,
  ) {}
  readonly persistGrant = async (handle: object, key: SignedBinding): Promise<void> => {
    this.partitions.requireTenant(key.tenantId);
    await this.grants.currentGrant(handle).withCurrent(async (scope, current) => {
      if (
        scope.tenantId !== key.tenantId ||
        current.tenantId !== key.tenantId ||
        current.channel !== key.channel
      )
        throw new DatabaseUnavailableError();
      await this.store.bind(scope, key.subject, { sessionId: key.sessionId, userId: key.actorId });
    });
    this.grants.bindGrant(handle, key.subject);
  };

  /** Attach an already authorized cabinet broker subject under its original D03 bearer fence. */
  async bindCabinet(scope: TransactionScope, proof: unknown, subject: string): Promise<void> {
    this.partitions.requireTenant(scope.tenantId);
    const state = await this.cabinets.requireSession(scope, proof);
    if (state.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    await this.store.bind(
      scope,
      subject,
      { sessionId: state.id, userId: state.userId },
      {
        integrationId: state.integrationId,
        integrationRevision: state.integrationRevision,
        lineageId: state.lineageId,
        externalHash: state.externalHash,
      },
    );
  }
}
