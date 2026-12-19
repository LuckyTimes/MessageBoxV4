import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, lt, lte, or, sql } from 'drizzle-orm';
import type { IntegrationChangeIntent } from '#modules/integrations';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { PrivacyEvent } from './privacy-journals.js';
import { subscriptionBindings as b } from './persistence/subscription-bindings.table.js';

function integrationTarget(e: IntegrationChangeIntent) {
  if (!e.targetKind) return lt(b.integrationRevision, e.revision);
  if (!e.targetKey) throw new DatabaseUnavailableError();
  const column = { session: b.sessionId, lineage: b.lineageId, external: b.externalHash }[
    e.targetKind
  ];
  return and(lte(b.integrationRevision, e.revision), eq(column, e.targetKey));
}

function affected(intent: PrivacyEvent) {
  switch (intent.producer) {
    case 'identity': {
      const e = intent.event;
      return and(
        eq(b.userId, e.userId),
        e.sessionId
          ? and(isNull(b.integrationId), eq(b.sessionId, e.sessionId))
          : or(
              lt(b.authRevision, e.authRevision),
              lt(b.membershipRevision, e.membershipRevision),
              lt(b.credentialRevision, e.credentialRevision),
            ),
      );
    }
    case 'access':
      return lt(b.accessRevision, intent.event.revision);
    case 'workspaces':
      return lt(b.lifecycleRevision, intent.event.revision);
    case 'integrations':
      return and(eq(b.integrationId, intent.event.integrationId), integrationTarget(intent.event));
  }
}

@Injectable()
export class PrivacyTargets {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly runner: TransactionRunner,
  ) {}
  async pending(
    scope: TransactionScope,
    event: PrivacyEvent,
    limit: number,
  ): Promise<readonly { id: string; subject: string }[]> {
    return this.db(scope, 'shared')
      .select({ id: b.id, subject: b.brokerSubject })
      .from(b)
      .where(and(eq(b.tenantId, scope.tenantId), isNull(b.disconnectedAt), affected(event)))
      .orderBy(b.id)
      .limit(limit);
  }
  async confirmed(
    scope: TransactionScope,
    event: PrivacyEvent,
    ids: readonly string[],
  ): Promise<void> {
    if (ids.length === 0) return;
    await this.db(scope, 'exclusive')
      .update(b)
      .set({ disconnectedAt: sql`clock_timestamp()`, updatedAt: sql`clock_timestamp()` })
      .where(
        and(
          eq(b.tenantId, scope.tenantId),
          isNull(b.disconnectedAt),
          inArray(b.id, [...ids]),
          affected(event),
        ),
      );
  }
  private db(scope: TransactionScope, mode: LockMode) {
    const tenantId = scope.tenantId;
    return this.database.resolve(
      scope,
      this.runner.assertActive(scope, {
        rank: 10,
        namespace: 'tenant-authority',
        mode,
        tenantId,
        resourceId: tenantId,
      }),
    );
  }
}
