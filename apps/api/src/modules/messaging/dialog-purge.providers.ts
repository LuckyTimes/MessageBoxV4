import { DialogMediaPurge } from '#modules/media';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DialogPurge, DialogDeletionCommands } from './application/dialog-deletion-commands.js';
import {
  DeletionPreviewAuthority,
  DialogArchive,
  DialogArchiveOperation,
  DialogDeletionPreview,
  DeletionPreviewRepository,
} from './application/dialog-delete.js';
import { DialogSessionRepository } from './application/dialog-session.repository.js';
import { DialogSessionsOperation } from './application/dialog-sessions.operation.js';
import { DialogPurgeOperation } from './application/dialog-purge.operation.js';
import { DialogPurgePlanning, DialogPurgeRepository } from './application/dialog-purge-planning.js';
import type { PurgeTarget } from './domain/dialog-delete.js';
import { PostgresCallPurgeParticipant } from './infrastructure/persistence/call-purge.repository.js';
import { PostgresDialogMessagePurge } from './infrastructure/persistence/dialog-message-purge.js';
import { PostgresDialogPurgeRepository } from './infrastructure/persistence/dialog-purge.repository.js';
import { DialogActionMutations } from './application/dialog-sessions.js';
import { DialogActionCredentials } from './application/private-delivery-credentials.js';
import {
  deletionPreviewProviders,
  PostgresDialogArchive,
} from './infrastructure/dialog-delete-adapter.js';
import { PostgresDialogPurge } from './infrastructure/dialog-purge-adapter.js';
import { DialogPurgeFence } from './infrastructure/dialog-purge-fence.js';
import { PostgresDispatchPurge } from './infrastructure/persistence/dialog-purge-dispatch.js';
import { PostgresInboxPurge } from './infrastructure/persistence/dialog-purge-inbox.js';
import { PurgeDatabase } from './infrastructure/persistence/purge-database.js';

function mediaTarget(target: PurgeTarget) {
  return {
    subjectId: target.subject.id,
    generation: target.subject.dialogGeneration,
    channels: target.channels,
  };
}
function participants(
  runner: TransactionRunner,
  db: TenantDatabase,
  scopeDb: PurgeDatabase,
  media: DialogMediaPurge,
): ConstructorParameters<typeof DialogPurgePlanning>[2] {
  return {
    message: new PostgresDialogMessagePurge(runner, db),
    call: new PostgresCallPurgeParticipant(runner, db),
    ingress: new PostgresInboxPurge(scopeDb),
    delivery: new PostgresDispatchPurge(scopeDb),
    media: {
      inspect: async (scope, target) => ({
        ...(await media.inspect(scope, mediaTarget(target))),
        identities: [],
      }),
      stage: (scope, target, _boundary, inventory) =>
        media.stage(scope, mediaTarget(target), inventory.revision),
    },
  };
}
const owners = Symbol('dialog-purge-participants');
function operation(
  ...args: readonly [
    DeletionPreviewAuthority,
    DialogDeletionPreview,
    DeletionPreviewRepository,
    DialogSessionRepository,
    DialogSessionsOperation,
    DialogPurgePlanning,
    DialogPurgeRepository,
  ]
): DialogPurgeOperation {
  const [access, snapshots, previewRepository, repository, lifecycle, planning, persistence] = args;
  return new DialogPurgeOperation(
    { access, snapshots, previewRepository },
    { repository, lifecycle },
    planning,
    persistence,
  );
}
export const dialogPurgeProviders = [
  DialogActionCredentials,
  DialogActionMutations,
  ...deletionPreviewProviders.filter(
    (entry) => !('provide' in entry && entry.provide === DialogArchive),
  ),
  DialogDeletionCommands,
  DialogPurgeFence,
  PurgeDatabase,
  {
    provide: DialogArchive,
    inject: [
      DialogActionMutations,
      TransactionRunner,
      DialogDeletionPreview,
      DialogArchiveOperation,
    ],
    useFactory: (...args: ConstructorParameters<typeof PostgresDialogArchive>): DialogArchive =>
      new PostgresDialogArchive(...args),
  },
  {
    provide: DialogPurge,
    inject: [DialogActionMutations, TransactionRunner, DialogDeletionPreview, DialogPurgeOperation],
    useFactory: (...args: ConstructorParameters<typeof PostgresDialogPurge>): DialogPurge =>
      new PostgresDialogPurge(...args),
  },
  {
    provide: owners,
    inject: [TransactionRunner, DATABASE, PurgeDatabase, DialogMediaPurge],
    useFactory: participants,
  },
  {
    provide: DialogPurgeRepository,
    inject: [TransactionRunner, DATABASE],
    useFactory: (runner: TransactionRunner, db: TenantDatabase): DialogPurgeRepository =>
      new PostgresDialogPurgeRepository(runner, db),
  },
  {
    provide: DialogPurgePlanning,
    inject: [DialogDeletionPreview, DialogPurgeRepository, owners],
    useFactory: (...args: ConstructorParameters<typeof DialogPurgePlanning>): DialogPurgePlanning =>
      new DialogPurgePlanning(...args),
  },
  {
    provide: DialogPurgeOperation,
    inject: [
      DeletionPreviewAuthority,
      DialogDeletionPreview,
      DeletionPreviewRepository,
      DialogSessionRepository,
      DialogSessionsOperation,
      DialogPurgePlanning,
      DialogPurgeRepository,
    ],
    useFactory: operation,
  },
];
