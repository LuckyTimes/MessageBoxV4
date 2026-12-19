import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  IntegrationScopeRegistration,
  IntegrationScopeFacade,
  type IntegrationAssociationProducer,
  type IntegrationAssociationIssuer,
  type IntegrationAssociationState,
  type CheckedIntegrationScope,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { AttachmentAuthority, type AttachmentAuthorization } from './attachment-authority.js';

@Injectable()
export class AttachmentAssociations implements IntegrationAssociationProducer {
  private issuer: IntegrationAssociationIssuer | undefined;
  private readonly entries = new WeakMap<TransactionScope, Map<string, AttachmentAuthorization>>();
  constructor(
    private readonly authority: AttachmentAuthority,
    registration: IntegrationScopeRegistration,
    private readonly integrations: IntegrationScopeFacade,
  ) {
    registration.registerAssociationProducer(this);
  }
  bindIssuer(issuer: IntegrationAssociationIssuer): void {
    if (this.issuer) throw new DatabaseUnavailableError();
    this.issuer = issuer;
  }
  async authorize(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
    integrationProof: unknown,
  ): Promise<object> {
    if (!this.issuer) throw new DatabaseUnavailableError();
    let entries = this.entries.get(scope);
    if (!entries) {
      entries = new Map();
      this.entries.set(scope, entries);
    }
    const reference = randomUUID();
    entries.set(reference, authorization);
    const state = await this.requireCurrent(scope, reference);
    const associationProof = this.issuer.issue(scope, reference, state);
    const isUpload = authorization.command.messageId === null;
    return this.integrations.authorize(
      scope,
      integrationProof,
      {
        operation: isUpload ? 'media_upload' : 'media_attach',
        method: 'POST',
        pathTemplate: isUpload
          ? '/api/v1/subjects/:subjectId/attachments'
          : '/api/v1/subjects/:subjectId/messages/:messageId/attachments',
        subjectId: state.subjectId,
        messageIds: state.messageIds,
      },
      {
        readPlan: authorization.plan,
        resourcePermission: authorization.permission,
        associationProof,
      },
    );
  }
  revalidate(scope: TransactionScope, permission: object): Promise<CheckedIntegrationScope> {
    return this.integrations.revalidate(scope, permission);
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
  ): Promise<IntegrationAssociationState> {
    const authorization = this.entries.get(scope)?.get(reference);
    if (!authorization) throw new DatabaseUnavailableError();
    const checked = await this.authority.revalidate(scope, authorization);
    const resource = checked.permission.resource;
    const session = resource.activeSession;
    if (!session) throw new DatabaseUnavailableError();
    return Object.freeze({
      operation: authorization.command.messageId === null ? 'media_upload' : 'media_attach',
      tenantId: resource.tenantId,
      actorUserId: checked.permission.actorUserId,
      subjectId: resource.subjectId,
      sessionId: session.id,
      dialogGeneration: resource.dialogGeneration,
      assignmentVersion: resource.assignmentVersion,
      messageIds: checked.reference.message === null ? [] : [checked.reference.message.messageId],
    });
  }
}
