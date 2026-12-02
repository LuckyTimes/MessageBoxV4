import { createHash } from 'node:crypto';
import { AttachmentsFacade } from '#modules/media';
import type { NativePreparedAttachment } from '../domain/provider-outbound.js';
import type { ProviderMediaByteLimit } from '../domain/provider-media-limits.js';
import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderPort, type ProviderObservationResult } from '../domain/provider-contract.js';
import type { DispatchReadbackRecord } from '../domain/provider-outbound.js';
import { captureCapabilities } from './provider-capabilities-projection.js';
import {
  CurrentOutboundAccounts,
  OutboundAdmissionError,
  type OutboundAccountCapture,
} from './provider-outbound-accounts.js';

export interface OutboundSupportObservation {
  readonly account: OutboundAccountCapture;
  readonly operation: DispatchReadbackRecord['payload']['operation'];
  readonly chatKind: DispatchReadbackRecord['chatKind'];
}
@Injectable()
export class CurrentOutboundSupport {
  constructor(
    private readonly port: ProviderPort,
    private readonly accounts: CurrentOutboundAccounts,
    private readonly media: AttachmentsFacade,
  ) {}

  async observe(
    account: OutboundAccountCapture,
    record: DispatchReadbackRecord,
    signal: AbortSignal,
  ): Promise<OutboundSupportObservation> {
    const native = account.account.nativeBinding;
    if (!native) throw new OutboundAdmissionError('stale_binding');
    const captured = await captureCapabilities(account.account, this.port, signal);
    const result = captured.result;
    if (result?.status !== 'observed') throw new OutboundAdmissionError('provider_unavailable');
    checkOutboundSupport(record, result);
    return Object.freeze({
      account,
      operation: record.payload.operation,
      chatKind: record.chatKind,
    });
  }

  async prepareAttachment(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
  ): Promise<NativePreparedAttachment | undefined> {
    const payload = record.payload;
    if (payload.operation === 'message.text') return undefined;
    const prepared = await this.media.prepareOutbound(
      scope,
      {
        tenantId: record.tenantId,
        uploaderId: record.actorId,
        subjectId: record.subjectId,
        sessionId: record.responsibilitySessionId,
        assignmentVersion: record.assignmentVersion,
        generation: record.dialogGeneration,
        messageId: record.messageId,
        attachmentIds: [payload.messageAttachmentId],
        accountId: record.accountId,
        conversationId: record.conversationId,
        accountGeneration: record.accountGeneration,
        provider: record.provider,
      },
      payload.messageAttachmentId,
    );
    const content = prepared.content;
    const digest = createHash('sha256').update(content.bytes).digest('hex');
    if (
      prepared.uploadId !== payload.attachmentId ||
      content.sha256 !== payload.sha256 ||
      digest !== payload.sha256 ||
      content.bytes.byteLength !== payload.bytes ||
      content.mime !== payload.mimeType ||
      prepared.durationSeconds !== payload.durationSeconds ||
      'message.' + prepared.kind !== payload.operation
    )
      throw new OutboundAdmissionError('invalid_payload');
    return Object.freeze({
      uploadId: prepared.uploadId,
      attachmentId: prepared.attachmentId,
      filename: content.filename,
      mimeType: content.mime,
      sha256: content.sha256,
      bytes: content.bytes.slice(),
    });
  }

  async finalChecked(
    scope: TransactionScope,
    account: OutboundAccountCapture,
    observation: OutboundSupportObservation,
  ): Promise<void> {
    if (observation.account !== account) throw new OutboundAdmissionError('invalid_attestation');
    await this.accounts.requireSame(scope, account);
  }
}

type Observed = Extract<ProviderObservationResult, { status: 'observed' }>;
function textLimit(record: DispatchReadbackRecord, result: Observed): void {
  const maximum = result.sendLimits?.maxTextCharacters;
  if (maximum === undefined || maximum === null || !Number.isSafeInteger(maximum) || maximum < 0)
    throw new OutboundAdmissionError('capability_unknown');
  if (record.payload.text !== null && Array.from(record.payload.text).length > maximum)
    throw new OutboundAdmissionError('invalid_payload');
}
function byteLimit(limit: ProviderMediaByteLimit | undefined): number {
  const bytes = limit?.bytes;
  if (bytes === undefined || bytes === null || !Number.isSafeInteger(bytes) || bytes <= 0)
    throw new OutboundAdmissionError('capability_unknown');
  if (limit?.provenance === 'unknown' || limit?.source === null)
    throw new OutboundAdmissionError('capability_unknown');
  return bytes;
}
function mediaLimit(record: DispatchReadbackRecord, result: Observed): void {
  if (record.payload.operation === 'message.text') return;
  const matching = result.mediaLimits?.filter(
    (limit) => limit.operation === record.payload.operation,
  );
  const bytes = byteLimit(matching?.length === 1 ? matching[0] : undefined);
  if (
    record.payload.bytes > bytes ||
    !result.sendLimits?.allowedMimeTypes?.includes(record.payload.mimeType)
  )
    throw new OutboundAdmissionError('invalid_payload');
}
export function checkOutboundSupport(
  record: DispatchReadbackRecord,
  result: ProviderObservationResult,
): void {
  if (result.status !== 'observed') throw new OutboundAdmissionError('provider_unavailable');
  const facts = result.facts.filter(
    (fact) =>
      fact.operation === record.payload.operation &&
      fact.direction === 'outgoing' &&
      fact.chatKind === record.chatKind,
  );
  if (facts.length !== 1 || facts[0]?.support !== true)
    throw new OutboundAdmissionError('capability_unknown');
  textLimit(record, result);
  mediaLimit(record, result);
}
