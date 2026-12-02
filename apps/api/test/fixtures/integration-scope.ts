import { createIntegrationScopeAuthority } from './integration-scope-authority.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { PostgresPendingSessionAttachment } from '../../src/modules/messaging/infrastructure/persistence/pending-session-attachment.adapter.js';
import { randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  IntegrationScopeRequest,
  IntegrationAuthorityProofs,
} from '../../src/modules/access/application/integration-scope.js';
import { CurrentIntegrationScope } from '../../src/modules/access/infrastructure/integration-scope.adapter.js';
import { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import { DrizzleDialogSessionsRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-dialog-sessions.repository.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';

import * as integrationOwners from './integration-scope-producers.js';

export interface IntegrationScenario {
  readonly auth: AccessScenario;
  readonly subjectId: string;
  readonly sessionId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly groupId: string;
  readonly hiddenGroupId: string;
  readonly messageId: string;
  readonly reference: string;
}
export interface IntegrationBound {
  readonly scope: TransactionScope;
  readonly context: object;
  readonly proof: object;
  readonly resourceProof: object;
  readonly authority: IntegrationAuthorityProofs;
  readonly request: IntegrationScopeRequest;
}
export class IntegrationFixture {
  readonly owner = new integrationOwners.SyntheticIntegrationOwner();
  readonly gate: CurrentIntegrationScope;
  readonly resources: CurrentSessionResourceAuthority;
  readonly repository: DrizzleDialogSessionsRepository;
  private readonly associations: integrationOwners.SyntheticAssociationOwner;
  private readonly tenants: string[] = [];
  constructor(readonly access: AccessFixture) {
    const services = access.services;
    this.resources = new CurrentSessionResourceAuthority(
      services.runner,
      services.read,
      new DrizzleGroupCatalogRepository(services.runner, services.database),
    );
    this.repository = new DrizzleDialogSessionsRepository(
      services.runner,
      services.database,
      this.resources,
      new PostgresPendingSessionAttachment(services.runner, services.database),
    );
    this.gate = createIntegrationScopeAuthority(access, this.resources);
    this.associations = new integrationOwners.SyntheticAssociationOwner(access);
    this.gate.registerProducer(this.owner);
    this.gate.registerAssociationProducer(this.associations);
  }
  async seed(
    purpose: 'full_iframe' | 'dialog_iframe' = 'dialog_iframe',
  ): Promise<IntegrationScenario> {
    const auth = await this.access.seed({ role: 'manager', actorOwner: false });
    this.tenants.push(auth.tenantId);
    const record = {
      auth,
      subjectId: randomUUID(),
      sessionId: randomUUID(),
      conversationId: randomUUID(),
      accountId: randomUUID(),
      groupId: randomUUID(),
      hiddenGroupId: randomUUID(),
      messageId: randomUUID(),
      reference: randomUUID(),
    };
    await integrationOwners.seedIntegrationAccount(this.access, auth.tenantId, record.accountId);
    await this.seedRows(record);
    this.owner.set(record.reference, {
      tenantId: auth.tenantId,
      mappedUserId: auth.actorId,
      integrationId: randomUUID(),
      mappingId: randomUUID(),
      integrationRevision: 1,
      mappingRevision: 1,
      sessionRevision: 1,
      scopeRevision: 1,
      lineageId: randomUUID(),
      lineageGeneration: 1,
      purpose,
      subjectId: purpose === 'dialog_iframe' ? record.subjectId : null,
      enabled: true,
      expiresAt: Date.now() + 3600000,
      allowedOperations: [
        {
          operation: 'subject_mark_read',
          method: 'POST',
          pathTemplate: '/api/v1/subjects/:id/read',
        },
        { operation: 'session_replay', method: 'READ', pathTemplate: 'session_replay' },
      ],
    });
    return record;
  }
  private async seedRows(record: IntegrationScenario): Promise<void> {
    const db = this.access.database.admin;
    const { auth, subjectId, groupId, hiddenGroupId, conversationId, accountId, sessionId } =
      record;
    await db.query(
      "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Visible'),($3,$2,'Hidden')",
      [groupId, auth.tenantId, hiddenGroupId],
    );
    await db.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), auth.tenantId, auth.actorId, groupId],
    );
    await db.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact','Synthetic integration',$3)",
      [subjectId, auth.tenantId, groupId],
    );
    await db.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity) VALUES($1,$2,$3,$4,'synthetic','{}')",
      [conversationId, auth.tenantId, subjectId, accountId],
    );
    await db.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
      [sessionId, auth.tenantId, subjectId, auth.actorId, groupId],
    );
    await db.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author) VALUES($1,$2,$3,$4,$5,$6,$7,'inbound','live','{}')",
      [record.messageId, auth.tenantId, subjectId, conversationId, accountId, sessionId, groupId],
    );
  }
  async run<T>(
    record: IntegrationScenario,
    work: (bound: IntegrationBound) => Promise<T>,
    replay = false,
  ): Promise<T> {
    const services = this.access.services;
    const proof = await services.authentication.verifyCookie(record.auth.cookie);
    return services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: record.auth.tenantId,
            resourceId: record.auth.tenantId,
            mode: 'shared',
          },
          integrationOwners.integrationAccountLock(record.auth.tenantId, record.accountId),
          {
            rank: 30,
            namespace: 'messaging-subject',
            tenantId: record.auth.tenantId,
            resourceId: record.subjectId,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => work(await this.bind(scope, proof, record, replay)),
    );
  }
  private async bind(
    scope: TransactionScope,
    proof: object,
    record: IntegrationScenario,
    replay: boolean,
  ): Promise<IntegrationBound> {
    const services = this.access.services;
    const context = await services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const resource = await this.repository.load(scope, record.subjectId);
    if (!resource) throw new Error('Missing actual synthetic subject');
    const command = {
      subjectId: record.subjectId,
      sessionId: record.sessionId,
      dialogGeneration: 0,
      expectedAssignmentVersion: 0,
      messageIds: [record.messageId],
    };
    const readPlan = await services.read.create(scope, context);
    const resourcePermission = replay
      ? await this.resources.authorizeReplay(scope, context, resource.proof, {
          expectedGeneration: 0,
        })
      : await this.resources.authorize(scope, context, resource.proof, {
          action: 'mark_read',
          expectedSessionId: record.sessionId,
          expectedGeneration: 0,
          expectedAssignmentVersion: 0,
        });
    const associationProof = await this.associations.issue({
      scope,
      actorUserId: record.auth.actorId,
      plan: readPlan,
      command,
    });
    return {
      scope,
      context,
      resourceProof: resource.proof,
      proof: this.owner.issue(scope, record.reference),
      authority: { readPlan, resourcePermission, associationProof },
      request: integrationRequest(record, replay),
    };
  }
  async association(
    record: IntegrationScenario,
    bound: IntegrationBound,
    ids: readonly string[],
  ): Promise<object> {
    return this.associations.issue({
      scope: bound.scope,
      actorUserId: record.auth.actorId,
      plan: objectReadPlan(bound.authority.readPlan),
      command: {
        subjectId: record.subjectId,
        sessionId: record.sessionId,
        dialogGeneration: 0,
        expectedAssignmentVersion: 0,
        messageIds: ids,
      },
    });
  }
  async nestedIds(
    kind: 'missing' | 'foreign' | 'other-subject' | 'hidden',
    record: IntegrationScenario,
    other: IntegrationScenario,
  ): Promise<readonly string[]> {
    if (kind === 'foreign') return [other.messageId];
    const id = randomUUID();
    if (kind === 'missing') return [id];
    const db = this.access.database.admin;
    let subjectId = record.subjectId;
    if (kind === 'other-subject') {
      subjectId = randomUUID();
      await db.query(
        "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact','Other synthetic',$3)",
        [subjectId, record.auth.tenantId, record.groupId],
      );
    }
    await db.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,direction,source,author) VALUES($1,$2,$3,$4,$5,$6,'inbound','history','{}')",
      [
        id,
        record.auth.tenantId,
        subjectId,
        record.conversationId,
        record.accountId,
        kind === 'hidden' ? record.hiddenGroupId : record.groupId,
      ],
    );
    return [id];
  }
  async effects(record: IntegrationScenario): Promise<number> {
    const result = await this.access.database.admin.query<{ count: number }>(
      'SELECT count(*)::integer AS count FROM messaging.message_reads WHERE tenant_id=$1',
      [record.auth.tenantId],
    );
    return result.rows[0]?.count ?? -1;
  }
  async close(): Promise<void> {
    for (const table of [
      'message_reads',
      'messages',
      'responsibilities',
      'conversations',
      'subjects',
    ])
      await this.access.database.admin.query(
        'DELETE FROM messaging.' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
    await integrationOwners.cleanIntegrationAccounts(this.access, this.tenants);
    await this.access.close();
  }
}
function integrationRequest(record: IntegrationScenario, replay: boolean): IntegrationScopeRequest {
  return {
    operation: replay ? 'session_replay' : 'subject_mark_read',
    method: replay ? 'READ' : 'POST',
    pathTemplate: replay ? 'session_replay' : '/api/v1/subjects/:id/read',
    subjectId: record.subjectId,
    messageIds: replay ? [] : [record.messageId],
  };
}
function objectReadPlan(plan: unknown): object {
  if (typeof plan !== 'object' || plan === null) throw new Error('Missing genuine read plan');
  return plan;
}
export async function openIntegrationFixture(): Promise<IntegrationFixture> {
  return new IntegrationFixture(await openAccessFixture());
}
