import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { openDatabaseFixture } from '../fixtures/database.js';
import { provisioningLedgerStatements } from '../../src/modules/workspaces/infrastructure/platform-provisioning-adapter.js';
import {
  PlatformScopeRegistry,
  PinnedPlatformStatements,
  PostgresPlatformControlDatabase,
} from '../../src/platform/database/platform-control.adapter.js';
import { PlatformCompletionRegistry } from '../../src/platform/database/platform-completion.adapter.js';
import {
  PinnedPlatformWorkflows,
  PostgresPlatformProvisioning,
} from '../../src/platform/database/platform-provisioning.adapter.js';
import { ScopeRegistry, TenantDatabase } from '../../src/platform/database/transaction.js';
import {
  PlatformProvisioningWorkflow,
  IdentityPlatformVerifier,
  PlatformProvisioningPermission,
  ProvisioningCompletionProducer,
  type ProvisioningCompletionIssuer,
  type ProvisioningCompletion,
} from '../../src/platform/database/platform-provisioning.js';
import type { PlatformControlScope } from '../../src/platform/database/platform-control.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';

let fixture: Awaited<ReturnType<typeof openDatabaseFixture>>;
beforeAll(async () => {
  fixture = await openDatabaseFixture('fixture_transaction');
});
afterAll(async () => {
  await fixture.close();
});
type Mode =
  | 'valid'
  | 'counterfeit'
  | 'copy'
  | 'swapped'
  | 'foreign'
  | 'owner-failure'
  | 'access-failure'
  | 'promote-other-tenant'
  | 'complete-before-pair'
  | 'wrong-selector';
