import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { TransactionScope, LockMode } from '#platform/database/transaction-scope';
import type {
  IntegrationRevocationState,
  RevocationUse,
  CheckedIntegrationRevocationAuthority,
} from '#modules/access';
import { IntegrationRevocationAuthority } from '../../src/modules/access/infrastructure/integration-revocation-authority.js';
import { CurrentIntegrationRevocation } from '../../src/modules/access/infrastructure/integration-revocation-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';
import { ControlledRevocationOwner, barrier } from './revocation-integration-owner.js';

export interface IntegrationScenario {
  readonly local: AccessScenario;
  readonly context: object;
}
type IntegrationRaceOutcome = Readonly<{
  events: readonly string[];
  statuses: readonly ('fulfilled' | 'rejected')[];
}>;
export class IntegrationRevocationFixture {
  readonly owner: ControlledRevocationOwner;
  readonly facade: CurrentIntegrationRevocation;
  readonly events: object[] = [];
  constructor(readonly access: AccessFixture) {
    this.owner = new ControlledRevocationOwner(access.services.runner);
    this.facade = this.newFacade();
  }
  newFacade(register = true): CurrentIntegrationRevocation {
    const services = this.access.services;
    const facade = new CurrentIntegrationRevocation(
      new IntegrationRevocationAuthority(
        services.runner,
        services.identity,
        services.workspace,
        new DrizzleCurrentAccessFacts(services.runner, services.database),
      ),
    );
    if (register) facade.registerProducer(this.owner);
    return facade;
  }
  async seed(
    authKind: IntegrationRevocationState['authKind'] = 'full_iframe',
  ): Promise<IntegrationScenario> {
    const local = await this.access.seed();
    const context = this.owner.issue({
      tenantId: local.tenantId,
      actorUserId: local.actorId,
      authKind,
      integrationId: 'same-external-integration',
      mappingId: 'same-external-mapping',
      sessionId: randomUUID(),
      lineageId: randomUUID(),
      integrationRevision: 0,
      keyRevision: 0,
      mappingRevision: 0,
      sessionRevision: 0,
      scopeRevision: 0,
      lineageGeneration: 0,
      scopeSubjectId: authKind === 'dialog_iframe' ? randomUUID() : null,
      enabled: true,
    });
    return { local, context };
  }
  run<T>(
    s: IntegrationScenario,
    work: (scope: TransactionScope) => Promise<T>,
    mode: LockMode = 'shared',
  ): Promise<T> {
    return this.access.run(s.local, mode, work);
  }
  capture(s: IntegrationScenario, use: RevocationUse = 'http_read'): Promise<object> {
    return this.run(s, (scope) => this.facade.capture(scope, s.context, use));
  }
  checkpoint(
    s: IntegrationScenario,
    continuation: unknown,
    use: RevocationUse = 'http_read',
  ): Promise<CheckedIntegrationRevocationAuthority> {
    return this.run(s, (scope) => this.facade.checkpoint(scope, continuation, use));
  }
  change(s: IntegrationScenario, patch: Partial<IntegrationRevocationState>): Promise<void> {
    return this.run(
      s,
      () => {
        this.owner.replace(s.context, patch);
        return Promise.resolve();
      },
      'exclusive',
    );
  }
  async localFault(
    s: IntegrationScenario,
    kind: 'user' | 'membership' | 'workspace' | 'access' | 'auth',
    work: (scope: TransactionScope) => Promise<void>,
  ): Promise<void> {
    const statements = {
      user: [
        'UPDATE identity.users SET enabled=false WHERE tenant_id=$1',
        'UPDATE identity.users SET enabled=true WHERE tenant_id=$1',
      ],
      membership: [
        'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1',
        'UPDATE identity.memberships SET enabled=true WHERE tenant_id=$1',
      ],
      workspace: [
        "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
        "UPDATE workspaces.workspaces SET state='active',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
      ],
      access: [
        'UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1',
        'SELECT 1',
      ],
      auth: [
        'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE tenant_id=$1',
        'UPDATE identity.memberships SET auth_revision=auth_revision-1 WHERE tenant_id=$1',
      ],
    } satisfies Record<string, readonly [string, string]>;
    const pair = statements[kind];
    await this.run(
      s,
      async (scope) => {
        await this.access.database.admin.query(pair[0], [s.local.tenantId]);
        try {
          await work(scope);
        } finally {
          if (kind !== 'access')
            await this.access.database.admin.query(pair[1], [s.local.tenantId]);
        }
      },
      'exclusive',
    );
  }
  private async witness(blocker: number): Promise<void> {
    let previous: string | undefined;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const result = await this.access.database.admin.query<{ attempted: string }>(
        "SELECT query_start::text AS attempted FROM pg_stat_activity WHERE application_name=$2 AND pid<>$1 AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
        [blocker, this.access.applicationName],
      );
      const next = result.rows[0]?.attempted;
      if (next !== undefined && previous !== undefined && next !== previous) return;
      if (next !== undefined) previous = next;
      await this.access.database.admin.query('SELECT pg_sleep(0.01)');
    }
    throw new Error('Actual competing T10 lock attempt absent');
  }
  private async backendPid(scope: TransactionScope, s: IntegrationScenario): Promise<number> {
    const db = this.access.services.database.resolve(scope, {
      tenantId: s.local.tenantId,
      actorId: s.local.actorId,
    });
    const result = await db.execute(sql`SELECT pg_backend_pid() AS pid`);
    return z.number().parse(result.rows[0]?.['pid']);
  }
  async race(s: IntegrationScenario, first: 'read' | 'revoke'): Promise<IntegrationRaceOutcome> {
    const continuation = await this.capture(s);
    const entered = barrier(),
      release = barrier();
    const events: string[] = [];
    let blocker = 0;
    const operation = async (scope: TransactionScope, kind: 'read' | 'revoke') => {
      if (kind === 'read') await this.facade.checkpoint(scope, continuation, 'http_read');
      else this.owner.replace(s.context, { mappingRevision: 1 });
      events.push(kind);
    };
    const held = this.run(
      s,
      async (scope) => {
        blocker = await this.backendPid(scope, s);
        await operation(scope, first);
        entered.release();
        await release.ready;
      },
      first === 'read' ? 'shared' : 'exclusive',
    );
    const pending: Promise<unknown>[] = [held];
    let outcomes = Promise.allSettled(pending);
    try {
      await Promise.race([
        entered.ready,
        held.then(() => {
          throw new Error('No race barrier');
        }),
      ]);
      pending.push(
        this.run(
          s,
          (scope) => operation(scope, first === 'read' ? 'revoke' : 'read'),
          first === 'read' ? 'exclusive' : 'shared',
        ),
      );
      outcomes = Promise.allSettled(pending);
      await this.witness(blocker);
    } finally {
      release.release();
      await outcomes;
    }
    const result = { events, statuses: (await outcomes).map((outcome) => outcome.status) };
    this.events.push({ first, ...result });
    return result;
  }
  async close(): Promise<void> {
    await this.access.close();
    await writeFile(
      new URL(
        '../../../../.cache/messagebox-v4/MB4-029/current-own-finish/events-' +
          randomUUID() +
          '.json',
        import.meta.url,
      ),
      JSON.stringify({ events: this.events, cleanedTenantIds: this.access.trackedTenantIds }),
      { mode: 0o600, flag: 'wx' },
    );
  }
}
export async function openIntegrationRevocationFixture(): Promise<IntegrationRevocationFixture> {
  const access = await openAccessFixture();
  access.observeSeeds(async (tenantId) => {
    await writeFile(
      new URL(
        '../../../../.cache/messagebox-v4/MB4-029/current-own-finish/seed-' + tenantId + '.json',
        import.meta.url,
      ),
      JSON.stringify({ tenantId, owner: 'MB4-029', phase: 'before-seed-effects' }),
      { mode: 0o600, flag: 'wx' },
    );
  });
  return new IntegrationRevocationFixture(access);
}
