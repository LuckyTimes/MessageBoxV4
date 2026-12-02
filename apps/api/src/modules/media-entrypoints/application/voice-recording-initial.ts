import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade, SessionResourceAuthorityFacade } from '#modules/access';
import {
  MessageResourceReferencesFacade,
  type OutgoingAttachmentAuthority,
} from '#modules/messaging';
import { VoicePreparationConflictError, type VoicePreparationRecord } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';

/**040 has already authorized the exact current account/route under its locks.
 * This independently rechecks060's original preparation/session/credential and authority revisions. */
@Injectable()
export class VoiceInitialAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly references: MessageResourceReferencesFacade,
    private readonly resources: SessionResourceAuthorityFacade,
  ) {}
  async authorize(
    scope: TransactionScope,
    row: VoicePreparationRecord,
    authority: OutgoingAttachmentAuthority,
  ): Promise<void> {
    const command = authority.command;
    if (authority.credentialBindingHash !== row.authBindingHash)
      throw new VoicePreparationConflictError();
    const context = await this.access.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof: authority.proof,
    });
    const plan = await this.reads.create(scope, context);
    const reference = await this.references.load(scope, plan, {
      subjectId: command.subjectId,
      messageId: null,
      expectedGeneration: command.dialogGeneration,
    });
    const current = await this.references.revalidate(scope, reference);
    const permission = await this.resources.authorize(scope, context, current.sessionResource, {
      action: 'media_upload',
      expectedSessionId: command.sessionId,
      expectedGeneration: command.dialogGeneration,
      expectedAssignmentVersion: command.expectedAssignmentVersion,
    });
    const checked = await this.resources.revalidate(scope, permission);
    const facts = await this.reads.revalidate(scope, plan);
    const stamp = createHash('sha256')
      .update(
        JSON.stringify([
          facts.lifecycleRevision,
          String(facts.membershipRevision),
          String(facts.credentialRevision),
          String(facts.authRevision),
          facts.accessRevision,
          facts.configVersion,
          checked.resource.subjectVersion,
        ]),
      )
      .digest('hex');
    if (
      current.tenantId !== row.tenantId ||
      current.actorUserId !== row.uploaderId ||
      current.activeSessionId !== row.sessionId ||
      current.activeOwnerUserId !== row.uploaderId ||
      current.assignmentVersion !== row.assignmentVersion ||
      stamp !== row.authorityStamp
    )
      throw new VoicePreparationConflictError();
  }
}
