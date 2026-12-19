import { randomUUID } from 'node:crypto';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { matchDialogCommand, type PurgeCommandResult } from '../domain/dialog-command.js';
import {
  DeletionResourceUnavailableError,
  DeletionVersionConflictError,
  purgeConfirmationVersion,
  purgeFingerprint,
  purgeRouteVersion,
  type DeletionPreviewSnapshot,
  type PurgeCommand,
  type DeletionResponse,
} from '../domain/dialog-delete.js';
import type {
  DeletionPreviewAuthority,
  DialogDeletionPreview,
  DeletionPreviewRepository,
} from './dialog-delete.js';
import type { DialogSessionRepository } from './dialog-session.repository.js';
import type { DialogSessionsOperation } from './dialog-sessions.operation.js';
import type { DialogPurgePlanning, DialogPurgeRepository } from './dialog-purge-planning.js';

type Authority = Readonly<{
  access: DeletionPreviewAuthority;
  snapshots: DialogDeletionPreview;
  previewRepository: DeletionPreviewRepository;
}>;
type Sessions = Readonly<{
  repository: DialogSessionRepository;
  lifecycle: DialogSessionsOperation;
}>;

export class DialogPurgeOperation {
  constructor(
    private readonly authority: Authority,
    private readonly sessions: Sessions,
    private readonly planning: DialogPurgePlanning,
    private readonly repository: DialogPurgeRepository,
  ) {}
  private async resource(scope: TransactionScope, id: string) {
    const current = await this.sessions.repository.load(scope, id);
    if (current === null) throw new DeletionResourceUnavailableError();
    return current;
  }
  private async authorize(scope: TransactionScope, proof: unknown, id: string) {
    const auth = await this.authority.access.authorize(scope, proof, id);
    const resource = await this.resource(scope, id);
    const actorUserId = await this.authority.access.authorizeSubject(scope, auth, resource);
    return { auth, resource, actorUserId };
  }
  async preview(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
    discovered: readonly string[],
  ): ReturnType<DialogDeletionPreview['execute']> {
    const { auth, resource } = await this.authorize(scope, proof, subjectId);
    const snapshot = await this.authority.snapshots.find(scope, subjectId, discovered);
    const target = await this.planning.target(scope, snapshot);
    const { inventories } = await this.planning.plan(scope, target);
    const channels = await this.authority.snapshots.channels(scope, snapshot);
    await this.authority.access.authorizeSubject(scope, auth, resource);
    return {
      subject: snapshot.subject,
      channels,
      deletionVersion: purgeConfirmationVersion(target, inventories),
    };
  }
  async execute(
    scope: TransactionScope,
    proof: unknown,
    command: PurgeCommand,
    discovered: readonly string[],
  ): Promise<DeletionResponse> {
    const { subjectId } = command;
    const { auth, actorUserId } = await this.authorize(scope, proof, subjectId);
    const wanted = {
      tenantId: scope.tenantId,
      actorUserId,
      clientKey: command.idempotencyKey,
      subjectId,
      operation: command.operation,
      requestHash: purgeFingerprint(command),
    };
    const stored = await this.sessions.repository.find(scope, wanted);
    const snapshot = await this.authority.snapshots.find(scope, subjectId, discovered);
    let outcome: PurgeCommandResult;
    if (stored) {
      matchDialogCommand(stored, { ...stored, ...wanted });
      if (
        stored.result.kind !== 'purge' ||
        stored.result.subjectId !== subjectId ||
        stored.result.boundaryId !== stored.resultId
      )
        throw new DatabaseUnavailableError();
      outcome = stored.result;
    } else {
      outcome = await this.commit(scope, auth.context, snapshot, command.confirmationVersion);
      await this.sessions.repository.insert(scope, {
        ...wanted,
        resultId: outcome.boundaryId,
        result: outcome,
      });
    }
    const current = await this.resource(scope, subjectId);
    await this.authority.access.authorizeSubject(scope, auth, current);
    const { archivedAt, version, dialogGeneration } = current.subject;
    return { outcome, current: { archivedAt, version, dialogGeneration } };
  }
  private async commit(
    scope: TransactionScope,
    context: object,
    snapshot: DeletionPreviewSnapshot,
    confirmationVersion: string,
  ): Promise<PurgeCommandResult> {
    const target = await this.planning.target(scope, snapshot);
    const { participants, inventories, identities } = await this.planning.plan(scope, target);
    if (purgeConfirmationVersion(target, inventories) !== confirmationVersion)
      throw new DeletionVersionConflictError();
    const archivedUnknown = await this.authority.previewRepository.prepareArchive(
      scope,
      target.subject,
    );
    const { subject } = await this.sessions.lifecycle.archive(scope, context, {
      subjectId: target.subject.id,
      expectedVersion: target.subject.version,
      expectedAssignmentVersion: target.subject.assignmentVersion,
      expectedGeneration: target.subject.dialogGeneration,
      intentId: randomUUID(),
    });
    const boundary = {
      id: randomUUID(),
      subjectId: subject.id,
      previousGeneration: target.subject.dialogGeneration,
      dialogGeneration: subject.dialogGeneration,
      subjectVersion: subject.version,
      confirmationVersion,
      routeVersion: purgeRouteVersion(target.channels),
    };
    await this.repository.insert(scope, target, boundary, identities);
    for (const [index, owner] of participants.entries()) {
      const inventory = inventories[index];
      if (!inventory || !(await owner.stage(scope, target, boundary, inventory)))
        throw new DatabaseUnavailableError();
    }
    await this.repository.verifyMessages(scope, target, []);
    return {
      kind: 'purge',
      boundaryId: boundary.id,
      subjectId: subject.id,
      subjectVersion: subject.version,
      dialogGeneration: subject.dialogGeneration,
      sendReconciliationRequired:
        archivedUnknown || inventories.some((owner) => owner.sendReconciliationRequired),
      cleanup: inventories.some((owner) => owner.cleanupRequired) ? 'pending' : 'not_required',
    };
  }
}
