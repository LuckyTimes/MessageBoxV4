import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import {
  AccessFacade,
  AccessReadFacade,
  SessionResourceAuthorityFacade,
  type CheckedSessionResourcePermission,
} from '#modules/access';
import {
  MessageResourceReferencesFacade,
  type CheckedMessageResourceReference,
} from '#modules/messaging';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';

export interface AttachmentCommand {
  readonly subjectId: string;
  readonly sessionId: string;
  readonly generation: number;
  readonly assignmentVersion: number;
  readonly messageId: string | null;
}
export interface AttachmentAuthorization {
  readonly context: object;
  readonly plan: object;
  readonly reference: object;
  readonly permission: object;
  readonly command: AttachmentCommand;
}
export interface CurrentAttachmentAuthority {
  readonly reference: CheckedMessageResourceReference;
  readonly permission: CheckedSessionResourcePermission;
}
@Injectable()
export class AttachmentAuthority {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly references: MessageResourceReferencesFacade,
    private readonly resources: SessionResourceAuthorityFacade,
  ) {}
  async authorize(
    scope: TransactionScope,
    proof: unknown,
    command: AttachmentCommand,
  ): Promise<AttachmentAuthorization> {
    const context = await this.access.resolveCurrentContext(scope, {
      kind: this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie',
      proof,
    });
    return this.authorizeContext(scope, context, command);
  }
  async authorizeContext(
    scope: TransactionScope,
    context: object,
    command: AttachmentCommand,
  ): Promise<AttachmentAuthorization> {
    const plan = await this.reads.create(scope, context);
    const reference = await this.references.load(scope, plan, {
      subjectId: command.subjectId,
      messageId: command.messageId,
      expectedGeneration: command.generation,
    });
    const current = await this.references.revalidate(scope, reference);
    const permission = await this.resources.authorize(scope, context, current.sessionResource, {
      action: command.messageId === null ? 'media_upload' : 'media_attach',
      expectedSessionId: command.sessionId,
      expectedGeneration: command.generation,
      expectedAssignmentVersion: command.assignmentVersion,
    });
    const result = Object.freeze({
      context,
      plan,
      reference,
      permission,
      command: Object.freeze({ ...command }),
    });
    await this.revalidate(scope, result);
    return result;
  }
  async revalidate(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
  ): Promise<CurrentAttachmentAuthority> {
    const reference = await this.references.revalidate(scope, authorization.reference);
    const permission = await this.resources.revalidate(scope, authorization.permission);
    await this.reads.revalidate(scope, authorization.plan);
    if (
      permission.actorUserId !== reference.actorUserId ||
      permission.resource.subjectId !== reference.subjectId ||
      permission.resource.dialogGeneration !== reference.dialogGeneration
    )
      throw new DatabaseUnavailableError();
    return Object.freeze({ reference, permission });
  }
}
