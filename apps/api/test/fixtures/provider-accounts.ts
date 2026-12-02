import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { sql } from 'drizzle-orm';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import type {
  ProviderAccount,
  AccountMutation,
  AccountChange,
  AccountStopIntent,
} from '../../src/modules/connections/domain/provider-accounts.js';
import { CurrentConnectionFacade } from '../../src/modules/connections/infrastructure/provider-accounts-adapter.js';
import { DrizzleProviderAccountRepository } from '../../src/modules/connections/infrastructure/persistence/drizzle-provider-accounts.repository.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';

type AccountFence = Readonly<{ mode?: LockMode; withAccount?: boolean }>;
export class ProviderAccountsFixture {
  readonly facade: CurrentConnectionFacade;
  private readonly tenants: string[] = [];
  constructor(readonly access: AccessFixture) {
    const services = access.services;
    this.facade = new CurrentConnectionFacade(
      services.runner,
      services.facade,
      services.workspace,
      new DrizzleProviderAccountRepository(services.runner, services.database),
    );
  }
  async seed(role: 'tenant_admin' | 'manager' = 'tenant_admin'): Promise<AccessScenario> {
    const scenario = await this.access.seed({ role, actorOwner: false });
    this.tenants.push(scenario.tenantId);
    return scenario;
  }
  async run<T>(
    scenario: AccessScenario,
    id: string,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
    options: AccountFence = {},
  ): Promise<T> {
    const proof = await this.access.services.authentication.verifyCookie(scenario.cookie);
    const mode = options.mode ?? 'shared';
    return this.access.services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: scenario.tenantId,
            resourceId: scenario.tenantId,
            mode,
          },
          ...(options.withAccount === false
            ? []
            : [
                {
                  rank: 20 as const,
                  namespace: 'connections-account',
                  tenantId: scenario.tenantId,
                  resourceId: id.toLowerCase(),
                  mode,
                },
              ]),
        ],
      },
      (scope) => work(scope, proof),
    );
  }
  async create(scenario: AccessScenario): Promise<ProviderAccount> {
    const id = randomUUID();
    return this.run(
      scenario,
      id,
      (scope, proof) =>
        this.facade.create(scope, proof, { id, provider: 'telegram', name: 'Account ' + id }),
      { mode: 'exclusive' },
    );
  }
  read(scenario: AccessScenario, id: string): Promise<ProviderAccount | null> {
    return this.run(scenario, id, (scope, proof) =>
      this.facade.findAdministration(scope, proof, id),
    );
  }
  change(scenario: AccessScenario, id: string, input: AccountMutation): Promise<AccountChange> {
    return this.run(scenario, id, (scope, proof) => this.facade.change(scope, proof, id, input), {
      mode: 'exclusive',
    });
  }
  stops(scenario: AccessScenario, id: string): Promise<readonly AccountStopIntent[]> {
    return this.run(scenario, id, (scope, proof) => this.facade.pendingStops(scope, proof, id));
  }
  async bindSyntheticNative(scenario: AccessScenario, id: string): Promise<void> {
    await this.access.database.admin.query(
      'UPDATE connections.accounts SET native_binding=$1::jsonb,native_connected=true WHERE tenant_id=$2 AND id=$3',
      [
        JSON.stringify({
          connectorId: 'fixture-connector',
          companyId: 'Opaque-Company-AbC',
          nativeAccountId: '-009007199254740993',
          credentialRef: 'synthetic-private-reference',
          profile: 'fixture-only-not-native-runtime',
        }),
        scenario.tenantId,
        id,
      ],
    );
  }
  async counts(scenario: AccessScenario): Promise<Readonly<{ accounts: number; intents: number }>> {
    const result = await this.access.database.admin.query<{ accounts: number; intents: number }>(
      'SELECT (SELECT count(*)::int FROM connections.accounts WHERE tenant_id=$1) AS accounts,(SELECT count(*)::int FROM connections.stop_intents WHERE tenant_id=$1) AS intents',
      [scenario.tenantId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing fixture counts');
    return row;
  }
  async failAfterChange(scenario: AccessScenario, id: string): Promise<void> {
    await this.run(
      scenario,
      id,
      async (scope, proof) => {
        await this.facade.change(scope, proof, id, {
          kind: 'set_enabled',
          enabled: false,
          expectedVersion: 0,
        });
        const services = this.access.services;
        const binding = services.runner.assertActive(scope, {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: scenario.tenantId,
          resourceId: scenario.tenantId,
          mode: 'exclusive',
        });
        await services.database.resolve(scope, binding).execute(sql`SELECT 1/0`);
      },
      { mode: 'exclusive' },
    );
  }
  async controller(scenario: AccessScenario): Promise<AccessScenario> {
    const row = await this.access.database.admin.query<{ id: string }>(
      'SELECT id FROM identity.memberships WHERE tenant_id=$1 AND user_id=$2',
      [scenario.tenantId, scenario.targetId],
    );
    const membershipId = row.rows[0]?.id;
    if (!membershipId) throw new Error('Missing controller membership');
    const cookie = createLocalCredential(scenario.tenantId);
    const sessionId = randomUUID();
    await this.access.database.admin.query(
      "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
      [
        sessionId,
        scenario.tenantId,
        scenario.targetId,
        membershipId,
        Buffer.from(parseLocalCredential(cookie).credentialHash, 'hex'),
        Buffer.alloc(32, 7),
      ],
    );
    return {
      ...scenario,
      actorId: scenario.targetId,
      targetId: scenario.actorId,
      membershipId,
      sessionId,
      cookie,
    };
  }
  async revoke(controller: AccessScenario): Promise<void> {
    await this.access.run(controller, 'exclusive', async (scope) => {
      await this.access.services.identity.revokeSessions(scope, {
        userId: controller.targetId,
        expectedConfigVersion: 1n,
      });
    });
  }
  async waitForExclusiveAttempt(): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const found = await this.access.database.admin.query(
        "SELECT 1 FROM pg_stat_activity WHERE application_name=$1 AND query LIKE 'SELECT pg_try_advisory_xact_lock(%' LIMIT 1",
        [this.access.applicationName],
      );
      if (found.rowCount === 1) return;
      await delay(5);
    }
    throw new Error('Expected actual exclusive-lock attempt');
  }
  async close(): Promise<Readonly<{ accounts: number; intents: number }>> {
    try {
      await this.access.database.admin.query(
        'DELETE FROM connections.stop_intents WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
      await this.access.database.admin.query(
        'DELETE FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
      const result = await this.access.database.admin.query<{ accounts: number; intents: number }>(
        'SELECT (SELECT count(*)::int FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])) AS accounts,(SELECT count(*)::int FROM connections.stop_intents WHERE tenant_id=ANY($1::uuid[])) AS intents',
        [this.tenants],
      );
      const row = result.rows[0];
      if (!row) throw new Error('Missing cleanup counts');
      return row;
    } finally {
      await this.access.close();
    }
  }
}
export async function openProviderAccountsFixture(): Promise<ProviderAccountsFixture> {
  const access = await openAccessFixture();
  try {
    const result = await access.database.admin.query<{
      accounts: string | null;
      intents: string | null;
    }>(
      "SELECT to_regclass('connections.accounts')::text AS accounts,to_regclass('connections.stop_intents')::text AS intents",
    );
    if (!result.rows[0]?.accounts || !result.rows[0].intents)
      throw new Error('Owning generated account schema is not applied');
    return new ProviderAccountsFixture(access);
  } catch (error) {
    await access.close();
    throw error;
  }
}
