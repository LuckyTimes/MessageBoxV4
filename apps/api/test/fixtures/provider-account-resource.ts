import { AppConfig } from '../../src/platform/config/app-config.js';
import { ProviderContractAdapter } from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';
import { PrivateProviderCapabilityTransport } from '../../src/modules/connections/infrastructure/provider-private-capability-transport.js';
import { providerCapabilityContexts } from '../../src/modules/connections/infrastructure/provider-capabilities-projection.js';
import { randomUUID } from 'node:crypto';
import type { ProviderCapabilityResource } from '../../src/modules/connections/application/provider-contract.js';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { CurrentAccessFacade } from '../../src/modules/access/infrastructure/access-policy-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { CurrentAccessReadFacade } from '../../src/modules/access/infrastructure/access-read-plan.adapter.js';
import { DrizzleCurrentReadAccessFacts } from '../../src/modules/access/infrastructure/current-read-access-facts.js';
import { CurrentTenantInfrastructure } from '../../src/modules/access/infrastructure/tenant-infrastructure-adapter.js';
import { TenantInfrastructureProofs } from '../../src/modules/access/infrastructure/tenant-infrastructure-proof.js';
import {
  ProviderAccountResourceReader,
  ProviderAccountResourceProducer,
} from '../../src/modules/connections/infrastructure/provider-account-resource-producer.js';
import { CurrentProviderCapabilities } from '../../src/modules/connections/infrastructure/provider-capabilities.facade.js';
import { openProviderAccountsFixture, type ProviderAccountsFixture } from './provider-accounts.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import type { AccessScenario } from './access.js';

export class ProviderAccountResourceFixture {
  private readonly tenantIds: string[] = [];
  readonly cleanupRows: { table: string; rows: number }[] = [];
  async seed(role: 'tenant_admin' | 'manager' = 'tenant_admin'): Promise<AccessScenario> {
    const scenario = await this.accounts.seed(role);
    this.tenantIds.push(scenario.tenantId);
    return scenario;
  }
  async controller(scenario: AccessScenario): Promise<AccessScenario> {
    const controller = await this.accounts.controller(scenario);
    const inserted = await this.accounts.access.database.admin.query(
      'INSERT INTO access.user_send_policies(id,tenant_id,user_id,config_version,mode) VALUES($1,$2,$3,1,$4)',
      [randomUUID(), controller.tenantId, controller.actorId, 'inherit'],
    );
    if (inserted.rowCount !== 1) throw new Error('Missing explicit controller fixture policy');
    return controller;
  }
  knownTenants(): readonly string[] {
    return Object.freeze([...this.tenantIds]);
  }
  private async observeCleanup(): Promise<void> {
    const tables = [
      'connections.stop_intents',
      'connections.accounts',
      'identity.local_auth_sessions',
      'identity.change_intent_receipts',
      'identity.change_intents',
      'identity.password_credentials',
      'identity.memberships',
      'identity.users',
      'access.change_intents',
      'access.account_groups',
      'access.account_assignment_states',
      'access.user_groups',
      'access.groups',
      'access.user_send_policies',
      'access.authority_revisions',
      'audit.events',
    ];
    for (const table of tables) {
      const result = await this.accounts.access.database.admin.query<{ rows: number }>(
        'SELECT count(*)::int AS rows FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenantIds],
      );
      const row = result.rows[0];
      if (!row) throw new Error('Missing owned cleanup observation');
      this.cleanupRows.push({ table, rows: row.rows });
    }
    const result = await this.accounts.access.database.admin.query<{ rows: number }>(
      'SELECT count(*)::int AS rows FROM workspaces.workspaces WHERE id=ANY($1::uuid[])',
      [this.tenantIds],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing owned workspace cleanup observation');
    this.cleanupRows.push({ table: 'workspaces.workspaces', rows: row.rows });
    if (this.cleanupRows.some((entry) => entry.rows !== 0))
      throw new Error('Owned resource fixture rows remain');
  }
  async close(): Promise<Readonly<{ accounts: number; intents: number }>> {
    const admin = this.accounts.access.database.admin;
    const end = admin.end.bind(admin);
    admin.end = async (): Promise<void> => {
      try {
        await this.observeCleanup();
      } finally {
        await end();
      }
    };
    try {
      return await this.accounts.close();
    } finally {
      admin.end = end;
    }
  }
  readonly producer: ProviderAccountResourceProducer;
  readonly infrastructure: CurrentTenantInfrastructure;
  readonly capabilities: CurrentProviderCapabilities;
  constructor(readonly accounts: ProviderAccountsFixture) {
    const services = accounts.access.services;
    const contexts = new AccessContextResolver(
      services.runner,
      deliveryLocalAuthentication(services.authentication),
      services.identity,
      services.workspace,
    );
    const reads = new CurrentAccessReadFacade(
      contexts,
      new DrizzleCurrentReadAccessFacts(services.runner, services.database),
    );
    this.infrastructure = new CurrentTenantInfrastructure(
      contexts,
      reads,
      new TenantInfrastructureProofs(services.runner),
    );
    const reader = new ProviderAccountResourceReader(
      services.runner,
      new CurrentAccessFacade(
        contexts,
        new DrizzleCurrentAccessFacts(services.runner, services.database),
      ),
      services.workspace,
      accounts.facade,
    );
    this.producer = new ProviderAccountResourceProducer(reader, this.infrastructure);
    this.capabilities = new CurrentProviderCapabilities(
      this.producer,
      this.infrastructure,
      reads,
      new ProviderContractAdapter(
        new PrivateProviderCapabilityTransport(
          new AppConfig({
            DATABASE_URL: this.accounts.access.database.runtimeUrl,
          }),
        ),
        providerCapabilityContexts,
      ),
    );
  }
  async open(scenario: AccessScenario, id: string): Promise<object> {
    return this.accounts.run(scenario, id, (scope, proof) =>
      this.capabilities.open(scope, proof, id),
    );
  }
  async read(scenario: AccessScenario, id: string): Promise<ProviderCapabilityResource> {
    return this.accounts.run(scenario, id, async (scope, proof) => {
      const handle = await this.capabilities.open(scope, proof, id);
      return this.capabilities.revalidate(scope, handle);
    });
  }
  async refresh(
    scenario: AccessScenario,
    id: string,
    previous: unknown,
  ): Promise<ProviderCapabilityResource> {
    return this.accounts.run(scenario, id, async (scope, proof) => {
      const handle = await this.capabilities.refresh(scope, proof, previous);
      return this.capabilities.revalidate(scope, handle);
    });
  }
}
export async function openProviderAccountResourceFixture(): Promise<ProviderAccountResourceFixture> {
  return new ProviderAccountResourceFixture(await openProviderAccountsFixture());
}
