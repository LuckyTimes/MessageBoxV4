import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  CabinetSsoFacade,
  DialogEmbedFacade,
  type CabinetState,
  type DialogState,
} from '#modules/integrations';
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
  richContent: [
    {
      operation: 'media_read',
      method: 'GET',
      pathTemplate: '/api/v1/dialog-embed/stories/:storyId',
    },
    {
      operation: 'media_read',
      method: 'GET',
      pathTemplate: '/api/v1/dialog-embed/stories',
    },
    ...(['GET', 'HEAD'] as const).flatMap((method) =>
      ['/api/v1/dialog-embed/stories/:storyId/content', '/api/v1/dialog-embed/avatar'].map(
        (pathTemplate) => ({ operation: 'media_read' as const, method, pathTemplate }),
      ),
    ),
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
type ScopeEntry =
  | Readonly<{ kind: 'dialog_iframe'; proof: unknown; operation: DialogOperation }>
  | Readonly<{ kind: 'full_iframe'; proof: unknown }>;

function sessionIdentity(state: CabinetState | DialogState) {
  return {
    tenantId: state.tenantId,
    mappedUserId: state.userId,
    integrationId: state.integrationId,
    mappingId: state.mappingId,
    integrationRevision: state.integrationRevision,
    mappingRevision: state.mappingRevision,
    sessionRevision: 1,
    enabled: !state.revoked,
    expiresAt: Date.parse(state.expiresAt),
  };
}

@Injectable()
export class DialogScopeProducer implements IntegrationScopeProducer, OnModuleInit {
  private issuer: IntegrationScopeIssuer | undefined;
  private readonly proofs = new WeakMap<TransactionScope, Map<string, ScopeEntry>>();
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly registration: IntegrationScopeRegistration,
    private readonly cabinet: CabinetSsoFacade,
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
    // Keep the history cursor's existing operation list and proof identity.
    const reference = operation === 'history' ? s.id : s.id + ':' + operation;
    return this.issueInScope(scope, reference, { kind: 'dialog_iframe', proof, operation });
  }
  async issueCabinetMedia(scope: TransactionScope, proof: unknown): Promise<object> {
    const session = await this.cabinet.requireSession(scope, proof);
    return this.issueInScope(scope, 'cabinet:' + session.id + ':media', {
      kind: 'full_iframe',
      proof,
    });
  }
  private async issueInScope(
    scope: TransactionScope,
    reference: string,
    entry: ScopeEntry,
  ): Promise<object> {
    let entries = this.proofs.get(scope);
    if (!entries) {
      entries = new Map();
      this.proofs.set(scope, entries);
    }
    entries.set(reference, entry);
    if (!this.issuer) throw new DialogScopeUnavailable();
    return this.issuer.issue(scope, reference, await this.requireCurrent(scope, reference));
  }
  async requireCurrent(scope: TransactionScope, reference: string): Promise<IntegrationScopeState> {
    const entry = this.proofs.get(scope)?.get(reference);
    if (!entry) throw new DialogScopeUnavailable();
    if (entry.kind === 'full_iframe') {
      const session = await this.cabinet.requireSession(scope, entry.proof);
      return {
        ...sessionIdentity(session),
        scopeRevision: 1,
        lineageId: session.lineageId,
        lineageGeneration: session.lineageGeneration,
        purpose: 'full_iframe',
        subjectId: null,
        allowedOperations: operations.media,
      };
    }
    const s = await this.dialog.current(scope, entry.proof);
    return {
      ...sessionIdentity(s),
      scopeRevision: s.scopeRevision,
      lineageId: s.id,
      lineageGeneration: 1,
      purpose: 'dialog_iframe',
      subjectId: s.subjectId,
      allowedOperations: operations[entry.operation],
    };
  }
}
