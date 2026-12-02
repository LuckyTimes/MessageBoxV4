import {
  OutgoingOperationCapabilities,
  type OutgoingOperationObservation,
} from './outgoing-operation-capabilities.js';
import { Injectable } from '@nestjs/common';
import { requireObservedVoiceBytes, type ObservedVoiceLimits } from './outgoing-command-policy.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';
import {
  requireOutgoingPayload,
  captureOutgoingCommand,
  type OutgoingCommand,
} from '../domain/outgoing-command.js';

import {
  attachmentFingerprint,
  validateAttachment,
  UnsupportedOutgoingPayloadError,
  requireAttachmentBinding,
  type OutgoingAttachmentAuthority,
  type OutgoingAttachmentBinding,
} from './outgoing-attachment-binding.js';

export { UnsupportedOutgoingPayloadError } from './outgoing-attachment-binding.js';

export interface OutgoingPayloadContext {
  readonly tenantId: string;
  readonly actorId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly dialogGeneration: number;
  readonly accountGeneration: number;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
}
export type OutgoingPayloadLimits =
  | Readonly<{ kind: 'unknown' }>
  | Readonly<{ kind: 'unsupported' }>
  | Readonly<{
      kind: 'known';
      textCharacters: number;
      documents: boolean;
      voice: boolean;
      documentBytes?: number;
    }>;
