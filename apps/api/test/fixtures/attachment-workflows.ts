import type { AttachmentsFixture, AttachmentScenario } from './attachments.js';
import type { AttachmentAvailabilityTarget } from '../../src/modules/media/application/attachment-availability.facade.js';
import type { AttachmentAvailabilityMetadata } from '../../src/modules/media/domain/attachment-availability.js';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import { CurrentAccessFacade } from '../../src/modules/access/infrastructure/access-policy-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { CurrentAccessReadFacade } from '../../src/modules/access/infrastructure/access-read-plan.adapter.js';
import { DrizzleCurrentReadAccessFacts } from '../../src/modules/access/infrastructure/current-read-access-facts.js';
import { CurrentTenantInfrastructure } from '../../src/modules/access/infrastructure/tenant-infrastructure-adapter.js';
import { TenantInfrastructureProofs } from '../../src/modules/access/infrastructure/tenant-infrastructure-proof.js';
import { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import { CurrentIntegrationScope } from '../../src/modules/access/infrastructure/integration-scope.adapter.js';
import { CurrentHistoryReadAuthority } from '../../src/modules/access/infrastructure/history-read-authority.adapter.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { DrizzleDialogSessionsRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-dialog-sessions.repository.js';
import { PostgresPendingSessionAttachment } from '../../src/modules/messaging/infrastructure/persistence/pending-session-attachment.adapter.js';
import { CurrentMessageResourceReferences } from '../../src/modules/messaging/application/current-message-resource-references.js';
import { PostgresHistoryReader } from '../../src/modules/messaging/infrastructure/history-adapter.js';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import { PostgresMessageAttachmentReferences } from '../../src/modules/messaging/infrastructure/message-attachment-references.adapter.js';
import { PostgresAttachmentReferences } from '../../src/modules/media/infrastructure/attachment-reference.adapter.js';
import { PrivateAttachmentStorage } from '../../src/modules/media/infrastructure/private-attachment-storage.js';
import { PostgresAttachmentUploads } from '../../src/modules/media/infrastructure/persistence/drizzle-attachments.repository.js';
import { PostgresAttachmentAvailability } from '../../src/modules/media/infrastructure/persistence/attachment-availability.repository.js';
import { ManageAttachments } from '../../src/modules/media/application/attachments.js';
import {
  AttachmentAuthority,
  type AttachmentCommand,
} from '../../src/modules/media-entrypoints/application/attachment-authority.js';
import { AttachmentStorageProducer } from '../../src/modules/media-entrypoints/application/attachment-storage-producer.js';
import { AttachmentAssociations } from '../../src/modules/media-entrypoints/application/attachment-associations.js';
import {
  AttachmentSessions,
  AttachmentOperation,
} from '../../src/modules/media-entrypoints/application/attachment-sessions.js';
import { attachmentLocks } from '../../src/modules/media-entrypoints/application/attachment-planning.js';
import type { UploadMetadata } from '../../src/modules/media/domain/attachments.js';
import type { IntegrationFixture, IntegrationScenario } from './integration-scope.js';

function owners(base: IntegrationFixture) {
  const s = base.access.services;
  const contexts = new AccessContextResolver(
    s.runner,
    deliveryLocalAuthentication(s.authentication),
    s.identity,
    s.workspace,
  );
  const read = new CurrentAccessReadFacade(
    contexts,
    new DrizzleCurrentReadAccessFacts(s.runner, s.database),
  );
  const access = new CurrentAccessFacade(
    contexts,
    new DrizzleCurrentAccessFacts(s.runner, s.database),
  );
  const resources = new CurrentSessionResourceAuthority(
    s.runner,
    read,
    new DrizzleGroupCatalogRepository(s.runner, s.database),
  );
  const sessions = new DrizzleDialogSessionsRepository(
    s.runner,
    s.database,
    resources,
    new PostgresPendingSessionAttachment(s.runner, s.database),
  );
  const history = new CurrentHistoryReadAuthority(s.runner, read);
  const references = new CurrentMessageResourceReferences(
    read,
    new PostgresHistoryReader(s.runner, s.database, read, history),
    sessions,
    new PostgresHistoryAccounts(s.runner, s.database),
  );
  const infrastructure = new CurrentTenantInfrastructure(
    contexts,
    read,
    new TenantInfrastructureProofs(s.runner),
  );
  const gate = new CurrentIntegrationScope(s.runner, read, resources, history);
  gate.registerProducer(base.owner);
  return { access, read, resources, references, infrastructure, gate };
}
export class AttachmentWorkflows {
  readonly availability: PostgresAttachmentAvailability;
  readonly media: ManageAttachments;
  readonly messages: PostgresMessageAttachmentReferences;
  private readonly sessions: AttachmentSessions;
  private readonly owners;
  private readonly authority: AttachmentAuthority;
  constructor(
    readonly base: IntegrationFixture,
    config: AppConfig,
  ) {
    const s = base.access.services;
    this.owners = owners(base);
    const o = this.owners;
    const authority = new AttachmentAuthority(o.access, o.read, o.references, o.resources);
    this.authority = authority;
    const storage = new PrivateAttachmentStorage(config);
    this.availability = new PostgresAttachmentAvailability(s.runner, s.database, storage);
    this.media = new ManageAttachments(
      new PostgresAttachmentUploads(s.runner, s.database),
      storage,
      this.availability,
    );
    this.messages = new PostgresMessageAttachmentReferences(
      s.runner,
      s.database,
      new PostgresAttachmentReferences(s.runner, s.database),
    );
    const producer = new AttachmentStorageProducer(
      authority,
      s.workspace,
      o.infrastructure,
      o.infrastructure,
    );
    const associations = new AttachmentAssociations(authority, o.gate, o.gate);
    this.sessions = new AttachmentSessions(
      authority,
      associations,
      new AttachmentOperation(authority, producer, this.media, this.messages),
    );
  }
  enable(c: IntegrationScenario): void {
    this.base.owner.set(c.reference, {
      ...this.base.owner.state(c.reference),
      allowedOperations: [
        {
          operation: 'media_upload',
          method: 'POST',
          pathTemplate: '/api/v1/subjects/:subjectId/attachments',
        },
        {
          operation: 'media_attach',
          method: 'POST',
          pathTemplate: '/api/v1/subjects/:subjectId/messages/:messageId/attachments',
        },
      ],
    });
  }
  command(c: IntegrationScenario, attached = false): AttachmentCommand {
    return {
      subjectId: c.subjectId,
      sessionId: c.sessionId,
      generation: 0,
      assignmentVersion: 0,
      messageId: attached ? c.messageId : null,
    };
  }
  async run<T>(
    c: IntegrationScenario,
    attached: boolean,
    work: (scope: TransactionScope, context: object, integrationProof: object) => Promise<T>,
  ): Promise<T> {
    const s = this.base.access.services;
    const proof = await s.authentication.verifyCookie(c.auth.cookie);
    return s.runner.run(
      {
        admission: proof,
        operationId: 'media-own-workflow',
        locks: attachmentLocks(c.auth.tenantId, this.command(c, attached), [c.accountId]),
      },
      async (scope) => {
        const context = await this.owners.access.resolveCurrentContext(scope, {
          kind: 'local_cookie',
          proof,
        });
        return work(scope, context, this.base.owner.issue(scope, c.reference));
      },
    );
  }
  async metadata<T>(
    c: IntegrationScenario,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    return this.run(c, true, async (scope, context) => {
      const authorization = await this.authority.authorizeContext(
        scope,
        context,
        this.command(c, true),
      );
      const result = await work(scope);
      await this.authority.revalidate(scope, authorization);
      return result;
    });
  }
  async descriptor(
    c: IntegrationScenario,
    protectedContent = false,
  ): Promise<{ target: AttachmentAvailabilityTarget; metadata: AttachmentAvailabilityMetadata }> {
    return this.metadata(c, async (scope) => {
      const recorded = await this.messages.record(scope, {
        subjectId: c.subjectId,
        messageId: c.messageId,
        kinds: ['image'],
      });
      const id = recorded.attachmentIds[0];
      if (!id) throw new Error('No actual descriptor');
      const target = { id, subjectId: c.subjectId, messageId: c.messageId, generation: 0 };
      const metadata = await this.availability.initialize(scope, {
        target,
        unsupported: false,
        provenance: {
          generation: 0,
          sourceAt: '2026-01-02T00:00:00.000Z',
          cutoffAt: '2026-01-01T00:00:00.000Z',
          protected: protectedContent,
          viewOnce: false,
          control: false,
          tombstone: false,
        },
      });
      return { target, metadata };
    });
  }
  async upload(c: IntegrationScenario): Promise<UploadMetadata> {
    const content = {
      kind: 'document' as const,
      filename: 'integration.txt',
      mime: 'text/plain',
      bytes: Buffer.from('integration actual bytes'),
    };
    const input = { command: this.command(c), key: randomUUID(), content };
    const row = await this.run(c, false, (scope, context, integrationProof) =>
      this.sessions.prepareInScope(scope, { context, integrationProof }, input),
    );
    await this.media.write(row, content);
    return this.run(c, false, (scope, context, integrationProof) =>
      this.sessions.finalizeInScope(
        scope,
        { context, integrationProof },
        { command: input.command, id: row.id },
      ),
    );
  }
  associate(c: IntegrationScenario, id: string, key: string): Promise<UploadMetadata> {
    return this.run(c, true, (scope, context, integrationProof) =>
      this.sessions.associateInScope(
        scope,
        { context, integrationProof },
        { command: this.command(c, true), uploadId: id, key },
      ),
    );
  }
}

export async function setAttachmentRole(
  f: AttachmentsFixture,
  c: AttachmentScenario,
  role: 'manager' | 'supervisor' | 'tenant_admin',
  owner = false,
): Promise<void> {
  await f.baseFixture.access.database.admin.query(
    'UPDATE identity.memberships SET role=$1,has_owner_grant=$2 WHERE tenant_id=$3 AND user_id=$4',
    [role, owner, c.auth.tenantId, c.auth.actorId],
  );
}

export async function mutateAttachmentAuthority(
  f: AttachmentsFixture,
  c: AttachmentScenario,
  kind: 'disabled' | 'revoked' | 'closed' | 'generation' | 'transfer',
): Promise<void> {
  if (kind === 'transfer') {
    await f.baseFixture.access.database.admin.query(
      'UPDATE messaging.responsibilities SET owner_user_id=$1 WHERE tenant_id=$2',
      [c.auth.targetId, c.auth.tenantId],
    );
    return;
  }
  const statements = {
    disabled: 'UPDATE identity.users SET enabled=false WHERE tenant_id=$1',
    revoked: 'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE tenant_id=$1',
    closed:
      "UPDATE messaging.responsibilities SET ended_at=clock_timestamp(),close_reason='closed' WHERE tenant_id=$1",
    generation:
      'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1',
  };
  await f.baseFixture.access.database.admin.query(statements[kind], [c.auth.tenantId]);
}

export async function secondAttachmentMessage(
  f: AttachmentsFixture,
  c: AttachmentScenario,
): Promise<string> {
  const id = randomUUID();
  await f.baseFixture.access.database.admin.query(
    'INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author) SELECT $2,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author FROM messaging.messages WHERE tenant_id=$1 AND id=$3',
    [c.auth.tenantId, id, c.messageId],
  );
  return id;
}
