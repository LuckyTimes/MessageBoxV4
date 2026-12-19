import { createHash } from 'node:crypto';
import { DomainError } from '#shared/domain/domain-error';
import type { ArchiveCommandResult, PurgeCommandResult } from './dialog-command.js';
import type { SessionSubjectSnapshot } from './dialog-sessions.js';

export interface DeletionSubjectSnapshot {
  readonly id: string;
  readonly kind: 'contact' | 'conversation';
  readonly version: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly archived: boolean;
  readonly currentGroupId: string | null;
  readonly activeSessionId: string | null;
}

export interface DeletionChannelIdentity {
  readonly accountId: string;
  readonly conversationId: string;
}

export interface DeletionChannelRevision extends DeletionChannelIdentity {
  readonly accountGeneration: number;
  readonly accountConfigVersion: number;
}

export class DeletionResourceUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Resource unavailable.');
  }
}

export class DeletionVersionConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('The dialog changed. Request a fresh deletion preview.');
  }
}

export function compareDeletionChannels(
  a: DeletionChannelIdentity,
  b: DeletionChannelIdentity,
): number {
  const left = a.accountId.toLowerCase() + a.conversationId.toLowerCase();
  const right = b.accountId.toLowerCase() + b.conversationId.toLowerCase();
  return left < right ? -1 : left > right ? 1 : 0;
}

export function deletionVersion(
  tenantId: string,
  subject: DeletionSubjectSnapshot,
  channels: readonly DeletionChannelRevision[],
): string {
  const identities = [...channels]
    .sort(compareDeletionChannels)
    .map((channel) => [
      channel.accountId.toLowerCase(),
      channel.conversationId.toLowerCase(),
      String(channel.accountGeneration),
      String(channel.accountConfigVersion),
    ]);
  const canonical = [
    'mb4-dialog-deletion-v1',
    tenantId.toLowerCase(),
    subject.id.toLowerCase(),
    subject.kind,
    String(subject.version),
    String(subject.assignmentVersion),
    String(subject.dialogGeneration),
    subject.archived,
    subject.currentGroupId?.toLowerCase() ?? null,
    subject.activeSessionId?.toLowerCase() ?? null,
    identities,
  ];
  return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}

export interface DeletionPreviewSnapshot<
  Channel extends DeletionChannelIdentity = DeletionChannelIdentity,
> {
  readonly subject: DeletionSubjectSnapshot;
  readonly channels: readonly Channel[];
}
export type ArchiveResponse = Readonly<{
  outcome: ArchiveCommandResult;
  current: Pick<SessionSubjectSnapshot, 'archivedAt' | 'version' | 'dialogGeneration'>;
}>;
export type ArchiveCommand = Readonly<{
  subjectId: string;
  idempotencyKey: string;
  deletionVersion: string;
}>;

export function archiveFingerprint(subjectId: string, confirmedVersion: string): string {
  const canonical = [
    'mb4-dialog-deletion-command-v1',
    'archive',
    subjectId,
    confirmedVersion,
    false,
  ];
  return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}

export type PurgeCommand = Readonly<{
  operation: 'purge';
  subjectId: string;
  idempotencyKey: string;
  confirmationVersion: string;
}>;

export type PurgeChannel = DeletionChannelRevision & Readonly<{ peerId: string }>;
export type PurgeTarget = Readonly<{
  tenantId: string;
  subject: DeletionSubjectSnapshot;
  channels: readonly PurgeChannel[];
}>;

export type PurgeIdentity = DeletionChannelIdentity &
  (
    | Readonly<{ kind: 'message'; id: string; externalId: string | null }>
    | Readonly<{ kind: 'call'; id: string; nativeGeneration: string }>
  );

export const purgeParticipants = ['delivery', 'ingress', 'media', 'call', 'message'] as const;
export type PurgeParticipantKind = (typeof purgeParticipants)[number];
export type PurgeInventory = Readonly<{
  revision: string;
  identities: readonly PurgeIdentity[];
  cleanupRequired?: boolean;
  sendReconciliationRequired?: boolean;
}>;

export type PurgeBoundary = Readonly<{
  id: string;
  subjectId: string;
  previousGeneration: number;
  dialogGeneration: number;
  subjectVersion: number;
  confirmationVersion: string;
  routeVersion: string;
}>;

export function purgeIdentityKey(identity: PurgeIdentity): string {
  return JSON.stringify([
    identity.kind,
    identity.accountId,
    identity.conversationId,
    identity.id,
    identity.kind === 'message' ? identity.externalId : identity.nativeGeneration,
  ]);
}

export function purgeRouteVersion(channels: readonly PurgeChannel[]): string {
  const routes = [...channels]
    .sort(compareDeletionChannels)
    .map((channel) => [
      channel.accountId,
      channel.conversationId,
      channel.accountGeneration,
      channel.accountConfigVersion,
      channel.peerId,
    ]);
  return createHash('sha256')
    .update(JSON.stringify(['mb4-purge-route-v1', routes]))
    .digest('hex');
}

export function purgeConfirmationVersion(
  target: PurgeTarget,
  inventories: readonly PurgeInventory[],
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        'mb4-dialog-purge-confirmation-v1',
        deletionVersion(target.tenantId, target.subject, target.channels),
        purgeRouteVersion(target.channels),
        inventories.map(({ revision, identities }, index) => [
          purgeParticipants[index],
          revision,
          identities.map(purgeIdentityKey).sort(),
        ]),
      ]),
    )
    .digest('hex');
}

export function purgeFingerprint(command: PurgeCommand): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        'mb4-dialog-deletion-command-v1',
        command.operation,
        command.subjectId,
        command.confirmationVersion,
        true,
      ]),
    )
    .digest('hex');
}

export type DeletionResponse = Omit<ArchiveResponse, 'outcome'> &
  Readonly<{ outcome: ArchiveCommandResult | PurgeCommandResult }>;
