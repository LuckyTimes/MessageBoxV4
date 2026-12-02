import { MessageBoxDialogListResponse } from '@app/contracts';
import {
  openUserGroupPolicyFixture,
  type UserGroupPolicyFixture,
  type PolicyScenario,
} from './user-group-policy.js';
import type { AttachmentInput, PolicyEvent } from './user-policy-http-events.js';
import { DialogAttachmentState, type AttachmentMessage } from './dialog-attachment-state.js';
import { attachmentPins, recordAttachmentClosure } from './dialog-attachment-closure.js';
export class DialogListAttachmentFixture {
  constructor(
    readonly base: UserGroupPolicyFixture,
    readonly state: DialogAttachmentState,
    private readonly before: Readonly<Record<string, string>>,
  ) {}
  seed(): Promise<PolicyScenario> {
    return this.state.seed();
  }
  async list(s: PolicyScenario, query = ''): Promise<MessageBoxDialogListResponse> {
    const response = await this.base.http.dialogList(s, query);
    if (response.status !== 200)
      throw new Error('Attachment list failed:' + response.status.toString());
    return MessageBoxDialogListResponse.parse(await response.json());
  }
  record(
    s: PolicyScenario,
    message: AttachmentMessage,
    mode: AttachmentInput['mode'] = 'record',
  ): Promise<PolicyEvent> {
    return this.base.http.attachment(s, {
      subjectId: message.subjectId,
      messageId: message.messageId,
      kinds: ['document'],
      mode,
    });
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    let cleanup: unknown = null;
    try {
      await this.base.http.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      cleanup = await this.state.cleanup();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      await this.base.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    await recordAttachmentClosure(this.before, {
      exit: this.base.http.exit,
      events: this.base.http.events,
      cleanup,
      closeFailures: failures.length,
    });
    if (failures.length !== 0)
      throw new AggregateError(failures, 'Own attachment fixture close failed');
    if (
      this.base.http.exit?.code !== 0 ||
      this.base.http.exit.signal !== null ||
      this.base.http.exit.forced
    )
      throw new Error('Attachment child did not close normally');
  }
}
export async function openDialogListAttachmentFixture(): Promise<DialogListAttachmentFixture> {
  const before = await attachmentPins(),
    base = await openUserGroupPolicyFixture();
  return new DialogListAttachmentFixture(base, new DialogAttachmentState(base), before);
}
