import { Injectable } from '@nestjs/common';
import { IntegrationScopeFacade, SessionResourceAuthorityFacade } from '#modules/access';
import { DialogEmbedFacade } from '#modules/integrations';
import type {
  CurrentRichContentAdmission,
  PrivateResourceMethod,
} from '#modules/media-entrypoints';
import { AttachmentUnavailableError } from '#modules/media';
import { MessageResourceReferencesFacade } from '#modules/messaging';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { DialogOwners } from './dialog-embed-api.js';

class RichContentScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';

  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}
type ScopeRequest = Readonly<{
  bearer: string;
  revision: string[] | undefined;
  method: PrivateResourceMethod;
  pathTemplate: string;
  expectedGeneration: number;
}>;
type ScopePermission = Readonly<{
  proof: object;
  context: unknown;
  plan: object;
  subjectId: string;
  method: PrivateResourceMethod;
  pathTemplate: string;
  expectedGeneration: number;
}>;

@Injectable()
export class DialogRichContentScope {
  constructor(
    private readonly owners: DialogOwners,
    private readonly integration: IntegrationScopeFacade,
    private readonly references: MessageResourceReferencesFacade,
    private readonly resources: SessionResourceAuthorityFacade,
  ) {}

  async authorize(scope: TransactionScope, input: ScopePermission): Promise<string> {
    const { proof, context, plan, subjectId, expectedGeneration, method, pathTemplate } = input;
    const reference = await this.references.load(scope, plan, {
      subjectId,
      expectedGeneration,
      messageId: null,
    });
    const current = await this.references.revalidate(scope, reference);
    if (current.subjectId !== subjectId) throw new AttachmentUnavailableError();
    const resourcePermission = await this.resources.authorizeReplay(
      scope,
      context,
      current.sessionResource,
      { expectedGeneration },
    );
    const integrationProof = await this.owners.scopes.issue(scope, proof, 'richContent');
    const permission = await this.integration.authorize(
      scope,
      integrationProof,
      { operation: 'media_read', method, pathTemplate, subjectId, messageIds: [] },
      { readPlan: plan, resourcePermission },
    );
    const checked = await this.integration.revalidate(scope, permission);
    return JSON.stringify(checked.integration);
  }
}

@Injectable()
export class DialogRichContentAdmission {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly transactions: TransactionRunner,
    private readonly owners: DialogOwners,
    private readonly scope: DialogRichContentScope,
  ) {}

  async read(
    input: ScopeRequest,
    signal: AbortSignal,
  ): Promise<
    Readonly<{
      subjectId: string;
      admission: CurrentRichContentAdmission;
    }>
  > {
    const { bearer, revision, ...selection } = input;
    const proof = await this.dialog.bearer(bearer, 'read');
    const { tenantId } = this.dialog.resolve(proof);
    const { subjectId, scopeRevision } = await this.transactions.run(
      {
        admission: proof,
        operationId: 'dialog:private-rich-content',
        signal,
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'exclusive',
          },
        ],
      },
      (scope) => this.dialog.current(scope, proof),
    );
    if (revision?.length !== 1 || revision[0] !== String(scopeRevision))
      throw new RichContentScopeConflict();
    const kind = 'dialog_iframe' as const;
    return {
      subjectId,
      admission: {
        proof,
        tenantId,
        kind,
        context: async (scope) => {
          const current = await this.dialog.current(scope, proof);
          if (current.subjectId !== subjectId || current.scopeRevision !== scopeRevision)
            throw new RichContentScopeConflict();
          return this.owners.access.resolveCurrentContext(scope, { kind, proof });
        },
        authorize: (scope, context, plan) =>
          this.scope.authorize(scope, { ...selection, proof, context, plan, subjectId }),
      },
    };
  }
}
