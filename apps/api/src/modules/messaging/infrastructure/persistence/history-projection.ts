import { z } from 'zod';
import {
  MessageBoxHistoryAuthor,
  MessageBoxHistoryContent,
  MessageBoxHistoryTimestamp,
} from '@app/contracts';
import type { MessageBoxHistoryContent as HistoryContent } from '@app/contracts';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  historyOrderKey,
  type HistoryOrderingFacts,
  type HistoryOrderKey,
} from '../../domain/history.js';
import type {
  HistorySubjectSnapshot,
  HistoryMessageFact,
  HistoryServiceFact,
} from '../../application/history-repository.js';

const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const subjectSchema = z.strictObject({
  subjectId: z.uuid(),
  currentGroupId: z.uuid().nullable(),
  versions: z.strictObject({
    subjectVersion: counter,
    assignmentVersion: counter,
    dialogGeneration: counter,
  }),
  isArchived: z.boolean(),
  conversationAccountIds: z.array(z.uuid()),
});
const messageSchema = z.strictObject({
  id: z.uuid(),
  occurredAt: MessageBoxHistoryTimestamp,
  sessionId: z.uuid().nullable(),
  sessionStartedAt: MessageBoxHistoryTimestamp.nullable(),
  conversationId: z.uuid(),
  conversationKind: z.enum(['direct', 'group', 'channel', 'unknown']),
  accountId: z.uuid(),
  externalMessageId: z.string().nullable(),
  source: z.string(),
  direction: z.enum(['inbound', 'outbound']),
  author: z.unknown(),
  sender: z.unknown(),
  text: z.string().nullable(),
  content: z.unknown(),
  status: z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']).nullable(),
  attachmentIds: z.array(z.uuid()),
  attachmentBindingProof: z
    .union([
      z.strictObject({
        attachmentIds: z.array(z.uuid()).min(1),
        subjectId: z.uuid(),
        dialogGeneration: counter,
      }),
      z.strictObject({ attachmentIds: z.array(z.uuid()).min(1), legacy: z.literal(true) }),
    ])
    .transform((proof) =>
      Object.freeze({
        ...proof,
        attachmentIds: Object.freeze(proof.attachmentIds),
      }),
    )
    .nullable(),
  providerRead: z
    .strictObject({
      tenantId: z.uuid(),
      peerId: z.string(),
      nativeIdentityFingerprint: z.string().regex(/^[0-9a-f]{64}$/u),
      maxMessageId: z.int().min(1).max(2147483647),
      observedAt: z.iso.datetime(),
    })
    .nullable(),
});
const authorSchema = MessageBoxHistoryAuthor.strip();
const senderSchema = z.object({
  external_peer_id: z.string().min(1),
  username: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
});
const serviceSchema = z.strictObject({
  id: z.string(),
  kind: z.enum(['session_started', 'session_ended']),
  occurredAt: MessageBoxHistoryTimestamp,
  sessionStartedAt: MessageBoxHistoryTimestamp,
  sessionId: z.uuid(),
  ownerUserId: z.uuid(),
  groupId: z.uuid(),
  actorUserId: z.uuid().nullable(),
  closeReason: z.string().nullable(),
});
function orderingKey(facts: HistoryOrderingFacts): HistoryOrderKey {
  try {
    return historyOrderKey(facts);
  } catch {
    throw new DatabaseUnavailableError();
  }
}
function sourceKind(source: string): HistoryMessageFact['source'] {
  switch (source) {
    case 'local':
    case 'live':
    case 'history':
      return source;
    default:
      return 'unknown';
  }
}
function contentProjection(
  value: unknown,
  text: string | null,
  attachmentIds: readonly string[],
): HistoryContent {
  if (value === null) {
    const kind = text ? 'text' : attachmentIds.length > 0 ? 'attachments' : 'unsupported';
    return { kind, text };
  }
  const record = z.record(z.string(), z.unknown()).safeParse(value);
  if (!record.success) throw new DatabaseUnavailableError();
  const kind = record.data['kind'];
  if (kind !== 'poll' && kind !== 'contacts' && kind !== 'location')
    return { kind: 'unsupported', text };
  const parsed = MessageBoxHistoryContent.safeParse({ ...record.data, text });
  if (!parsed.success) throw new DatabaseUnavailableError();
  return parsed.data;
}
function messageProjection(row: z.infer<typeof messageSchema>): HistoryMessageFact {
  const author = authorSchema.safeParse(row.author);
  const sender = row.sender === null ? null : senderSchema.safeParse(row.sender);
  if (!author.success || (sender !== null && !sender.success)) throw new DatabaseUnavailableError();
  if ((row.sessionId === null) !== (row.sessionStartedAt === null))
    throw new DatabaseUnavailableError();
  const session =
    row.sessionId !== null && row.sessionStartedAt !== null
      ? { id: row.sessionId, startedAt: row.sessionStartedAt }
      : null;
  return Object.freeze({
    kind: 'message',
    id: row.id,
    orderKey: orderingKey({ id: row.id, kind: 'message', occurredAt: row.occurredAt, session }),
    occurredAt: row.occurredAt,
    sessionId: row.sessionId,
    conversationId: row.conversationId,
    conversationKind: row.conversationKind,
    accountId: row.accountId,
    externalMessageId: row.externalMessageId,
    source: sourceKind(row.source),
    direction: row.direction,
    author: Object.freeze(author.data),
    sender: sender === null ? null : Object.freeze(sender.data),
    status: row.status,
    providerRead: row.providerRead === null ? null : Object.freeze(row.providerRead),
    content: contentProjection(row.content, row.text, row.attachmentIds),
    attachmentIds: Object.freeze([...row.attachmentIds]),
    attachmentBindingProof: row.attachmentBindingProof,
  });
}
function serviceProjection(row: z.infer<typeof serviceSchema>): HistoryServiceFact {
  const id = row.sessionId + (row.kind === 'session_started' ? ':start' : ':end');
  if (row.id !== id) throw new DatabaseUnavailableError();
  return Object.freeze({
    kind: row.kind,
    id,
    orderKey: orderingKey({
      id: row.sessionId,
      kind: row.kind,
      occurredAt: row.occurredAt,
      session: { id: row.sessionId, startedAt: row.sessionStartedAt },
    }),
    occurredAt: row.occurredAt,
    sessionId: row.sessionId,
    ownerUserId: row.ownerUserId,
    groupId: row.groupId,
    actorUserId: row.actorUserId,
    closeReason: row.closeReason,
  });
}
export function restoreHistorySubject(value: unknown): Omit<HistorySubjectSnapshot, 'resource'> {
  const parsed = subjectSchema.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const { versions, ...subject } = parsed.data;
  return Object.freeze({
    ...subject,
    ...versions,
    conversationAccountIds: Object.freeze([...subject.conversationAccountIds]),
  });
}
export function restoreHistoryMessages(value: unknown): readonly HistoryMessageFact[] {
  const parsed = z.array(messageSchema).max(51).safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze(parsed.data.map(messageProjection));
}
export function restoreHistoryServices(value: unknown): readonly HistoryServiceFact[] {
  const parsed = z.array(serviceSchema).max(51).safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze(parsed.data.map(serviceProjection));
}
