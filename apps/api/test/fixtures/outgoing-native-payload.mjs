import { outgoingPayloadControl } from './outgoing-native-payload-control.mjs';
export { outgoingPayloadControl } from './outgoing-native-payload-control.mjs';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { OutgoingPayloadParticipant } from '../../dist/modules/messaging/index.js';
import { DatabaseUnavailableError } from '../../dist/platform/database/transaction-runner.js';

/** Real public registration and owning reference facade; upload consumption is controlled fixture facts. */
export class OutgoingNativePayload extends OutgoingPayloadParticipant {
  constructor(services) {
    super();
    this.services = services;
    this.emit = () => undefined;
    this.control = null;
    this.calls = 0;
  }
  configure(input) {
    this.control = outgoingPayloadControl.parse(input);
    this.calls = 0;
  }
  async limits(_scope, context) {
    const control = this.control;
    if (!control || control.mode === 'production' || control.subjectId !== context.subjectId)
      return { kind: 'unknown' };
    this.calls++;
    this.emit({ type: 'payload', stage: 'limits', count: this.calls });
    if (control.mode === 'error' || (control.mode === 'final-error' && this.calls > 1))
      throw new DatabaseUnavailableError();
    if (control.mode === 'unknown') return { kind: 'unknown' };
    if (control.mode === 'unsupported') return { kind: 'unsupported' };
    return { kind: 'known', textCharacters: control.maximum, documents: true, voice: true };
  }
  connection(scope, context, messageId) {
    const runner = this.services.runner;
    const binding = runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: context.tenantId,
      resourceId: context.tenantId,
      mode: 'shared',
    });
    runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: context.tenantId,
      resourceId: context.accountId,
      mode: 'shared',
    });
    runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: context.tenantId,
      resourceId: context.subjectId,
      mode: 'exclusive',
    });
    if (messageId)
      runner.assertActive(scope, {
        rank: 40,
        namespace: 'messaging-message',
        tenantId: context.tenantId,
        resourceId: messageId,
        mode: 'exclusive',
      });
    if (binding.actorId !== context.actorId) throw new DatabaseUnavailableError();
    return this.services.database.resolve(scope, binding);
  }
  async current(scope, context, authority) {
    if (!authority?.proof || !Object.isFrozen(authority) || !Object.isFrozen(authority.command))
      throw new DatabaseUnavailableError();
    const principal = await this.services.access.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof: authority.proof,
    });
    const reads = this.services.publics.reads;
    const plan = await reads.create(scope, principal);
    const reference = await this.services.publics.references.load(scope, plan, {
      subjectId: context.subjectId,
      messageId: authority.messageId,
      expectedGeneration: context.dialogGeneration,
    });
    const facts = await this.services.publics.references.revalidate(scope, reference);
    this.connection(scope, context, authority.messageId);
    if (facts.actorUserId !== context.actorId || facts.tenantId !== context.tenantId)
      throw new DatabaseUnavailableError();
    return facts;
  }
  async attachment(scope, context, attachmentId, authority) {
    const control = this.control;
    if (!control || control.mode === 'production' || control.subjectId !== context.subjectId)
      throw new DatabaseUnavailableError();
    this.emit({ type: 'payload', stage: 'attachment', count: this.calls });
    if (control.mode === 'cancelled') throw new DatabaseUnavailableError();
    const facts = await this.current(scope, context, authority);
    const item = {
      ...context,
      attachmentId,
      sha256: control.mode === 'missing-hash' ? undefined : 'a'.repeat(64),
      kind: control.mode === 'voice' ? 'voice' : 'document',
      bytes: control.bytes + (control.mode === 'drift' && this.calls > 1 ? 1 : 0),
      durationSeconds: control.mode === 'voice' ? control.seconds : null,
    };
    if (control.mode === 'mismatch') {
      if (!control.mismatch) throw new Error('Missing controlled mismatch field');
      const value = item[control.mismatch];
      item[control.mismatch] =
        typeof value === 'number' ? value + 1 : '00000000-0000-4000-8000-000000000000';
    }
    if (authority.messageId) {
      const database = this.connection(scope, context, authority.messageId);
      const result = await database.execute(
        sql`SELECT payload FROM fixture_mb4040_atomic.bindings WHERE tenant_id=${context.tenantId} AND attachment_id=${attachmentId}`,
      );
      const binding = result.rows[0]?.payload;
      if (
        !binding ||
        binding.messageId !== authority.messageId ||
        !facts.message?.attachmentIds.includes(binding.messageAttachmentId)
      )
        throw new DatabaseUnavailableError();
      item.binding =
        control.mode === 'replay-stale' ? { ...binding, messageId: attachmentId } : binding;
      if (control.mode === 'bound-drift') item.bytes++;
    }
    return Object.freeze(item);
  }
  async bind(scope, authority, item) {
    const mode = this.control?.mode;
    if (mode === 'bind-missing') return super.bindAttachment(scope, authority, item);
    if (!authority.messageId || !/^[a-f0-9]{64}$/u.test(authority.credentialBindingHash ?? ''))
      throw new DatabaseUnavailableError();
    const facts = await this.current(scope, item, authority);
    this.emit({
      type: 'payload',
      stage: 'binding-required-locks',
      count: scope.locks.filter((lock) => lock.rank === 20 || lock.rank === 40).length,
    });
    if (
      !facts.message ||
      facts.message.attachmentIds.length !== 0 ||
      facts.message.accountId !== item.accountId ||
      facts.message.conversationId !== item.conversationId
    )
      throw new DatabaseUnavailableError();
    const database = this.connection(scope, item, authority.messageId);
    const receipt = {
      ...item,
      messageId: authority.messageId,
      messageAttachmentId: randomUUID(),
      credentialBindingHash: authority.credentialBindingHash,
    };
    if (mode === 'bind-noop') return receipt;
    const recorded = await this.services.publics.messages.record(scope, {
      subjectId: item.subjectId,
      messageId: authority.messageId,
      kinds: [item.kind],
    });
    if (recorded.attachmentIds.length !== 1) throw new DatabaseUnavailableError();
    receipt.messageAttachmentId = recorded.attachmentIds[0];
    await database.execute(
      sql`INSERT INTO fixture_mb4040_atomic.bindings(tenant_id,attachment_id,payload) VALUES(${item.tenantId},${item.attachmentId},${JSON.stringify(receipt)}::jsonb)`,
    );
    this.emit({ type: 'payload', stage: 'bind-existing-message', count: 1 });
    if (mode === 'bind-empty') return undefined;
    if (mode === 'bind-mismatch') {
      const field = this.control.bindingMismatch;
      if (!field) throw new Error('Missing binding mismatch field');
      const value = receipt[field];
      return { ...receipt, [field]: typeof value === 'number' ? value + 1 : 'invalid-binding' };
    }
    if (mode === 'bind-error') throw new DatabaseUnavailableError();
    if (mode === 'bind-drift') return { ...receipt, sha256: 'b'.repeat(64) };
    if (mode === 'bind-foreign') return { ...receipt, actorId: item.attachmentId };
    return receipt;
  }
  bindAttachment(scope, authority, item) {
    return this.bind(scope, authority, item);
  }
  reset() {
    this.control = null;
    this.calls = 0;
  }
  close() {
    this.reset();
  }
}