export interface AuthorizedOutgoingAttachment extends OutgoingPayloadContext {
  readonly attachmentId: string;
  /** Legacy metadata-only adapters compile but are rejected for attachment sends. */
  readonly sha256?: string;
  readonly binding?: OutgoingAttachmentBinding;
  readonly kind: 'document' | 'voice';
  readonly bytes: number;
  readonly durationSeconds: number | null;
}
/** Server-owned same-scope participants; neither browser facts nor attachment read grants qualify. */
export abstract class OutgoingPayloadParticipant {
  abstract limits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<OutgoingPayloadLimits>;
  abstract attachment(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    attachmentId: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<AuthorizedOutgoingAttachment>;
  /** DB-local only: associate after owning message exists. No network/provider/file deletion. */
  bindAttachment(
    _scope: TransactionScope,
    _authority: OutgoingAttachmentAuthority,
    _attachment: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    return Promise.reject(new DatabaseUnavailableError());
  }
}
export abstract class OutgoingPayloadRegistration {
  abstract register(participant: OutgoingPayloadParticipant): void;
}
interface PayloadReceipt {
  readonly scope: TransactionScope;
  readonly context: OutgoingPayloadContext;
  readonly command: OutgoingCommand;
  readonly fingerprint: string;
  readonly authority: OutgoingAttachmentAuthority | undefined;
  readonly attachments: readonly AuthorizedOutgoingAttachment[];
}
@Injectable()
export class OutgoingCommandPayload {
  private readonly receipts = new WeakMap<object, PayloadReceipt>();
  constructor(
    private readonly participant: OutgoingPayloadParticipant,
    private readonly runner: TransactionRunner,
    private readonly capabilities: OutgoingOperationCapabilities,
  ) {}
  async prepare(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    command: OutgoingCommand,
    trusted?: Readonly<{
      proof: unknown;
      messageId: string | null;
      credentialBindingHash?: string | null;
      operationObservation?: OutgoingOperationObservation;
    }>,
  ): Promise<object> {
    const captured = Object.freeze({ ...context });
    const capturedCommand = captureOutgoingCommand(command);
    const authority = trusted
      ? Object.freeze({
          ...trusted,
          credentialBindingHash: trusted.credentialBindingHash ?? null,
          command: capturedCommand,
        })
      : undefined;
    const { fingerprint, attachments } = await this.checked(
      scope,
      captured,
      capturedCommand,
      authority,
    );
    const token = Object.freeze({});
    this.receipts.set(token, {
      scope,
      context: captured,
      command: capturedCommand,
      fingerprint,
      authority,
      attachments,
    });
    return token;
  }
  async revalidate(scope: TransactionScope, token: object): Promise<void> {
    const receipt = this.receipts.get(token);
    if (receipt?.scope !== scope) throw new DatabaseUnavailableError();
    const current = await this.checked(scope, receipt.context, receipt.command, receipt.authority);
    if (current.fingerprint !== receipt.fingerprint) throw new DatabaseUnavailableError();
  }
  async bind(
    scope: TransactionScope,
    token: object,
    messageId: string,
  ): Promise<readonly string[]> {
    const receipt = this.receipts.get(token);
    if (receipt?.scope !== scope) throw new DatabaseUnavailableError();
    if (receipt.attachments.length === 0) return [];
    if (receipt.authority?.messageId !== null) throw new DatabaseUnavailableError();
    const authority = Object.freeze({ ...receipt.authority, messageId });
    const ids: string[] = [];
    for (const item of receipt.attachments) {
      this.assertScope(scope, receipt.context);
      const binding = await this.participant.bindAttachment(scope, authority, item);
      this.assertScope(scope, receipt.context);
      requireAttachmentBinding(item, binding, messageId);
      ids.push(binding.messageAttachmentId);
    }
    await this.revalidateBinding(scope, receipt, authority, ids);
    return Object.freeze(ids);
  }
  private async revalidateBinding(
    scope: TransactionScope,
    receipt: PayloadReceipt,
    authority: OutgoingAttachmentAuthority,
    ids: readonly string[],
  ): Promise<void> {
    if (authority.operationObservation && receipt.attachments[0]?.kind === 'document') {
      // The document participant verifies its persisted descriptor during binding.
      // Revalidate the consumed route and limits before returning that binding.
      const limits = await this.withCheckedScope(scope, receipt.context, () =>
        this.participant.limits(scope, receipt.context, authority),
      );
      if (payloadFingerprint(limits, receipt.attachments) !== receipt.fingerprint)
        throw new DatabaseUnavailableError();
      return;
    }
    const current = await this.checked(scope, receipt.context, receipt.command, authority);
    if (
      current.fingerprint !== receipt.fingerprint ||
      JSON.stringify(current.attachments.map((item) => item.binding?.messageAttachmentId)) !==
        JSON.stringify(ids)
    )
      throw new DatabaseUnavailableError();
  }
  bindings(scope: TransactionScope, token: object): readonly string[] {
    const receipt = this.receipts.get(token);
    if (receipt?.scope !== scope) throw new DatabaseUnavailableError();
    this.assertScope(scope, receipt.context);
    return receipt.attachments.map((item) => {
      if (!item.binding) throw new DatabaseUnavailableError();
      return item.binding.messageAttachmentId;
    });
  }
  private async checked(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    command: OutgoingCommand,
    authority: OutgoingAttachmentAuthority | undefined,
  ) {
    return this.withCheckedScope(scope, context, () =>
      this.check(scope, context, command, authority),
    );
  }
  private async withCheckedScope<T>(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    check: () => Promise<T>,
  ): Promise<T> {
    try {
      this.assertScope(scope, context);
      const result = await check();
      this.assertScope(scope, context);
      return result;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private assertScope(scope: TransactionScope, context: OutgoingPayloadContext): void {
    const tenantId = context.tenantId;
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: context.accountId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: context.subjectId,
      mode: 'exclusive',
    });
    if (binding.tenantId !== tenantId || binding.actorId !== context.actorId)
      throw new DatabaseUnavailableError();
  }
  private assertCommand(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    command: OutgoingCommand,
  ): void {
    if (
      scope.tenantId !== context.tenantId ||
      command.subjectId !== context.subjectId ||
      command.accountId !== context.accountId ||
      command.conversationId !== context.conversationId ||
      command.dialogGeneration !== context.dialogGeneration
    )
      throw new DatabaseUnavailableError();
  }
  private async check(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    command: OutgoingCommand,
    authority: OutgoingAttachmentAuthority | undefined,
  ) {
    this.assertCommand(scope, context, command);
    const limits = await this.limits(scope, context, authority);
    if (limits.kind === 'unsupported') throw new UnsupportedOutgoingPayloadError();
    const maximum = limits.kind === 'known' ? limits.textCharacters : 65536;
    if (!Number.isSafeInteger(maximum) || maximum < 0) throw new DatabaseUnavailableError();
    requireOutgoingPayload(command, maximum);
    const items: AuthorizedOutgoingAttachment[] = [];
    for (const id of command.attachmentIds) {
      if (!authority) throw new DatabaseUnavailableError();
      const item = Object.freeze({
        ...(await this.participant.attachment(scope, context, id, authority)),
      });
      validateAttachment(item, context, id, limits);
      requireObservedVoiceBytes(item.bytes, limits);
      attachmentFingerprint(item);
      if (authority.messageId !== null)
        requireAttachmentBinding(item, item.binding, authority.messageId);
      else if (item.binding !== undefined) throw new DatabaseUnavailableError();
      items.push(item);
    }
    return {
      fingerprint: payloadFingerprint(limits, items),
      attachments: items,
    };
  }
  private limits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority: OutgoingAttachmentAuthority | undefined,
  ): Promise<OutgoingPayloadLimits | ObservedVoiceLimits> {
    const operation = authority?.operationObservation;
    return operation?.operation === 'message.voice'
      ? this.capabilities.voiceLimits(scope, context, operation)
      : this.participant.limits(scope, context, authority);
  }
}

function payloadFingerprint(
  limits: OutgoingPayloadLimits,
  attachments: readonly AuthorizedOutgoingAttachment[],
): string {
  return JSON.stringify([limits, attachments.map(attachmentFingerprint)]);
}
