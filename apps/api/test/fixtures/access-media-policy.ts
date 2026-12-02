import { randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  IntegrationAssociationIssuer,
  IntegrationAssociationProducer,
  IntegrationAssociationState,
  IntegrationScopeRequest,
  IntegrationAuthorityProofs,
} from '../../src/modules/access/application/integration-scope.js';
import { SessionResourceUnavailableError } from '../../src/modules/access/application/session-resource-authority.js';
import { MessageResourceReferencesFacade } from '#modules/messaging';
import { CurrentMessageResourceReferences } from '../../src/modules/messaging/application/current-message-resource-references.js';
import { PostgresHistoryReader } from '../../src/modules/messaging/infrastructure/history-adapter.js';
import { CurrentHistoryReadAuthority } from '../../src/modules/access/infrastructure/history-read-authority.adapter.js';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import { createIntegrationScopeAuthority } from './integration-scope-authority.js';
import {
  openIntegrationFixture,
  type IntegrationFixture,
  type IntegrationScenario,
} from './integration-scope.js';

export type MediaAction = 'media_upload' | 'media_attach';
export interface MediaBound {
  readonly scope: TransactionScope;
  readonly context: object;
  readonly reference: object;
  readonly proof: object;
  readonly authority: IntegrationAuthorityProofs;
  readonly request: IntegrationScopeRequest;
}
interface Entry {
  readonly scope: TransactionScope;
  readonly reference: object;
  readonly operation: MediaAction;
}
/** Consumer contract fixture, not the production Media workflow or a session issuer. */
class ReferenceAssociations implements IntegrationAssociationProducer {
  private issuer: IntegrationAssociationIssuer | undefined;
  private readonly entries = new Map<string, Entry>();
  constructor(private readonly references: MessageResourceReferencesFacade) {}
  bindIssuer(issuer: IntegrationAssociationIssuer): void {
    this.issuer = issuer;
  }
  async issue(entry: Entry): Promise<object> {
    if (!this.issuer) throw new Error('Missing test registration');
    const key = randomUUID();
    this.entries.set(key, entry);
    return this.issuer.issue(entry.scope, key, await this.requireCurrent(entry.scope, key));
  }
  async requireCurrent(scope: TransactionScope, key: string): Promise<IntegrationAssociationState> {
    const entry = this.entries.get(key);
    if (entry?.scope !== scope) throw new SessionResourceUnavailableError();
    const facts = await this.references.revalidate(scope, entry.reference);
    if (facts.activeSessionId === null) throw new SessionResourceUnavailableError();
    return {
      operation: entry.operation,
      tenantId: facts.tenantId,
      actorUserId: facts.actorUserId,
      subjectId: facts.subjectId,
      sessionId: facts.activeSessionId,
      dialogGeneration: facts.dialogGeneration,
      assignmentVersion: facts.assignmentVersion,
      messageIds: facts.message === null ? [] : [facts.message.messageId],
    };
  }
}
export function mediaRequest(c: IntegrationScenario, action: MediaAction): IntegrationScopeRequest {
  return {
    operation: action,
    method: 'POST',
    pathTemplate:
      action === 'media_upload'
        ? '/api/v1/subjects/:subjectId/attachments'
        : '/api/v1/subjects/:subjectId/messages/:messageId/attachments',
    subjectId: c.subjectId,
    messageIds: action === 'media_upload' ? [] : [c.messageId],
  };
}
export class MediaPolicyFixture {
  readonly references: MessageResourceReferencesFacade;
  readonly gate;
  private readonly associations: ReferenceAssociations;
  constructor(readonly base: IntegrationFixture) {
    const s = base.access.services;
    this.references = new CurrentMessageResourceReferences(
      s.read,
      new PostgresHistoryReader(
        s.runner,
        s.database,
        s.read,
        new CurrentHistoryReadAuthority(s.runner, s.read),
      ),
      base.repository,
      new PostgresHistoryAccounts(s.runner, s.database),
    );
    this.gate = createIntegrationScopeAuthority(base.access, base.resources);
    this.associations = new ReferenceAssociations(this.references);
    this.gate.registerProducer(base.owner);
    this.gate.registerAssociationProducer(this.associations);
  }
  async seed(
    purpose: 'full_iframe' | 'dialog_iframe' = 'dialog_iframe',
  ): Promise<IntegrationScenario> {
    const c = await this.base.seed(purpose);
    this.base.owner.set(c.reference, {
      ...this.base.owner.state(c.reference),
      allowedOperations: [
        mediaRequest(c, 'media_upload'),
        mediaRequest(c, 'media_attach'),
        {
          operation: 'subject_mark_read',
          method: 'POST',
          pathTemplate: '/api/v1/subjects/:id/read',
        },
      ],
    });
    return c;
  }
  async run<T>(
    c: IntegrationScenario,
    action: MediaAction,
    work: (bound: MediaBound) => Promise<T>,
  ): Promise<T> {
    const s = this.base.access.services;
    const tenantId = c.auth.tenantId;
    const proof = await s.authentication.verifyCookie(c.auth.cookie);
    return s.runner.run(
      {
        admission: proof,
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
            rank: 20,
            namespace: 'connections-account',
            tenantId,
            resourceId: c.accountId,
            mode: 'shared',
          },
          {
            rank: 30,
            namespace: 'messaging-subject',
            tenantId,
            resourceId: c.subjectId,
            mode: 'exclusive',
          },
          {
            rank: 40,
            namespace: 'messaging-message',
            tenantId,
            resourceId: c.messageId,
            mode: 'shared',
          },
        ],
      },
      async (scope) => work(await this.bind(scope, proof, c, action)),
    );
  }
  private async bind(
    scope: TransactionScope,
    auth: object,
    c: IntegrationScenario,
    action: MediaAction,
  ): Promise<MediaBound> {
    const s = this.base.access.services;
    const context = await s.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof: auth,
    });
    const readPlan = await s.read.create(scope, context);
    const reference = await this.references.load(scope, readPlan, {
      subjectId: c.subjectId,
      messageId: action === 'media_upload' ? null : c.messageId,
      expectedGeneration: 0,
    });
    const facts = await this.references.revalidate(scope, reference);
    const resourcePermission = await this.base.resources.authorize(
      scope,
      context,
      facts.sessionResource,
      {
        action,
        expectedSessionId: c.sessionId,
        expectedGeneration: 0,
        expectedAssignmentVersion: 0,
      },
    );
    const associationProof = await this.associations.issue({ scope, reference, operation: action });
    return {
      scope,
      context,
      reference,
      proof: this.base.owner.issue(scope, c.reference),
      authority: { readPlan, resourcePermission, associationProof },
      request: mediaRequest(c, action),
    };
  }
  authorize(b: MediaBound): Promise<object> {
    return this.gate.authorize(b.scope, b.proof, b.request, b.authority);
  }
}
export async function openMediaPolicyFixture(): Promise<MediaPolicyFixture> {
  return new MediaPolicyFixture(await openIntegrationFixture());
}
