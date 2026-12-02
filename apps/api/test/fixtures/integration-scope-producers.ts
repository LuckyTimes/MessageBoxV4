import { and, eq } from 'drizzle-orm';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import { conversations } from '../../src/modules/messaging/infrastructure/persistence/conversations.table.js';
import type { HistoryCutoffAccount } from '../../src/modules/messaging/application/history-repository.js';
import { randomUUID } from 'node:crypto';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type {
  IntegrationScopeProducer,
  IntegrationScopeIssuer,
  IntegrationScopeState,
  IntegrationAssociationIssuer,
  IntegrationAssociationProducer,
  IntegrationAssociationState,
} from '../../src/modules/access/application/integration-scope.js';
import { SessionResourceUnavailableError } from '../../src/modules/access/application/session-resource-authority.js';
import { DrizzleMessageReadRepository } from '../../src/modules/messaging/infrastructure/message-reads-adapter.js';
import type { MarkReadCommand } from '../../src/modules/messaging/application/message-reads.js';
import type { AccessFixture } from './access.js';
export class SyntheticIntegrationOwner implements IntegrationScopeProducer {
  private issuer: IntegrationScopeIssuer | undefined;
  private readonly states = new Map<string, IntegrationScopeState>();
  hook: (() => Promise<void>) | undefined;
  lookups = 0;
  bindIssuer(issuer: IntegrationScopeIssuer): void {
    this.issuer = issuer;
  }
  set(reference: string, state: IntegrationScopeState): void {
    this.states.set(reference, state);
  }
  state(reference: string): IntegrationScopeState {
    const state = this.states.get(reference);
    if (!state) throw new SessionResourceUnavailableError();
    return state;
  }
  issue(scope: TransactionScope, reference: string): object {
    if (!this.issuer) throw new Error('Unregistered synthetic integration owner');
    return this.issuer.issue(scope, reference, this.state(reference));
  }
  async requireCurrent(scope: TransactionScope, reference: string): Promise<IntegrationScopeState> {
    this.lookups++;
    const hook = this.hook;
    this.hook = undefined;
    await hook?.();
    const state = this.state(reference);
    if (state.tenantId !== scope.tenantId) throw new SessionResourceUnavailableError();
    return state;
  }
}
export interface AssociationEntry {
  readonly scope: TransactionScope;
  readonly actorUserId: string;
  readonly plan: object;
  readonly command: MarkReadCommand;
}
export class SyntheticAssociationOwner implements IntegrationAssociationProducer {
  private issuer: IntegrationAssociationIssuer | undefined;
  private readonly entries = new Map<string, AssociationEntry>();
  constructor(private readonly fixture: AccessFixture) {}
  bindIssuer(issuer: IntegrationAssociationIssuer): void {
    this.issuer = issuer;
  }
  async issue(entry: AssociationEntry): Promise<object> {
    if (!this.issuer) throw new Error('Unregistered synthetic association owner');
    const reference = randomUUID();
    this.entries.set(reference, entry);
    return this.issuer.issue(
      entry.scope,
      reference,
      await this.requireCurrent(entry.scope, reference),
    );
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
  ): Promise<IntegrationAssociationState> {
    const entry = this.entries.get(reference);
    if (entry?.scope !== scope) throw new SessionResourceUnavailableError();
    const services = this.fixture.services;
    const plan = await services.read.revalidate(scope, entry.plan);
    const facts = await new DrizzleMessageReadRepository(services.runner, services.database).facts(
      scope,
      plan,
      { command: entry.command, accounts: await this.accounts(scope, entry.command.subjectId) },
    );
    if (entry.command.messageIds.some((id) => !facts.some((fact) => fact.id === id)))
      throw new SessionResourceUnavailableError();
    return Object.freeze({
      tenantId: scope.tenantId,
      actorUserId: entry.actorUserId,
      subjectId: entry.command.subjectId,
      sessionId: entry.command.sessionId,
      dialogGeneration: entry.command.dialogGeneration,
      assignmentVersion: entry.command.expectedAssignmentVersion,
      messageIds: Object.freeze([...entry.command.messageIds]),
    });
  }
  private async accounts(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<readonly HistoryCutoffAccount[]> {
    const services = this.fixture.services;
    const binding = services.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    services.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    const routes = await services.database
      .resolve(scope, binding)
      .selectDistinct({ accountId: conversations.accountId })
      .from(conversations)
      .where(
        and(eq(conversations.tenantId, scope.tenantId), eq(conversations.subjectId, subjectId)),
      );
    const facts = await new PostgresHistoryAccounts(services.runner, services.database).read(
      scope,
      { accountIds: routes.map((route) => route.accountId) },
    );
    return facts.map((fact) => {
      if (fact.effectiveCutoff === null) throw new SessionResourceUnavailableError();
      return { accountId: fact.accountId, effectiveCutoff: fact.effectiveCutoff };
    });
  }
}

export async function seedIntegrationAccount(
  fixture: AccessFixture,
  tenantId: string,
  accountId: string,
): Promise<void> {
  await fixture.database.admin.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,accept_messages_after) VALUES($1,$2,'telegram','Synthetic integration',true,false,0,0,'2000-01-01T00:00:00Z')",
    [accountId, tenantId],
  );
}
export function integrationAccountLock(tenantId: string, accountId: string): LockPlan[number] {
  return {
    rank: 20,
    namespace: 'connections-account',
    tenantId,
    resourceId: accountId,
    mode: 'shared',
  };
}
export async function cleanIntegrationAccounts(
  fixture: AccessFixture,
  tenants: readonly string[],
): Promise<void> {
  await fixture.database.admin.query(
    'DELETE FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
}
