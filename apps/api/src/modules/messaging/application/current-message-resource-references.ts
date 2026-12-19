import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AccessReadFacade } from '#modules/access';
import { HistoryAccountsFacade } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { LoadedSessionResource } from './dialog-session.repository.js';
import { DialogSessionRepository } from './dialog-session.repository.js';
import { HistoryRepository } from './history-repository.js';
import { HistoryResourceUnavailableError } from './history.js';
import {
  MessageResourceReferencesFacade,
  type MessageResourceTarget,
  type CheckedMessageResourceReference,
  type OwningMessageReference,
} from './message-resource-references.facade.js';

const targetSchema = z.strictObject({
  subjectId: z.uuid().transform((id) => id.toLowerCase()),
  messageId: z
    .uuid()
    .transform((id) => id.toLowerCase())
    .nullable(),
  expectedGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  stickerAttachmentId: z.uuid().optional(),
});
interface ReferenceEntry {
  readonly scope: TransactionScope;
  readonly readPlan: unknown;
  readonly target: MessageResourceTarget;
  readonly version: number;
  readonly assignment: number;
}
function activeIdentity(loaded: LoadedSessionResource) {
  return loaded.active === null
    ? { activeSessionId: null, activeOwnerUserId: null }
    : { activeSessionId: loaded.active.id, activeOwnerUserId: loaded.active.ownerUserId };
}
@Injectable()
export class CurrentMessageResourceReferences extends MessageResourceReferencesFacade {
  private readonly references = new WeakMap<object, ReferenceEntry>();
  constructor(
    private readonly reads: AccessReadFacade,
    private readonly history: HistoryRepository,
    private readonly sessions: DialogSessionRepository,
    private readonly accounts: HistoryAccountsFacade,
  ) {
    super();
  }
  async load(
    scope: TransactionScope,
    readPlan: unknown,
    input: MessageResourceTarget,
  ): Promise<object> {
    const parsed = targetSchema.safeParse(input);
    if (!parsed.success) throw new HistoryResourceUnavailableError();
    const target = Object.freeze(parsed.data);
    const facts = await this.facts(scope, readPlan, target);
    const reference = Object.freeze({});
    this.references.set(reference, {
      scope,
      readPlan,
      target,
      version: facts.subjectVersion,
      assignment: facts.assignmentVersion,
    });
    return reference;
  }
  async revalidate(
    scope: TransactionScope,
    reference: unknown,
  ): Promise<CheckedMessageResourceReference> {
    if (typeof reference !== 'object' || reference === null)
      throw new HistoryResourceUnavailableError();
    const entry = this.references.get(reference);
    if (entry?.scope !== scope) throw new HistoryResourceUnavailableError();
    const facts = await this.facts(scope, entry.readPlan, entry.target);
    if (facts.subjectVersion !== entry.version || facts.assignmentVersion !== entry.assignment)
      throw new HistoryResourceUnavailableError();
    return facts;
  }
  private async facts(
    scope: TransactionScope,
    plan: unknown,
    target: MessageResourceTarget,
  ): Promise<CheckedMessageResourceReference> {
    const current = await this.reads.revalidate(scope, plan);
    const subject = await this.history.subject(scope, plan, target.subjectId);
    if (subject?.isArchived || subject?.dialogGeneration !== target.expectedGeneration)
      throw new HistoryResourceUnavailableError();
    const loaded = await this.sessions.load(scope, target.subjectId);
    if (
      loaded?.subject.version !== subject.subjectVersion ||
      loaded.subject.assignmentVersion !== subject.assignmentVersion ||
      loaded.subject.dialogGeneration !== subject.dialogGeneration
    )
      throw new HistoryResourceUnavailableError();
    const message = await this.message(scope, plan, target, subject.conversationAccountIds);
    await this.reads.revalidate(scope, plan);
    return Object.freeze({
      tenantId: current.tenantId,
      actorUserId: current.actorUserId,
      subjectId: subject.subjectId,
      subjectVersion: subject.subjectVersion,
      assignmentVersion: subject.assignmentVersion,
      dialogGeneration: subject.dialogGeneration,
      ...activeIdentity(loaded),
      sessionResource: loaded.proof,
      message,
    });
  }
  private async message(
    scope: TransactionScope,
    plan: unknown,
    target: MessageResourceTarget,
    accountIds: readonly string[],
  ): Promise<OwningMessageReference | null> {
    if (target.messageId === null) return null;
    const accounts = await this.accounts.read(scope, { accountIds });
    const cutoffs = accounts.map((account) => {
      if (account.effectiveCutoff === null) throw new DatabaseUnavailableError();
      return { accountId: account.accountId, effectiveCutoff: account.effectiveCutoff };
    });
    const message = await this.history.reference(scope, plan, {
      subjectId: target.subjectId,
      messageId: target.messageId,
      accounts: cutoffs,
      ...(target.stickerAttachmentId && {
        sticker: { id: target.stickerAttachmentId, generation: target.expectedGeneration },
      }),
    });
    if (!message) throw new HistoryResourceUnavailableError();
    return message;
  }
}
