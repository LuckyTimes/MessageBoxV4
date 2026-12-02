import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  OutgoingPayloadParticipant,
  type OutgoingPayloadContext,
  type OutgoingPayloadLimits,
  type AuthorizedOutgoingAttachment,
  type OutgoingAttachmentAuthority,
  type OutgoingAttachmentBinding,
} from '#modules/messaging';
import { VoiceRecordingError, assertVoiceBytes } from '#modules/media';

export interface PreparedVoiceFacts extends OutgoingPayloadContext {
  readonly attachmentId: string;
  readonly durationSeconds: number;
  readonly bytes: number;
  readonly cancelled: boolean;
  readonly sha256?: string;
  readonly binding?: OutgoingAttachmentBinding;
}
/** Only an owning, tenant-scoped, same-transaction source may implement this port.
 * Returning browser metadata, a process-local cache, or an output-file guess is forbidden.
 * No source implementation or production provider binding is claimed by this stage. */
export abstract class PreparedVoiceSource {
  abstract limits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
  ): Promise<OutgoingPayloadLimits>;
  abstract read(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<PreparedVoiceFacts>;
  bind(
    _scope: TransactionScope,
    _authority: OutgoingAttachmentAuthority,
    _item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    return Promise.reject(new VoiceRecordingError('unavailable'));
  }
}
/** Consumes the PUBLIC 040 participant. 040 repeats this under its own send fences;
 * preparation does not call it and cannot enqueue a message. */
export class VoiceRecordingPayload extends OutgoingPayloadParticipant {
  constructor(private readonly source: PreparedVoiceSource) {
    super();
  }
  limits(scope: TransactionScope, context: OutgoingPayloadContext): Promise<OutgoingPayloadLimits> {
    return this.source.limits(scope, context);
  }
  async attachment(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<AuthorizedOutgoingAttachment> {
    const item = await this.source.read(scope, context, id, authority);
    if (item.cancelled) throw new VoiceRecordingError('cancelled');
    if (item.attachmentId !== id || !sameVoiceContext(item, context))
      throw new VoiceRecordingError('unavailable');
    assertVoiceBytes(item.bytes, context.provider);
    if (
      !Number.isFinite(item.durationSeconds) ||
      item.durationSeconds <= 0 ||
      item.durationSeconds > 600
    )
      throw new VoiceRecordingError('invalid');
    return Object.freeze({
      ...context,
      attachmentId: id,
      kind: 'voice',
      bytes: item.bytes,
      durationSeconds: item.durationSeconds,
      ...(item.sha256 ? { sha256: item.sha256 } : {}),
      ...(item.binding ? { binding: item.binding } : {}),
    });
  }
  override bindAttachment(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    return this.source.bind(scope, authority, item);
  }
}
function sameVoiceContext(
  actual: OutgoingPayloadContext,
  expected: OutgoingPayloadContext,
): boolean {
  return (
    actual.tenantId === expected.tenantId &&
    actual.actorId === expected.actorId &&
    actual.subjectId === expected.subjectId &&
    actual.accountId === expected.accountId &&
    actual.conversationId === expected.conversationId &&
    actual.dialogGeneration === expected.dialogGeneration &&
    actual.accountGeneration === expected.accountGeneration &&
    actual.provider === expected.provider
  );
}
