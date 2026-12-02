import {
  ProviderOperationCapabilitiesFacade,
  type ProviderOperationCapabilities,
} from '#modules/connections';
import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  OutgoingPayloadParticipant,
  type OutgoingPayloadContext,
  type OutgoingPayloadLimits,
  type OutgoingAttachmentAuthority,
  type AuthorizedOutgoingAttachment,
  type OutgoingAttachmentBinding,
} from '#modules/messaging';
import { DocumentPayloadSource } from './document-payload-source.js';
import { VoiceRecordingPayload } from './voice-recording-payload.js';
import { StoredPreparedVoiceSource } from './voice-recording-source.js';

/** Capability facts require a separately admitted current provider observation. */
export abstract class DocumentPayloadLimits {
  abstract current(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<OutgoingPayloadLimits>;
}
@Injectable()
export class ObservedDocumentPayloadLimits extends DocumentPayloadLimits {
  private readonly consumed = new WeakMap<
    object,
    Readonly<{ scope: TransactionScope; facts: ProviderOperationCapabilities }>
  >();
  constructor(private readonly capabilities: ProviderOperationCapabilitiesFacade) {
    super();
  }
  async current(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<OutgoingPayloadLimits> {
    const operation = authority?.operationObservation;
    if (!operation) return { kind: 'unknown' };
    let record = this.consumed.get(operation.observation);
    if (!record) {
      const facts = await this.capabilities.consume(
        scope,
        operation.authorization,
        operation.observation,
      );
      record = { scope, facts };
      this.consumed.set(operation.observation, record);
    } else {
      await this.capabilities.revalidate(scope, operation.authorization, record.facts);
    }
    if (record.scope !== scope || !documentRouteMatches(record.facts, context))
      return { kind: 'unknown' };
    return documentLimits(record.facts);
  }
}
@Injectable()
export class DocumentPayload extends OutgoingPayloadParticipant {
  constructor(
    private readonly source: DocumentPayloadSource,
    private readonly capabilities: DocumentPayloadLimits,
  ) {
    super();
  }
  limits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<OutgoingPayloadLimits> {
    return this.capabilities.current(scope, context, authority);
  }
  attachment(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<AuthorizedOutgoingAttachment> {
    return this.source.read(scope, context, id, authority);
  }
  override bindAttachment(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    return this.source.bind(scope, authority, item);
  }
}
/** The040 registry deliberately admits one fixed participant. Route by owning upload kind. */
@Injectable()
export class UploadedPayload extends OutgoingPayloadParticipant {
  private readonly voice: VoiceRecordingPayload;
  constructor(
    private readonly documents: DocumentPayload,
    private readonly source: DocumentPayloadSource,
    voice: StoredPreparedVoiceSource,
  ) {
    super();
    this.voice = new VoiceRecordingPayload(voice);
  }
  async limits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<OutgoingPayloadLimits> {
    const voice = await this.voice.limits(scope, context);
    const document = await this.documents.limits(scope, context, authority);
    if (document.kind !== 'known')
      return voice.kind === 'known' ? { ...voice, documents: false } : voice;
    return {
      kind: 'known',
      textCharacters:
        voice.kind === 'known'
          ? Math.min(voice.textCharacters, document.textCharacters)
          : document.textCharacters,
      documentBytes: document.documentBytes,
      documents: document.documents,
      voice: voice.kind === 'known' && voice.voice,
    };
  }
  async attachment(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<AuthorizedOutgoingAttachment> {
    return (await this.source.kind(scope, context, id, authority)) === 'document'
      ? this.documents.attachment(scope, context, id, authority)
      : this.voice.attachment(scope, context, id, authority);
  }
  override bindAttachment(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    return item.kind === 'document'
      ? this.documents.bindAttachment(scope, authority, item)
      : this.voice.bindAttachment(scope, authority, item);
  }
}

function documentRouteMatches(
  facts: ProviderOperationCapabilities,
  context: OutgoingPayloadContext,
): boolean {
  const route = facts.route;
  return (
    route.tenantId === context.tenantId &&
    route.actorId === context.actorId &&
    route.subjectId === context.subjectId &&
    route.conversationId === context.conversationId &&
    route.accountId === context.accountId &&
    route.provider === context.provider &&
    route.dialogGeneration === context.dialogGeneration &&
    route.accountGeneration === context.accountGeneration &&
    route.operation === 'message.document'
  );
}
function documentLimits(facts: ProviderOperationCapabilities): OutgoingPayloadLimits {
  if (facts.availability !== 'observed' || facts.fact.support === null) return { kind: 'unknown' };
  if (!facts.fact.support) return { kind: 'unsupported' };
  const limit = facts.byteLimit;
  if (!advertisedDocumentLimit(limit)) return { kind: 'unknown' };
  return {
    kind: 'known',
    textCharacters: facts.maxTextCharacters ?? 65536,
    documents: true,
    voice: false,
    documentBytes: limit.bytes ?? 0,
  };
}
function advertisedDocumentLimit(limit: ProviderOperationCapabilities['byteLimit']): boolean {
  return (
    limit.operation === 'message.document' &&
    limit.provenance === 'advertised' &&
    limit.source === 'max_document_bytes' &&
    limit.bytes !== null &&
    Number.isSafeInteger(limit.bytes) &&
    limit.bytes > 0
  );
}
