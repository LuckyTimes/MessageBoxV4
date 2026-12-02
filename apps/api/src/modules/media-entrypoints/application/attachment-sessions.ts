import { randomUUID } from 'node:crypto';
import { MessageAttachmentReferencesFacade } from '#modules/messaging';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { AttachmentStorageProducer } from './attachment-storage-producer.js';
import { attachmentOwner } from './attachment-planning.js';
import { Injectable } from '@nestjs/common';
import {
  AttachmentUnavailableError,
  AttachmentsFacade,
  type UploadContent,
  type UploadMetadata,
} from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AttachmentAuthority,
  type AttachmentCommand,
  type AttachmentAuthorization,
} from './attachment-authority.js';
import { AttachmentAssociations } from './attachment-associations.js';
import type { UploadAttachmentInput, AssociateAttachmentInput } from './attachments.use-case.js';

export interface IntegratedAttachmentContext {
  readonly context: object;
  readonly integrationProof: unknown;
}
@Injectable()
export class AttachmentOperation {
  constructor(
    private readonly authority: AttachmentAuthority,
    private readonly storage: AttachmentStorageProducer,
    private readonly media: AttachmentsFacade,
    private readonly messages: MessageAttachmentReferencesFacade,
  ) {}
  async discover(
    scope: TransactionScope,
    proof: unknown,
    command: AttachmentCommand,
  ): Promise<readonly string[]> {
    const authorization = await this.authority.authorize(scope, proof, {
      ...command,
      messageId: null,
    });
    return (await this.authority.revalidate(scope, authorization)).permission.resource
      .conversationAccountIds;
  }
  async prepare(
    scope: TransactionScope,
    proof: unknown,
    input: UploadAttachmentInput,
  ): Promise<UploadMetadata> {
    const authorization = await this.authority.authorize(scope, proof, input.command);
    return this.prepareAuthorized(scope, authorization, input);
  }
  async prepareAuthorized(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
    input: UploadAttachmentInput,
  ): Promise<UploadMetadata> {
    const current = await this.authority.revalidate(scope, authorization);
    const id = randomUUID();
    const storageKey = await this.storage.resolve(scope, authorization, id);
    const result = await this.media.prepare(scope, {
      owner: attachmentOwner(current),
      id,
      key: input.key,
      content: input.content,
      storageKey,
    });
    await this.authority.revalidate(scope, authorization);
    return result;
  }
  async finalize(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: AttachmentCommand;
      id: string;
    }>,
  ): Promise<UploadMetadata> {
    const authorization = await this.authority.authorize(scope, proof, input.command);
    return this.finalizeAuthorized(scope, authorization, input.id);
  }
  async finalizeAuthorized(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
    id: string,
  ): Promise<UploadMetadata> {
    const current = await this.authority.revalidate(scope, authorization);
    const owner = attachmentOwner(current);
    const row = await this.media.find(scope, owner, id);
    if (row.storageKey !== (await this.storage.resolve(scope, authorization, row.id)))
      throw new DatabaseUnavailableError();
    const result = await this.media.finalize(scope, owner, row.id);
    await this.authority.revalidate(scope, authorization);
    return result;
  }
  async cleanupAuthorized(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
    input: Readonly<{ id: string; remove: boolean }>,
  ): Promise<void> {
    const owner = attachmentOwner(await this.authority.revalidate(scope, authorization));
    if (input.remove) await this.media.cleanup(scope, owner, input.id);
    else await this.media.fail(scope, owner, input.id);
    await this.authority.revalidate(scope, authorization);
  }
  async cleanup(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ command: AttachmentCommand; id: string; remove: boolean }>,
  ): Promise<void> {
    const authorization = await this.authority.authorize(scope, proof, input.command);
    await this.cleanupAuthorized(scope, authorization, input);
  }
  write(row: UploadMetadata, content: UploadContent): Promise<void> {
    return this.media.write(row, content);
  }
  async associate(
    scope: TransactionScope,
    proof: unknown,
    input: AssociateAttachmentInput,
  ): Promise<UploadMetadata> {
    const authorization = await this.authority.authorize(scope, proof, input.command);
    return this.associateAuthorized(scope, authorization, input);
  }
  async associateAuthorized(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
    input: AssociateAttachmentInput,
  ): Promise<UploadMetadata> {
    const checked = await this.authority.revalidate(scope, authorization);
    const message = checked.reference.message;
    if (!message) throw new DatabaseUnavailableError();
    const owner = attachmentOwner(checked);
    const row = await this.media.find(scope, owner, input.uploadId);
    if (row.state !== 'uploaded') throw new AttachmentUnavailableError();
    let attachmentId = row.attachmentId;
    if (row.messageId === null) {
      const recorded = await this.messages.record(scope, {
        subjectId: input.command.subjectId,
        messageId: message.messageId,
        kinds: [row.kind],
      });
      attachmentId = recorded.attachmentIds[0] ?? null;
    }
    if (!attachmentId) throw new DatabaseUnavailableError();
    const result = await this.media.associate(scope, owner, {
      id: row.id,
      key: input.key,
      messageId: message.messageId,
      attachmentId,
    });
    await this.authority.revalidate(scope, authorization);
    return result;
  }
}
/** Existing integration entrypoints supply fresh same-scope identity and scope proofs.
 * File I/O separates prepare and finalize; closed proofs cannot authorize completion. */
