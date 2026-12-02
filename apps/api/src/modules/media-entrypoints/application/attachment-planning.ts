import type { UploadOwner } from '#modules/media';
import type { LockPlan } from '#platform/database/transaction-scope';
import type { AttachmentCommand, CurrentAttachmentAuthority } from './attachment-authority.js';

export function attachmentLocks(
  tenantId: string,
  command: AttachmentCommand,
  accounts: readonly string[],
): LockPlan {
  const locks: LockPlan = [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...[...new Set(accounts)].sort().map((resourceId) => ({
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId,
      resourceId,
      mode: 'shared' as const,
    })),
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: command.subjectId,
      mode: 'exclusive',
    },
  ];
  return command.messageId === null
    ? locks
    : [
        ...locks,
        {
          rank: 40,
          namespace: 'messaging-message',
          tenantId,
          resourceId: command.messageId,
          mode: 'exclusive',
        },
      ];
}
export function attachmentOwner(current: CurrentAttachmentAuthority): UploadOwner {
  const resource = current.permission.resource;
  const session = resource.activeSession;
  if (!session) throw new Error('Current attachment owner required');
  return Object.freeze({
    tenantId: resource.tenantId,
    uploaderId: current.permission.actorUserId,
    subjectId: resource.subjectId,
    sessionId: session.id,
    generation: resource.dialogGeneration,
    assignmentVersion: resource.assignmentVersion,
  });
}
