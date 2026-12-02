import { AccessRecordIds } from '../../src/modules/access/application/groups-policy.js';
import { SendPolicy } from '../../src/modules/access/domain/groups-policy.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { DrizzleGroupGrantsRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-group-grants.repository.js';
import { DrizzleGrantsStateRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import { openDatabaseFixture, mintTestAdmission } from './database.js';
import type { DatabaseFixture } from './database.js';
import { createMessageboxFixture } from './messagebox.js';

class FixtureRecordIds extends AccessRecordIds {
  private count = 0;
  constructor(private readonly identifier: (key: string) => string) {
    super();
  }
  next(): string {
    this.count += 1;
    return this.identifier('record-' + String(this.count));
  }
}

export class AccessGrantsFixture {
  private readonly entities: ReturnType<typeof createMessageboxFixture>;
  private readonly tenants = new Set<string>();
  readonly catalog: DrizzleGroupCatalogRepository;
  readonly initialize: DrizzleGrantsStateRepository;
  readonly grants: DrizzleGroupGrantsRepository;
  readonly facts: DrizzleCurrentAccessFacts;
  constructor(
    readonly database: DatabaseFixture,
    runId: string,
  ) {
    this.entities = createMessageboxFixture({
      runId,
      seed: 'MB4-D10-1',
      clockOrigin: '2026-11-09T00:00:00Z',
    });
    const recordIds = new FixtureRecordIds((key) => this.id(key));
    this.catalog = new DrizzleGroupCatalogRepository(database.runner, database.database);
    this.initialize = new DrizzleGrantsStateRepository(
      database.runner,
      database.database,
      recordIds,
    );
    this.grants = new DrizzleGroupGrantsRepository(database.runner, database.database, recordIds);
    this.facts = new DrizzleCurrentAccessFacts(database.runner, database.database);
  }
  id(key: string): string {
    return this.entities.entity('A', 'group-grants', key).id;
  }
  request(key: string, mode: 'shared' | 'exclusive' = 'exclusive'): TransactionRequest {
    const tenantId = this.id(key + '-tenant');
    this.tenants.add(tenantId);
    return {
      admission: mintTestAdmission({ tenantId, actorId: this.id(key + '-actor') }),
      operationId: this.id(key + '-operation'),
      locks: [{ rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode }],
    };
  }
  selected(...accounts: string[]): SendPolicy {
    return SendPolicy.create({ mode: 'selected', accountIds: accounts }, accounts);
  }
  async seed(key: string): Promise<void> {
    await this.database.runner.run(this.request(key), async (scope) => {
      await this.initialize.initializeTenant(scope, this.id(key + '-revision'));
      await this.initialize.initializeAccount(scope, {
        id: this.id(key + '-account-state'),
        accountId: this.id(key + '-account'),
      });
      await this.seedUser(scope, key, 'one');
      await this.seedUser(scope, key, 'two');
      await this.catalog.create(scope, {
        id: this.id(key + '-group-one'),
        name: 'Group one',
        eventId: this.id(key + '-created-one'),
      });
      await this.catalog.create(scope, {
        id: this.id(key + '-group-two'),
        name: 'Group two',
        eventId: this.id(key + '-created-two'),
      });
      await this.initialize.finalizeAuthorityChange(scope, {
        expectedRevision: 1,
        eventId: this.id(key + '-seeded'),
      });
    });
  }
  private async seedUser(scope: TransactionScope, key: string, user: string): Promise<void> {
    await this.initialize.initializeUser(scope, {
      id: this.id(key + '-policy-' + user),
      userId: this.id(key + '-user-' + user),
      policy: this.selected(this.id(key + '-account')),
    });
  }
  async close(): Promise<void> {
    const tenantIds = [...this.tenants];
    await this.database.admin.query(
      'DELETE FROM access.user_send_accounts WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.admin.query(
      'DELETE FROM access.user_groups WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.admin.query(
      'DELETE FROM access.account_groups WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.admin.query(
      'DELETE FROM access.user_send_policies WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.admin.query(
      'DELETE FROM access.account_assignment_states WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.admin.query('DELETE FROM access.groups WHERE tenant_id=ANY($1::uuid[])', [
      tenantIds,
    ]);
    await this.database.admin.query(
      'DELETE FROM access.authority_revisions WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.admin.query(
      'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await this.database.close();
    this.entities.dispose();
  }
}
export async function openAccessGrantsFixture(runId: string): Promise<AccessGrantsFixture> {
  return new AccessGrantsFixture(await openDatabaseFixture('generated'), runId);
}
