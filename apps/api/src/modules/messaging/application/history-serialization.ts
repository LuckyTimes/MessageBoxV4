import type {
  MessageBoxHistoryCallLine,
  MessageBoxHistoryEntry,
  MessageBoxHistoryMessage,
  MessageBoxHistorySessionEvent,
} from '@app/contracts';
import type { HistoryAttachmentResult } from '#modules/media';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { projectProviderRead } from '../domain/message-reads.js';
import type { HistoryCallLine } from './call-history.repository.js';
import type { HistoryAccountFacts } from './history.js';
import type { HistoryMessageFact, HistoryServiceFact } from './history-repository.js';

export interface HistoryPresentation {
  readonly accounts: ReadonlyMap<string, HistoryAccountFacts>;
  readonly attachments: ReadonlyMap<string, HistoryAttachmentResult>;
  readonly actors: ReadonlyMap<string, string>;
}
function providerReadView(
  fact: HistoryMessageFact,
  account: HistoryAccountFacts,
): MessageBoxHistoryMessage['provider_read'] {
  const receipt = fact.providerRead;
  if (
    receipt === null ||
    account.nativeIdentityFingerprint === null ||
    receipt.nativeIdentityFingerprint !== account.nativeIdentityFingerprint
  )
    return null;
  const result = projectProviderRead(
    {
      tenantId: receipt.tenantId,
      accountId: fact.accountId,
      provider: account.provider,
      conversationKind: fact.conversationKind,
      externalConversationId: receipt.peerId,
      externalMessageId: fact.externalMessageId,
      direction: fact.direction,
    },
    {
      tenantId: receipt.tenantId,
      accountId: fact.accountId,
      externalConversationId: receipt.peerId,
      maxMessageId: receipt.maxMessageId,
      observedAt: receipt.observedAt,
    },
  );
  return result === null ? null : { state: result.state, observed_at: result.observedAt };
}
function messageView(
  fact: HistoryMessageFact,
  presentation: HistoryPresentation,
): MessageBoxHistoryMessage {
  const account = presentation.accounts.get(fact.accountId);
  const references = presentation.attachments.get(fact.id);
  if (!account || !references) throw new DatabaseUnavailableError();
  return {
    kind: 'message',
    id: fact.id,
    order_key: [...fact.orderKey],
    occurred_at: fact.occurredAt,
    session_id: fact.sessionId,
    conversation_id: fact.conversationId,
    conversation_kind: fact.conversationKind,
    external_message_id: fact.externalMessageId,
    source: fact.source,
    account: { id: account.accountId, messenger: account.provider, name: account.name },
    direction: fact.direction,
    author: fact.author,
    sender: fact.sender,
    status: fact.status,
    provider_read: providerReadView(fact, account),
    content: fact.content,
    attachments: references.attachments.map((attachment) => ({ ...attachment })),
  };
}
function serviceView(
  fact: HistoryServiceFact,
  presentation: HistoryPresentation,
): MessageBoxHistorySessionEvent {
  const name = fact.actorUserId === null ? null : presentation.actors.get(fact.actorUserId);
  if (fact.actorUserId !== null && name === undefined) throw new DatabaseUnavailableError();
  return {
    kind: fact.kind,
    id: fact.id,
    order_key: [...fact.orderKey],
    occurred_at: fact.occurredAt,
    session_id: fact.sessionId,
    owner_user_id: fact.ownerUserId,
    group_id: fact.groupId,
    actor:
      fact.actorUserId === null || name === null || name === undefined
        ? null
        : { id: fact.actorUserId, display_name: name },
    close_reason: fact.closeReason,
  };
}
export function serializeHistoryFact(
  fact: HistoryMessageFact | HistoryServiceFact,
  presentation: HistoryPresentation,
): MessageBoxHistoryEntry {
  return fact.kind === 'message'
    ? messageView(fact, presentation)
    : serviceView(fact, presentation);
}

export function serializeCallHistoryLine(fact: HistoryCallLine): MessageBoxHistoryCallLine {
  const fields = {
    id: fact.id,
    order_key: [...fact.order_key] satisfies MessageBoxHistoryCallLine['order_key'],
    occurred_at: fact.occurred_at,
    direction: fact.direction,
  };
  return fact.kind === 'call_started'
    ? { ...fields, kind: fact.kind, outcome: null }
    : { ...fields, kind: fact.kind, outcome: fact.outcome };
}
