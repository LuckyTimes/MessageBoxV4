import { randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  InfrastructureFacts,
  InfrastructureIssuer,
  InfrastructureProducer,
  InfrastructureRequest,
  InfrastructureUse,
} from '#modules/access';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import { CurrentAccessReadFacade } from '../../src/modules/access/infrastructure/access-read-plan.adapter.js';
import { DrizzleCurrentReadAccessFacts } from '../../src/modules/access/infrastructure/current-read-access-facts.js';
import { CurrentTenantInfrastructure } from '../../src/modules/access/infrastructure/tenant-infrastructure-adapter.js';
import { TenantInfrastructureProofs } from '../../src/modules/access/infrastructure/tenant-infrastructure-proof.js';
import { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { DrizzleDialogSessionsRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-dialog-sessions.repository.js';
import { PostgresPendingSessionAttachment } from '../../src/modules/messaging/infrastructure/persistence/pending-session-attachment.adapter.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';

export interface SubjectScenario {
  readonly auth: AccessScenario;
  readonly subjectId: string;
  readonly sessionId: string;
}
interface SubjectGrant {
  readonly context: object;
  readonly scenario: SubjectScenario;
}
/** Explicit test consumer: actual messaging owner and Access permission, no Media bytes. */
export class SubjectStorageOwner implements InfrastructureProducer {
  private issuer: InfrastructureIssuer | undefined;
  private readonly grants = new WeakMap<TransactionScope, SubjectGrant>();
  available = true;
  constructor(
    readonly fixture: SubjectInfrastructureFixture,
    readonly use: 'read' | 'write',
  ) {}
  bindIssuer(issuer: InfrastructureIssuer): void {
    this.issuer = issuer;
  }
  request(): InfrastructureRequest {
    return { kind: 'storage', use: this.use, localId: '../same%2Fobject' };
  }
  async grant(scope: TransactionScope, grant: SubjectGrant): Promise<object> {
    this.grants.set(scope, grant);
    return this.issue(scope);
  }
  async issue(scope: TransactionScope): Promise<object> {
    const grant = this.grants.get(scope);
    if (!grant || !this.issuer) throw new Error('Missing subject grant');
    return this.issuer.issue(
      scope,
      'same-owner-reference',
      await this.requireCurrent(scope, 'same-owner-reference', this.use),
    );
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts> {
    const grant = this.grants.get(scope);
    if (!this.available || !grant || reference !== 'same-owner-reference' || use !== this.use)
      throw new Error('SUBJECT_OWNER_DENIED');
    const resource = await this.fixture.repository.load(scope, grant.scenario.subjectId);
    if (!resource) throw new Error('SUBJECT_MISSING');
    const checked = await this.authorize(scope, grant, resource.proof);
    const workspace = await this.fixture.access.services.workspace.requireActive(scope);
    return {
      ...this.request(),
      kind: 'storage',
      binding: 'subject',
      tenantId: checked.resource.tenantId,
      actorUserId: checked.actorUserId,
      namespaceId: workspace.namespaceId,
      subjectId: checked.resource.subjectId,
      subjectGeneration: checked.resource.dialogGeneration,
      configRevision: checked.resource.assignmentVersion,
      resourceRevision: checked.resource.subjectVersion,
      projectionScope: 'subject-storage-' + this.use,
    };
  }
  private async authorize(scope: TransactionScope, grant: SubjectGrant, proof: object) {
    const authority = this.fixture.resources;
    if (this.use === 'read') {
      const permission = await authority.authorizeReplay(scope, grant.context, proof, {
        expectedGeneration: 0,
      });
      return authority.revalidateReplay(scope, permission);
    }
    const permission = await authority.authorize(scope, grant.context, proof, {
      action: 'media_upload',
      expectedSessionId: grant.scenario.sessionId,
      expectedGeneration: 0,
      expectedAssignmentVersion: 0,
    });
    return authority.revalidate(scope, permission);
  }
}
export class SubjectInfrastructureFixture {
  private readonly contexts: AccessContextResolver;
  readonly resources: CurrentSessionResourceAuthority;
  readonly repository: DrizzleDialogSessionsRepository;
  readonly infrastructure: CurrentTenantInfrastructure;
  readonly cleanupRows: { table: string; rows: number }[] = [];
  constructor(readonly access: AccessFixture) {
    const s = access.services;
    this.contexts = new AccessContextResolver(
      s.runner,
      deliveryLocalAuthentication(s.authentication),
      s.identity,
      s.workspace,
    );
    const read = new CurrentAccessReadFacade(
      this.contexts,
      new DrizzleCurrentReadAccessFacts(s.runner, s.database),
    );
    this.resources = new CurrentSessionResourceAuthority(
      s.runner,
      read,
      new DrizzleGroupCatalogRepository(s.runner, s.database),
    );
    this.repository = new DrizzleDialogSessionsRepository(
      s.runner,
      s.database,
      this.resources,
      new PostgresPendingSessionAttachment(s.runner, s.database),
    );
    this.infrastructure = new CurrentTenantInfrastructure(
      this.contexts,
      read,
      new TenantInfrastructureProofs(s.runner),
    );
  }
  async seed(): Promise<SubjectScenario> {
    const auth = await this.access.seed({ role: 'manager', actorOwner: false });
    const subjectId = randomUUID(),
      sessionId = randomUUID(),
      groupId = randomUUID();
    await this.access.database.admin.query(
      "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Subject storage fixture')",
      [groupId, auth.tenantId],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), auth.tenantId, auth.actorId, groupId],
    );
    await this.access.database.admin.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact','Subject storage fixture',$3)",
      [subjectId, auth.tenantId, groupId],
    );
    await this.access.database.admin.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
      [sessionId, auth.tenantId, subjectId, auth.actorId, groupId],
    );
    return { auth, subjectId, sessionId };
  }
  async run<T>(
    scenario: SubjectScenario,
    work: (scope: TransactionScope, grant: SubjectGrant) => Promise<T>,
  ): Promise<T> {
    const s = this.access.services;
    const admission = await s.authentication.verifyCookie(scenario.auth.cookie);
    const tenantId = scenario.auth.tenantId;
    return s.runner.run(
      {
        admission,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
          {
            rank: 30,
            namespace: 'messaging-subject',
            tenantId,
            resourceId: scenario.subjectId,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => {
        const context = await this.contexts.create(scope, {
          kind: 'local_cookie',
          proof: admission,
        });
        return work(scope, { context, scenario });
      },
    );
  }
  async accountCount(): Promise<number> {
    const result = await this.access.database.admin.query<{ rows: number }>(
      'SELECT count(*)::int AS rows FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])',
      [this.access.trackedTenantIds],
    );
    return result.rows[0]?.rows ?? -1;
  }
  async close(): Promise<void> {
    const db = this.access.database.admin;
    const ids = this.access.trackedTenantIds;
    for (const table of ['messaging.responsibilities', 'messaging.subjects'])
      await db.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [ids]);
    const end = db.end.bind(db);
    db.end = async (): Promise<void> => {
      try {
        await this.observeCleanup(ids);
      } finally {
        await end();
      }
    };
    try {
      await this.access.close();
    } finally {
      db.end = end;
    }
  }
  private async observeCleanup(ids: readonly string[]): Promise<void> {
    const tables = [
      'messaging.responsibilities',
      'messaging.subjects',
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
      'workspaces.workspaces',
    ];
    for (const table of tables) {
      const field = table === 'workspaces.workspaces' ? 'id' : 'tenant_id';
      const result = await this.access.database.admin.query<{ rows: number }>(
        'SELECT count(*)::int AS rows FROM ' + table + ' WHERE ' + field + '=ANY($1::uuid[])',
        [ids],
      );
      const rows = result.rows[0]?.rows ?? -1;
      this.cleanupRows.push({ table, rows });
      if (rows !== 0) throw new Error('Subject fixture cleanup incomplete');
    }
  }
}
export async function openSubjectInfrastructureFixture(): Promise<SubjectInfrastructureFixture> {
  return new SubjectInfrastructureFixture(await openAccessFixture());
}