class TechnicalProducer extends ProvisioningCompletionProducer {
  private issuer: ProvisioningCompletionIssuer | undefined;
  constructor(private readonly fail: boolean) {
    super();
  }
  bindIssuer(issuer: ProvisioningCompletionIssuer): void {
    this.issuer = issuer;
  }
  complete(scope: TransactionScope): ProvisioningCompletion {
    if (this.fail || !this.issuer) throw new Error('Synthetic producer failure');
    return this.issuer.complete(scope);
  }
  revalidate(): Promise<void> {
    if (this.fail) throw new Error('Synthetic producer failure');
    return Promise.resolve();
  }
}
class TechnicalWorkflow extends PlatformProvisioningWorkflow {
  readonly intent = Object.freeze({});
  readonly proof = Object.freeze({});
  readonly principalId = randomUUID();
  readonly deploymentId = 'mb4020-technical';
  readonly intentKey = randomUUID();
  readonly operationId = randomUUID();
  readonly tenantId = randomUUID();
  readonly ownerId = randomUUID();
  lastScope: TransactionScope | undefined;
  ownerReceipt: ProvisioningCompletion | undefined;
  foreignReceipt: ProvisioningCompletion | undefined;
  constructor(
    readonly database: PostgresPlatformControlDatabase,
    readonly completions: PlatformCompletionRegistry,
    private readonly producers: Readonly<{
      owner: TechnicalProducer;
      access: TechnicalProducer;
      tenant: TenantDatabase;
    }>,
    readonly mode: Mode,
  ) {
    super();
  }
  resolve(intent: unknown) {
    if (intent !== this.intent) throw new Error('Unknown technical intent');
    return { admission: this.proof, deploymentId: this.deploymentId, intentKey: this.intentKey };
  }
  async reserve(scope: PlatformControlScope): Promise<void> {
    await this.database.execute(scope, 'workspaces.provisioning.reserve', [
      this.deploymentId,
      this.principalId,
      this.intentKey,
      this.operationId,
      this.tenantId,
      this.ownerId,
      'fixture',
      'A'.repeat(43),
    ]);
  }
  async prepare(scope: PlatformControlScope) {
    const key = this.mode === 'wrong-selector' ? 'not-the-intent' : this.intentKey;
    const rows = await this.database.execute(scope, 'workspaces.provisioning.read', [
      this.deploymentId,
      this.principalId,
      key,
    ]);
    if (rows[0]?.['state'] === 'completed') return null;
    return {
      operationId: this.operationId,
      tenantId: this.mode === 'promote-other-tenant' ? randomUUID() : this.tenantId,
      ownerId: this.ownerId,
    };
  }
  async apply(control: PlatformControlScope, scope: TransactionScope): Promise<void> {
    this.lastScope = scope;
    await this.producers.tenant
      .resolve(scope, { tenantId: this.tenantId, actorId: this.principalId })
      .execute(
        sql`INSERT INTO fixture_transaction.records(tenant_id,id) VALUES(${this.tenantId},${this.operationId})`,
      );
    if (this.mode === 'complete-before-pair') await this.complete(control);
    const owner = this.producers.owner.complete(scope);
    const access = this.producers.access.complete(scope);
    this.ownerReceipt = owner;
    await this.completions.requirePair(
      scope,
      this.invalidOwner(owner, access),
      this.mode === 'swapped' ? owner : access,
    );
    await this.complete(control);
  }
  private invalidOwner(
    owner: ProvisioningCompletion,
    access: ProvisioningCompletion,
  ): ProvisioningCompletion {
    switch (this.mode) {
      case 'counterfeit':
        return Object.freeze({});
      case 'copy':
        return { ...owner };
      case 'swapped':
        return access;
      case 'foreign':
        return this.foreignReceipt ?? Object.freeze({});
      default:
        return owner;
    }
  }
  private async complete(scope: PlatformControlScope): Promise<void> {
    await this.database.execute(scope, 'workspaces.provisioning.complete', [
      this.deploymentId,
      this.principalId,
      this.intentKey,
      this.operationId,
    ]);
  }
}
class TechnicalIdentity extends IdentityPlatformVerifier {
  constructor(private readonly workflow: TechnicalWorkflow) {
    super();
  }
  resolve(proof: unknown) {
    if (proof !== this.workflow.proof) throw new Error('Unknown technical proof');
    return { principalId: this.workflow.principalId, sessionDigest: 'a'.repeat(64) };
  }
  revalidate(scope: PlatformControlScope, proof: unknown): Promise<void> {
    if (this.workflow.database.assertActive(scope).principalId !== this.resolve(proof).principalId)
      throw new Error('Technical principal mismatch');
    return Promise.resolve();
  }
}
class TechnicalPermission extends PlatformProvisioningPermission {
  constructor(private readonly database: PostgresPlatformControlDatabase) {
    super();
  }
  requireProvisioning(scope: PlatformControlScope): Promise<void> {
    this.database.assertActive(scope);
    return Promise.resolve();
  }
}
function scenario(mode: Mode = 'valid') {
  const controls = new PlatformScopeRegistry();
  const tenants = new ScopeRegistry();
  const statements = new PinnedPlatformStatements();
  statements.register('workspaces.provisioning.read', provisioningLedgerStatements.read);
  statements.register('workspaces.provisioning.reserve', provisioningLedgerStatements.reserve);
  statements.register('workspaces.provisioning.complete', provisioningLedgerStatements.complete);
  const database = new PostgresPlatformControlDatabase(controls, statements);
  const completions = new PlatformCompletionRegistry(controls, tenants);
  const owner = new TechnicalProducer(mode === 'owner-failure');
  const access = new TechnicalProducer(mode === 'access-failure');
  completions.registerOwner(owner);
  completions.registerAccess(access);
  const workflow = new TechnicalWorkflow(
    database,
    completions,
    { owner, access, tenant: new TenantDatabase(tenants) },
    mode,
  );
  const workflows = new PinnedPlatformWorkflows();
  workflows.registerIdentityVerifier(new TechnicalIdentity(workflow));
  workflows.registerPermission(new TechnicalPermission(database));
  workflows.registerWorkflow(workflow);
  const runner = new PostgresPlatformProvisioning(fixture.pool, controls, tenants, {
    workflows,
    completions,
  });
  return { runner, workflow, completions, owner, access, workflows };
}
async function persisted(workflow: TechnicalWorkflow) {
  const ledger = await fixture.admin.query<{ state: string }>(
    'SELECT state FROM workspaces.provisioning_intents WHERE id=$1',
    [workflow.operationId],
  );
  const writes = await fixture.admin.query<{ count: string }>(
    'SELECT count(*)::text AS count FROM fixture_transaction.records WHERE tenant_id=$1',
    [workflow.tenantId],
  );
  return { state: ledger.rows[0]?.state, count: writes.rows[0]?.count };
}
describe('technical PostgreSQL provisioning boundaries; fixture authority is not business authentication', () => {
  it('commits one tenant write with paired receipts and replays only the durable completed row', async () => {
    const { runner, workflow } = scenario();
    await runner.reserve(workflow.intent);
    await runner.apply(workflow.intent);
    await runner.apply(workflow.intent);
    expect(await persisted(workflow)).toEqual({ state: 'completed', count: '1' });
  });
  it.each([
    'counterfeit',
    'copy',
    'swapped',
    'owner-failure',
    'access-failure',
    'promote-other-tenant',
    'complete-before-pair',
    'wrong-selector',
  ] as const)('rejects %s and rolls back all tenant writes', async (mode) => {
    const { runner, workflow } = scenario(mode);
    await runner.reserve(workflow.intent);
    await expect(runner.apply(workflow.intent)).rejects.toThrow();
    expect(await persisted(workflow)).toEqual({ state: 'reserved', count: '0' });
  });
  it('rejects a real receipt from another completed operation', async () => {
    const first = scenario();
    await first.runner.reserve(first.workflow.intent);
    await first.runner.apply(first.workflow.intent);
    const second = scenario('foreign');
    second.workflow.foreignReceipt = first.workflow.ownerReceipt;
    await second.runner.reserve(second.workflow.intent);
    await expect(second.runner.apply(second.workflow.intent)).rejects.toThrow();
    expect(await persisted(second.workflow)).toEqual({ state: 'reserved', count: '0' });
  });
  it('closes provisioning authority and private issuers when the transaction finishes', async () => {
    const { runner, workflow, completions, owner } = scenario();
    await runner.reserve(workflow.intent);
    await runner.apply(workflow.intent);
    const scope = workflow.lastScope;
    if (!scope) throw new Error('Expected real tenant scope');
    expect(() => completions.requireProvisioning(scope)).toThrow();
    expect(() => owner.complete(scope)).toThrow();
    expect(() => completions.requireProvisioning({ ...scope })).toThrow();
  });
  it('rejects issuer re-registration and request supplied workflow copies', async () => {
    const { runner, workflow, completions, owner } = scenario();
    expect(() => {
      completions.registerOwner(owner);
    }).toThrow();
    await expect(runner.reserve({ ...workflow.intent })).rejects.toThrow();
  });
});
