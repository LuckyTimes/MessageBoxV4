import { randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CurrentHistoryReadAuthority } from '../../src/modules/access/infrastructure/history-read-authority.adapter.js';
import { CurrentIntegrationScope } from '../../src/modules/access/infrastructure/integration-scope.adapter.js';
import { CurrentIntegrationRevocation } from '../../src/modules/access/infrastructure/integration-revocation-adapter.js';
import { IntegrationRevocationAuthority } from '../../src/modules/access/infrastructure/integration-revocation-authority.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import { CurrentMessageResourceReferences } from '../../src/modules/messaging/application/current-message-resource-references.js';
import { PostgresHistoryReader } from '../../src/modules/messaging/infrastructure/history-adapter.js';
import { PostgresAttachmentUploads } from '../../src/modules/media/infrastructure/persistence/drizzle-attachments.repository.js';
import { BoundedMediaDeliveryRepresentation } from '../../src/modules/media/infrastructure/media-delivery-adapter.js';
import { MediaDelivery } from '../../src/modules/media/application/media-delivery.js';
import { AttachmentReads } from '../../src/modules/media-entrypoints/application/attachment-reads.js';
import {
  MediaDeliverySessions,
  type IntegratedMediaPrincipal,
  type IntegratedMediaRequest,
  type IntegratedMediaDelivery,
} from '../../src/modules/media-entrypoints/application/media-delivery-sessions.js';
import { ControlledRevocationOwner } from './revocation-integration-owner.js';
import type { AttachmentsFixture, AttachmentScenario } from './media-delivery.js';

export class DeliveryIntegrationFixture {
  readonly sessions: MediaDeliverySessions;
  readonly owner: ControlledRevocationOwner;
  readonly revocationContext: object;
  constructor(
    readonly fixture: AttachmentsFixture,
    readonly context: AttachmentScenario,
  ) {
    const base = fixture.baseFixture;
    const s = base.access.services;
    const history = new CurrentHistoryReadAuthority(s.runner, s.read);
    const references = deliveryReferences(fixture, history);
    const gate = new CurrentIntegrationScope(s.runner, s.read, base.resources, history);
    gate.registerProducer(base.owner);
    const revocation = new CurrentIntegrationRevocation(
      new IntegrationRevocationAuthority(
        s.runner,
        s.identity,
        s.workspace,
        new DrizzleCurrentAccessFacts(s.runner, s.database),
      ),
    );
    this.owner = new ControlledRevocationOwner(s.runner);
    revocation.registerProducer(this.owner);
    const state = base.owner.state(context.reference);
    this.revocationContext = this.owner.issue({
      tenantId: context.auth.tenantId,
      actorUserId: context.auth.actorId,
      authKind: state.purpose,
      integrationId: state.integrationId,
      mappingId: state.mappingId,
      sessionId: randomUUID(),
      lineageId: state.lineageId,
      integrationRevision: 1,
      keyRevision: 1,
      mappingRevision: 1,
      sessionRevision: 1,
      scopeRevision: 1,
      lineageGeneration: 1,
      scopeSubjectId: state.subjectId,
      enabled: true,
    });
    this.sessions = new MediaDeliverySessions(
      new AttachmentReads(s.read, references, base.resources, fixture.workflows.media),
      gate,
      revocation,
      new MediaDelivery(
        fixture.workflows.media,
        new PostgresAttachmentUploads(s.runner, s.database),
        fixture.workflows.availability,
        new BoundedMediaDeliveryRepresentation(),
      ),
    );
  }
  enable(): void {
    const base = this.fixture.baseFixture;
    base.owner.set(this.context.reference, {
      ...base.owner.state(this.context.reference),
      allowedOperations: ['GET', 'HEAD'].map((method) => ({
        operation: 'media_read' as const,
        method,
        pathTemplate: '/api/v1/subjects/:subjectId/attachments/:attachmentId/content',
      })),
    });
  }
  async run<T>(
    work: (scope: TransactionScope, principal: IntegratedMediaPrincipal) => Promise<T>,
  ): Promise<T> {
    const services = this.fixture.baseFixture.access.services;
    const proof = await services.authentication.verifyCookie(this.context.auth.cookie);
    return this.fixture.workflows.run(
      this.context,
      true,
      async (scope, _context, integrationProof) =>
        work(scope, {
          context: await services.facade.resolveCurrentContext(scope, {
            kind: 'local_cookie',
            proof,
          }),
          integrationProof,
          revocationContext: this.revocationContext,
        }),
    );
  }
  prepare(request: IntegratedMediaRequest): Promise<IntegratedMediaDelivery> {
    return this.run((scope, principal) =>
      this.sessions.prepareInScope(scope, principal, { request, range: 'bytes=0-2' }),
    );
  }
  changeMapping(): Promise<void> {
    return this.fixture.baseFixture.access.run(this.context.auth, 'exclusive', async () => {
      this.owner.replace(this.revocationContext, { mappingRevision: 2 });
      await Promise.resolve();
    });
  }
  publish(active: IntegratedMediaDelivery): Promise<boolean> {
    return this.run((scope, principal) =>
      this.sessions.publishInScope(scope, principal, { active, write: () => true }),
    );
  }
}

function deliveryReferences(fixture: AttachmentsFixture, history: CurrentHistoryReadAuthority) {
  const base = fixture.baseFixture;
  const s = base.access.services;
  return new CurrentMessageResourceReferences(
    s.read,
    new PostgresHistoryReader(s.runner, s.database, s.read, history),
    base.repository,
    new PostgresHistoryAccounts(s.runner, s.database),
  );
}
