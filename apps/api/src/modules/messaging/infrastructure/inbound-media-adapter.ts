import { currentInboundTarget } from './inbound-identity.js';
import type { NativeInboundEnvelope } from '#modules/connections';
import { Injectable } from '@nestjs/common';
import { AttachmentAvailabilityFacade, HistoryAttachmentsFacade } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  AcceptedInboundEvent,
  InboundMediaBinding,
} from '../application/inbound-ingest.repository.js';
import { MessageAttachmentReferencesFacade } from '../application/message-attachment-references.facade.js';
import { InboundIdentityConflictError, compareInboundTime } from '../domain/inbound-ingest.js';
import { InboundTargets } from './inbound-target-adapter.js';
@Injectable()
export class InboundMedia {
  constructor(
    private readonly messages: InboundTargets,
    private readonly references: MessageAttachmentReferencesFacade,
    private readonly availability: AttachmentAvailabilityFacade,
    private readonly descriptors: HistoryAttachmentsFacade,
  ) {}
  async produce(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
    check: () => Promise<void>,
  ): Promise<readonly InboundMediaBinding[]> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const m = input.envelope.payload;
    if (
      compareInboundTime(m.occurred_at, input.origin.effectiveCutoff) < 0 ||
      input.target.accountId !== input.origin.accountId ||
      scope.tenantId !== input.origin.tenantId
    )
      throw new InboundIdentityConflictError();
    await this.messages.current(scope, input.target);
    await check();
    if (m.documents.length === 0) return [];
    const recorded = await this.references.record(scope, {
      subjectId: input.target.subjectId,
      messageId: input.target.messageId,
      kinds: m.documents.map((d) => d.kind ?? 'document'),
    });
    await check();
    const bindings: InboundMediaBinding[] = [];
    for (const [i, descriptor] of m.documents.entries()) {
      const id = recorded.attachmentIds[i];
      if (!id) throw new InboundIdentityConflictError();
      bindings.push(await this.initialize(scope, input, check, { id, descriptor }));
    }
    return Object.freeze(bindings);
  }
  private async initialize(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
    check: () => Promise<void>,
    item: Readonly<{
      id: string;
      descriptor: Extract<
        import('#modules/connections').NativeInboundEnvelope,
        { kind: 'message' }
      >['payload']['documents'][number];
    }>,
  ): Promise<InboundMediaBinding> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    await this.messages.current(scope, input.target);
    await check();
    const metadata = await this.availability.initialize(scope, {
      target: {
        id: item.id,
        subjectId: input.target.subjectId,
        messageId: input.target.messageId,
        generation: input.target.generation,
      },
      provenance: {
        generation: input.target.generation,
        sourceAt: input.envelope.payload.occurred_at,
        cutoffAt: input.origin.effectiveCutoff,
        protected: false,
        viewOnce: false,
        control: false,
        tombstone: false,
      },
      unsupported: item.descriptor.state === 'unsupported',
    });
    await check();
    return {
      mediaId: item.descriptor.media_id,
      attachmentId: item.id,
      durableJobId: metadata.jobId,
      kind: item.descriptor.kind ?? 'document',
      target: input.target,
      origin: input.origin,
    };
  }
  async recordFailures(
    scope: TransactionScope,
    input: Readonly<{
      event: Extract<NativeInboundEnvelope, { kind: 'message' }>;
      bindings: readonly InboundMediaBinding[];
      targets: readonly import('../application/inbound-ingest.repository.js').InboundTarget[];
    }>,
    check: () => Promise<void>,
  ): Promise<void> {
    for (const [index, part] of input.event.payload.documents.entries()) {
      if (part.state !== 'failed') continue;
      const binding = input.bindings[index];
      if (binding?.mediaId !== part.media_id) throw new InboundIdentityConflictError();
      const target = {
        ...currentInboundTarget(input.targets, binding.target),
        id: binding.attachmentId,
      };
      const current = await this.availability.describe(scope, target);
      if (current.jobId !== binding.durableJobId) throw new InboundIdentityConflictError();
      if (current.state === 'pending') {
        await this.availability.fail(scope, {
          target,
          jobId: current.jobId,
          retryAt: part.retry_at ?? null,
        });
      }
      await check();
    }
  }
  async adopt(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
    check: () => Promise<void>,
  ): Promise<readonly InboundMediaBinding[]> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const row = await this.messages.current(scope, input.target);
    await check();
    const docs = input.envelope.payload.documents;
    if (docs.length === 0) return [];
    if (row.attachmentIds.length === 0) return this.produce(scope, input, check);
    const id = row.attachmentIds[0],
      doc = docs[0];
    if (row.attachmentIds.length !== 1 || docs.length !== 1 || !id || !doc)
      throw new InboundIdentityConflictError();
    return [await this.adoptOne(scope, input, check, { id, doc })];
  }
  private async adoptOne(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
    check: () => Promise<void>,
    item: Readonly<{
      id: string;
      doc: Extract<
        import('#modules/connections').NativeInboundEnvelope,
        { kind: 'message' }
      >['payload']['documents'][number];
    }>,
  ): Promise<InboundMediaBinding> {
    const t = input.target;
    const [facts] = await this.descriptors.read(scope, [
      {
        message: {
          tenantId: scope.tenantId,
          subjectId: t.subjectId,
          messageId: t.messageId,
          conversationId: t.conversationId,
          accountId: t.accountId,
          dialogGeneration: t.generation,
        },
        attachmentIds: [item.id],
      },
    ]);
    await check();
    const descriptor = facts?.attachments[0];
    if (descriptor?.id !== item.id || descriptor.kind !== (item.doc.kind ?? 'document'))
      throw new InboundIdentityConflictError();
    const metadata = await this.availability.describe(scope, {
      id: item.id,
      subjectId: t.subjectId,
      messageId: t.messageId,
      generation: t.generation,
    });
    await check();
    this.requireCurrentProvenance(metadata.provenance, input);
    return {
      mediaId: item.doc.media_id,
      attachmentId: item.id,
      durableJobId: metadata.jobId,
      kind: descriptor.kind,
      target: t,
      origin: input.origin,
    };
  }
  private requireCurrentProvenance(
    p: Awaited<ReturnType<AttachmentAvailabilityFacade['describe']>>['provenance'],
    input: AcceptedInboundEvent,
  ): void {
    if (
      p.protected ||
      p.viewOnce ||
      p.control ||
      p.tombstone ||
      compareInboundTime(p.sourceAt, input.origin.effectiveCutoff) < 0
    )
      throw new InboundIdentityConflictError();
  }
  async verify(
    scope: TransactionScope,
    bindings: readonly InboundMediaBinding[],
    check: () => Promise<void>,
    currentTargets: readonly import('../application/inbound-ingest.repository.js').InboundTarget[],
  ): Promise<void> {
    for (const b of bindings) {
      const target = currentInboundTarget(currentTargets, b.target);
      const row = await this.messages.current(scope, target);
      await check();
      if (!row.attachmentIds.includes(b.attachmentId)) throw new InboundIdentityConflictError();
      const m = await this.availability.describe(scope, {
        id: b.attachmentId,
        subjectId: target.subjectId,
        messageId: target.messageId,
        generation: target.generation,
      });
      await check();
      if (
        m.provenance.protected ||
        m.provenance.viewOnce ||
        m.provenance.control ||
        m.provenance.tombstone ||
        m.jobId !== b.durableJobId ||
        m.provenance.generation !== target.generation ||
        compareInboundTime(m.provenance.sourceAt, b.origin.effectiveCutoff) < 0
      )
        throw new InboundIdentityConflictError();
    }
  }
}
