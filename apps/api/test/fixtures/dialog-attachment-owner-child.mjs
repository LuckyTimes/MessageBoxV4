import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { MessageAttachmentReferencesFacade } from '../../dist/modules/messaging/index.js';
import { AttachmentReferenceFacade } from '../../dist/modules/media/index.js';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { DomainError } from '../../dist/shared/domain/domain-error.js';
export const attachmentCommand = z.strictObject({
  type: z.literal('attachment'),
  cookie: z.string(),
  input: z.strictObject({
    subjectId: z.uuid(),
    messageId: z.uuid(),
    kinds: z
      .array(z.enum(['document', 'voice', 'image', 'video', 'audio', 'sticker', 'unsupported']))
      .min(1),
    mode: z
      .enum([
        'record',
        'forged-receipt',
        'wrong-binding',
        'wrong-tenant',
        'reused-receipt',
        'foreign-scope',
        'closed-scope',
        'sql-failure',
        'forbidden-message-write',
        'missing-subject-lock',
        'missing-message-lock',
      ])
      .default('record'),
  }),
});
function locks(binding, input) {
  const result = [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: binding.tenantId,
      resourceId: binding.tenantId,
      mode: 'shared',
    },
  ];
  if (input.mode !== 'missing-subject-lock')
    result.push({
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: binding.tenantId,
      resourceId: input.subjectId,
      mode: 'exclusive',
    });
  if (input.mode !== 'missing-message-lock')
    result.push({
      rank: 40,
      namespace: 'messaging-message',
      tenantId: binding.tenantId,
      resourceId: input.messageId,
      mode: 'exclusive',
    });
  return result;
}
async function inScope(app, command, operation) {
  const proof = await app.get(LocalCookieAuthenticationFacade).verify({ cookie: command.cookie });
  const binding = app.get(LocalAuthenticationFacade).resolve(proof);
  return app.get(TransactionRunner).run(
    {
      admission: proof,
      operationId: randomUUID(),
      locks: locks(binding, command.input),
    },
    operation,
  );
}
class AttachmentHooks {
  constructor(app, mode) {
    this.app = app;
    this.mode = mode;
    this.media = app.get(AttachmentReferenceFacade);
    this.originalStage = this.media.stage;
    this.originalConsume = this.media.consume;
    this.count = 0;
    this.saved = null;
  }
  install() {
    this.media.stage = (scope, input) => this.stage(scope, input);
    this.media.consume = (scope, receipt, message) => this.consume(scope, receipt, message);
  }
  restore() {
    this.media.stage = this.originalStage;
    this.media.consume = this.originalConsume;
  }
  async stage(scope, input) {
    const receipt = await this.originalStage.call(this.media, scope, input);
    this.count += 1;
    this.saved = { scope, receipt, message: Object.freeze({ ...input.message }) };
    if (this.mode === 'foreign-scope' || this.mode === 'closed-scope')
      throw new Error('Expected fixture rollback after actual descriptor stage');
    return this.mode === 'forged-receipt' ? Object.freeze({}) : receipt;
  }
  async consume(scope, receipt, message) {
    const expected =
      this.mode === 'wrong-binding'
        ? { ...message, conversationId: randomUUID() }
        : this.mode === 'wrong-tenant'
          ? { ...message, tenantId: randomUUID() }
          : message;
    const ids = await this.originalConsume.call(this.media, scope, receipt, expected);
    if (this.mode === 'reused-receipt')
      await this.originalConsume.call(this.media, scope, receipt, message);
    if (this.mode === 'sql-failure' || this.mode === 'forbidden-message-write')
      await this.sqlFailure(scope, message);
    return ids;
  }
  async sqlFailure(scope, message) {
    const binding = this.app.get(TransactionRunner).assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const db = this.app.get(DATABASE).resolve(scope, binding);
    if (this.mode === 'forbidden-message-write')
      await db.execute(
        sql`UPDATE messaging.messages SET text='FORBIDDEN_FIXTURE' WHERE tenant_id=${scope.tenantId}::uuid AND id=${message.messageId}::uuid`,
      );
    else await db.execute(sql`SELECT 1/0`);
  }
}
async function invalidScope(app, command, hooks) {
  try {
    await inScope(app, command, (scope) =>
      app.get(MessageAttachmentReferencesFacade).record(scope, command.input),
    );
  } catch (error) {
    if (hooks.saved === null) throw error;
  }
  const saved = hooks.saved;
  if (saved === null) throw new Error('Expected actual staged receipt');
  hooks.restore();
  if (command.input.mode === 'closed-scope')
    return app.get(AttachmentReferenceFacade).consume(saved.scope, saved.receipt, saved.message);
  return inScope(app, command, (scope) =>
    app.get(AttachmentReferenceFacade).consume(scope, saved.receipt, saved.message),
  );
}
// Internal persistence participant proof; this is not an authorized058 upload/send route.
export async function runAttachment(app, command, emit) {
  const hooks = new AttachmentHooks(app, command.input.mode);
  hooks.install();
  try {
    const special = command.input.mode === 'foreign-scope' || command.input.mode === 'closed-scope';
    const result = special
      ? await invalidScope(app, command, hooks)
      : await inScope(app, command, (scope) =>
          app.get(MessageAttachmentReferencesFacade).record(scope, command.input),
        );
    emit({ type: 'attachment', status: 'found', ...result, count: hooks.count });
  } catch (error) {
    emit({
      type: 'attachment',
      status: 'rejected',
      count: hooks.count,
      errorCode: error instanceof DomainError ? error.code : 'DEPENDENCY_UNAVAILABLE',
    });
  } finally {
    hooks.restore();
  }
}
