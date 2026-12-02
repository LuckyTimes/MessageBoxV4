import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DialogEmbedFacade } from '#modules/integrations';
import {
  IntegrationScopeRegistration,
  type IntegrationScopeProducer,
  type IntegrationScopeIssuer,
  type IntegrationScopeState,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
class DialogScopeUnavailable extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
const operations = {
  history: [
    {
      operation: 'history_read',
      method: 'GET',
      pathTemplate: '/api/v1/subjects/:subjectId/history',
    },
  ],
  upload: [
    {
      operation: 'media_upload',
      method: 'POST',
      pathTemplate: '/api/v1/subjects/:subjectId/attachments',
    },
  ],
  attach: [
    {
      operation: 'media_attach',
      method: 'POST',
      pathTemplate: '/api/v1/subjects/:subjectId/messages/:messageId/attachments',
    },
  ],
  media: [
    {
      operation: 'media_read',
      method: 'GET',
      pathTemplate: '/api/v1/subjects/:subjectId/attachments/:attachmentId',
    },
    {
      operation: 'media_read',
      method: 'GET',
      pathTemplate: '/api/v1/subjects/:subjectId/attachments/:attachmentId/content',
    },
    {
      operation: 'media_read',
      method: 'HEAD',
      pathTemplate: '/api/v1/subjects/:subjectId/attachments/:attachmentId/content',
    },
  ],
} satisfies Record<string, IntegrationScopeState['allowedOperations']>;
type DialogOperation = keyof typeof operations;
type DialogScopeEntry = Readonly<{ proof: unknown; operation: DialogOperation }>;

@Injectable()
export class DialogScopeProducer implements IntegrationScopeProducer, OnModuleInit {
  private issuer: IntegrationScopeIssuer | undefined;
  private readonly proofs = new WeakMap<TransactionScope, Map<string, DialogScopeEntry>>();
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly registration: IntegrationScopeRegistration,
  ) {}
  onModuleInit(): void {
    this.registration.registerProducer(this);
  }
  bindIssuer(issuer: IntegrationScopeIssuer): void {
    if (this.issuer) throw new DialogScopeUnavailable();
    this.issuer = issuer;
  }
  async issue(
    scope: TransactionScope,
    proof: unknown,
    operation: DialogOperation = 'history',
  ): Promise<object> {
    const s = await this.dialog.current(scope, proof);
    let entries = this.proofs.get(scope);
    if (!entries) {
      entries = new Map();
      this.proofs.set(scope, entries);
    }
    // Keep the history cursor's existing operation list and proof identity.
    const reference = operation === 'history' ? s.id : s.id + ':' + operation;
    entries.set(reference, { proof, operation });
    if (!this.issuer) throw new DialogScopeUnavailable();
    return this.issuer.issue(scope, reference, await this.requireCurrent(scope, reference));
  }
  async requireCurrent(scope: TransactionScope, reference: string): Promise<IntegrationScopeState> {
    const entry = this.proofs.get(scope)?.get(reference);
    if (!entry) throw new DialogScopeUnavailable();
    const s = await this.dialog.current(scope, entry.proof);
    return {
      tenantId: s.tenantId,
      mappedUserId: s.userId,
      integrationId: s.integrationId,
      mappingId: s.mappingId,
      integrationRevision: s.integrationRevision,
      mappingRevision: s.mappingRevision,
      sessionRevision: 1,
      scopeRevision: s.scopeRevision,
      lineageId: s.id,
      lineageGeneration: 1,
      purpose: 'dialog_iframe',
      subjectId: s.subjectId,
      enabled: !s.revoked,
      expiresAt: Date.parse(s.expiresAt),
      allowedOperations: operations[entry.operation],
    };
  }
}