@Injectable()
export class AttachmentSessions {
  constructor(
    private readonly authority: AttachmentAuthority,
    private readonly associations: AttachmentAssociations,
    private readonly operation: AttachmentOperation,
  ) {}
  async discoverInScope(
    scope: TransactionScope,
    context: object,
    command: AttachmentCommand,
  ): Promise<readonly string[]> {
    const authorization = await this.authority.authorizeContext(scope, context, {
      ...command,
      messageId: null,
    });
    const checked = await this.authority.revalidate(scope, authorization);
    return checked.permission.resource.conversationAccountIds;
  }
  async prepareWriteInScope(
    scope: TransactionScope,
    principal: IntegratedAttachmentContext,
    input: UploadAttachmentInput,
  ): Promise<Readonly<{ id: string; write: () => Promise<void> }>> {
    const row = await this.prepareInScope(scope, principal, input);
    return Object.freeze({ id: row.id, write: () => this.operation.write(row, input.content) });
  }
  async cleanupInScope(
    scope: TransactionScope,
    principal: IntegratedAttachmentContext,
    input: Readonly<{ command: AttachmentCommand; id: string; remove: boolean }>,
  ): Promise<void> {
    const checked = await this.authorize(scope, principal, input.command);
    await this.operation.cleanupAuthorized(scope, checked.authorization, input);
    await this.associations.revalidate(scope, checked.permission);
  }
  async prepareInScope(
    scope: TransactionScope,
    principal: IntegratedAttachmentContext,
    input: UploadAttachmentInput,
  ): Promise<UploadMetadata> {
    const checked = await this.authorize(scope, principal, input.command);
    const result = await this.operation.prepareAuthorized(scope, checked.authorization, input);
    await this.associations.revalidate(scope, checked.permission);
    return result;
  }
  async finalizeInScope(
    scope: TransactionScope,
    principal: IntegratedAttachmentContext,
    input: Readonly<{ command: AttachmentCommand; id: string }>,
  ): Promise<UploadMetadata> {
    const checked = await this.authorize(scope, principal, input.command);
    const result = await this.operation.finalizeAuthorized(scope, checked.authorization, input.id);
    await this.associations.revalidate(scope, checked.permission);
    return result;
  }
  async associateInScope(
    scope: TransactionScope,
    principal: IntegratedAttachmentContext,
    input: AssociateAttachmentInput,
  ): Promise<UploadMetadata> {
    const checked = await this.authorize(scope, principal, input.command);
    const result = await this.operation.associateAuthorized(scope, checked.authorization, input);
    await this.associations.revalidate(scope, checked.permission);
    return result;
  }
  private async authorize(
    scope: TransactionScope,
    principal: IntegratedAttachmentContext,
    command: AttachmentCommand,
  ) {
    const authorization = await this.authority.authorizeContext(scope, principal.context, command);
    const permission = await this.associations.authorize(
      scope,
      authorization,
      principal.integrationProof,
    );
    return { authorization, permission };
  }
}
