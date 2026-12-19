import { z } from 'zod';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DeletionVersionConflictError,
  purgeParticipants,
  type DeletionPreviewSnapshot,
  type PurgeBoundary,
  type PurgeChannel,
  type PurgeCommand,
  type PurgeIdentity,
  type PurgeInventory,
  type PurgeParticipantKind,
  type PurgeTarget,
} from '../domain/dialog-delete.js';
import type { DialogDeletionPreview } from './dialog-delete.js';

export interface DialogPurgeParticipant {
  /** Read all owned facts for this exact target in the caller's transaction. */
  inspect(scope: TransactionScope, target: PurgeTarget): Promise<PurgeInventory | null>;
  /** Stage the confirmed effect and durable follow-up evidence without external I/O. */
  stage(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    inventory: PurgeInventory,
  ): Promise<boolean>;
}

export type DialogPurgeParticipants = Readonly<
  Record<PurgeParticipantKind, DialogPurgeParticipant>
>;

export abstract class DialogPurgeRepository {
  abstract channels(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<readonly { accountId: string; conversationId: string; peerId: string }[]>;
  abstract verifyMessages(
    scope: TransactionScope,
    target: PurgeTarget,
    planned: readonly PurgeIdentity[],
  ): Promise<void>;
  abstract insert(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    identities: readonly PurgeIdentity[],
  ): Promise<void>;
}

const uuid = z.uuid().transform((id) => id.toLowerCase());
const digest = z.string().regex(/^[0-9a-f]{64}$/u);
const purgeCommand = z.strictObject({
  operation: z.literal('purge'),
  subjectId: uuid,
  idempotencyKey: z.string().refine((value) => {
    const bytes = Buffer.byteLength(value, 'utf8');
    return value.isWellFormed() && !value.includes('\u0000') && bytes >= 8 && bytes <= 128;
  }),
  confirmationVersion: digest,
});
const identityRoute = { accountId: uuid, conversationId: uuid, id: uuid };
const identitySchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...identityRoute,
    kind: z.literal('message'),
    externalId: z
      .string()
      .min(1)
      .max(1024)
      .refine((value) => !value.includes('\u0000'))
      .nullable(),
  }),
  z.strictObject({ ...identityRoute, kind: z.literal('call'), nativeGeneration: uuid }),
]);
const maxPurgeIdentities = 2048;
const inventorySchema = z.strictObject({
  revision: digest,
  cleanupRequired: z.boolean().optional(),
  sendReconciliationRequired: z.boolean().optional(),
  identities: z.array(identitySchema).max(maxPurgeIdentities),
});

export function preparePurgeCommand(input: PurgeCommand): PurgeCommand {
  const parsed = purgeCommand.safeParse(input);
  if (!parsed.success) throw new DeletionVersionConflictError();
  return Object.freeze(parsed.data);
}

type PurgePlan = Readonly<{
  participants: readonly DialogPurgeParticipant[];
  inventories: readonly PurgeInventory[];
  identities: readonly PurgeIdentity[];
}>;

export class DialogPurgePlanning {
  constructor(
    private readonly snapshots: DialogDeletionPreview,
    private readonly repository: DialogPurgeRepository,
    private readonly participants: DialogPurgeParticipants,
  ) {}

  async target(scope: TransactionScope, snapshot: DeletionPreviewSnapshot): Promise<PurgeTarget> {
    const direct = await this.repository.channels(scope, snapshot.subject.id);
    const revisions = await this.snapshots.channels(scope, snapshot);
    const peers = new Map(direct.map((row) => [row.conversationId, row]));
    if (direct.length === 0 || peers.size !== revisions.length)
      throw new DatabaseUnavailableError();
    const channels: PurgeChannel[] = revisions.map((revision) => {
      const peer = peers.get(revision.conversationId);
      if (peer?.accountId !== revision.accountId || !peer.peerId)
        throw new DatabaseUnavailableError();
      const { accountId, conversationId, accountGeneration, accountConfigVersion } = revision;
      return Object.freeze({
        accountId,
        conversationId,
        accountGeneration,
        accountConfigVersion,
        peerId: peer.peerId,
      });
    });
    return Object.freeze({
      tenantId: scope.tenantId,
      subject: Object.freeze({ ...snapshot.subject }),
      channels: Object.freeze(channels),
    });
  }

  owners(): DialogPurgeParticipant[] {
    return purgeParticipants.map((kind) => this.participants[kind]);
  }

  async plan(scope: TransactionScope, target: PurgeTarget): Promise<PurgePlan> {
    const participants = this.owners();
    const inventories: PurgeInventory[] = [];
    const routes = new Map(
      target.channels.map((channel) => [channel.conversationId, channel.accountId]),
    );
    const identities: PurgeIdentity[] = [];
    const unique = new Set<string>();
    for (const [index, participant] of participants.entries()) {
      const parsed = inventorySchema.safeParse(await participant.inspect(scope, target));
      if (!parsed.success) throw new DatabaseUnavailableError();
      const { revision } = parsed.data;
      const kind = purgeParticipants[index];
      if (kind === undefined) throw new DatabaseUnavailableError();
      const owned = collectIdentities(parsed.data.identities, kind, routes, unique);
      identities.push(...owned);
      if (identities.length > maxPurgeIdentities) throw new DatabaseUnavailableError();
      inventories.push(
        Object.freeze({
          revision,
          identities: Object.freeze(owned),
          ...(parsed.data.cleanupRequired ? { cleanupRequired: true } : {}),
          ...(parsed.data.sendReconciliationRequired ? { sendReconciliationRequired: true } : {}),
        }),
      );
    }
    await this.repository.verifyMessages(scope, target, identities);
    return { participants, inventories, identities };
  }
}

function collectIdentities(
  identities: readonly PurgeIdentity[],
  kind: PurgeParticipantKind,
  routes: ReadonlyMap<string, string>,
  unique: Set<string>,
): PurgeIdentity[] {
  return identities.map((identity) => {
    if (identity.kind !== kind || routes.get(identity.conversationId) !== identity.accountId)
      throw new DatabaseUnavailableError();
    for (const alias of identityAliases(identity)) {
      if (unique.has(alias)) throw new DatabaseUnavailableError();
      unique.add(alias);
    }
    return Object.freeze(identity);
  });
}

function identityAliases(identity: PurgeIdentity): readonly string[] {
  if (identity.kind === 'call')
    return [JSON.stringify(['call', identity.accountId, identity.nativeGeneration, identity.id])];
  const local = JSON.stringify(['message-local', identity.id]);
  if (identity.externalId === null) return [local];
  return [
    local,
    JSON.stringify([
      'message-native',
      identity.accountId,
      identity.conversationId,
      identity.externalId,
    ]),
  ];
}
