import { mediaKind } from './cabinet-credentials.js';
import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import type { OutgoingAttachmentAuthority } from '#modules/messaging';
import { AttachmentAuthority } from './attachment-authority.js';
import { VoicePreparationConflictError, type VoicePreparationRecord } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';

/**040 has already authorized the exact current account/route under its locks.
 * This independently rechecks060's original preparation/session/credential and authority revisions. */
@Injectable()
export class VoiceInitialAuthority {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly dialog: DialogEmbedFacade,
    private readonly attachments: AttachmentAuthority,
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
      kind: mediaKind(authority.proof, this.cabinet, this.dialog),
      proof: authority.proof,
    });
    const authorization = await this.attachments.authorizeContext(scope, context, {
      subjectId: command.subjectId,
      messageId: null,
      generation: command.dialogGeneration,
      sessionId: command.sessionId,
      assignmentVersion: command.expectedAssignmentVersion,
    });
    const { reference: current, permission: checked } = await this.attachments.revalidate(
      scope,
      authorization,
    );
    const facts = await this.reads.revalidate(scope, authorization.plan);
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
