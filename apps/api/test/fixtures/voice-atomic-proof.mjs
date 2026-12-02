import { StoredPreparedVoiceSource } from '../../dist/modules/media-entrypoints/application/voice-recording-source.js';
import { appendFile } from 'node:fs/promises';
import { MessageAttachmentReferencesFacade } from '../../dist/modules/messaging/index.js';
import { AttachmentsFacade } from '../../dist/modules/media/index.js';
const proofPath = '/workspace/.cache/messagebox-v4/MB4-060/atomic-consumer-r3/binding-proof.jsonl';
export function installVoiceAtomicProof(app, trace) {
  const source = app.get(StoredPreparedVoiceSource);
  for (const method of ['read', 'bind']) {
    const original = source[method].bind(source);
    source[method] = async (...args) => {
      const started = performance.now();
      try {
        const result = await original(...args);
        await appendFile(
          proofPath,
          JSON.stringify({
            event: method,
            operationId: args[0].operationId,
            durationMs: performance.now() - started,
            status: 'returned',
            ...(method === 'bind' ? { receipt: result } : {}),
          }) + '\n',
        );
        return result;
      } catch (error) {
        await appendFile(
          proofPath,
          JSON.stringify({
            event: method,
            operationId: args[0].operationId,
            durationMs: performance.now() - started,
            status: 'threw',
            errorClass: error?.constructor?.name,
            code: error?.code,
          }) + '\n',
        );
        throw error;
      }
    };
  }
  const references = app.get(MessageAttachmentReferencesFacade);
  const media = app.get(AttachmentsFacade);
  const record = references.record.bind(references);
  const associate = media.associate.bind(media);
  const captured = new WeakMap();
  references.record = async (scope, input) => {
    const result = await record(scope, input);
    const facts = trace.facts(scope);
    captured.set(scope, {
      messageId: result.messageId,
      descriptorId: result.attachmentIds[0],
      pid: facts.pid,
    });
    await appendFile(
      proofPath,
      JSON.stringify({
        event: 'descriptor',
        pid: facts.pid,
        operationId: scope.operationId,
        requestId: facts.requestId,
        messageId: result.messageId,
        descriptorIds: result.attachmentIds,
        locks: scope.locks,
      }) + '\n',
    );
    return result;
  };
  media.associate = async (scope, owner, input) => {
    const facts = trace.facts(scope),
      recorded = captured.get(scope);
    if (
      !recorded ||
      recorded.pid !== facts.pid ||
      recorded.messageId !== input.messageId ||
      recorded.descriptorId !== input.attachmentId
    )
      throw new Error(
        'Owning descriptor and upload association did not share exact scope/connection',
      );
    // The original method includes the independently controlled after-association fault.
    const result = await associate(scope, owner, input);
    await appendFile(
      proofPath,
      JSON.stringify({
        event: 'association',
        pid: facts.pid,
        operationId: scope.operationId,
        requestId: facts.requestId,
        uploadId: input.id,
        descriptorId: input.attachmentId,
        messageId: input.messageId,
        associationKey: input.key,
        tenantId: owner.tenantId,
        actorId: owner.uploaderId,
        sha256: result.sha256,
      }) + '\n',
    );
    return result;
  };
}
