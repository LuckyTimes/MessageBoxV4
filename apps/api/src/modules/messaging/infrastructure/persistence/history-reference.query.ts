import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { HistoryReferenceQuery } from '../../application/history-repository.js';
import type { OwningMessageReference } from '../../application/message-resource-references.facade.js';
import { historyMessages } from '../history-access-predicate.js';
import { inboundInbox } from './inbound-ingest.table.js';
import { historyMessageEligibility } from './history-messages.query.js';

const referenceSchema = z.strictObject({
  messageId: z.uuid(),
  conversationId: z.uuid(),
  accountId: z.uuid(),
  sessionId: z.uuid().nullable(),
  attachmentIds: z.array(z.uuid()),
  sticker: z
    .strictObject({
      attachmentId: z.uuid(),
      jobId: z.uuid(),
      format: z.enum(['tgs', 'was']),
      bytes: z.int().positive(),
    })
    .nullable()
    .optional(),
});
// Use the original committed message and the matching document ordinal. Redacted rows
// and historical attachments without a native binding cannot establish a format.
function nativeSticker(target: NonNullable<HistoryReferenceQuery['sticker']>): SQL {
  return sql`, (select case when count(*) = 1 then jsonb_agg(proof)->0 end from (
    select jsonb_build_object('attachmentId', binding->>'attachmentId', 'jobId', binding->>'durableJobId',
      'format', case doc->>'mime_type' when 'application/was' then 'was' else 'tgs' end,
      'bytes', doc->'size') as proof
    from ${inboundInbox} as i
    cross join lateral jsonb_array_elements(i.media) with ordinality as b(binding, position)
    cross join lateral (select i.envelope->'payload'->'documents'->((position-1)::int) as doc) as native
    where i.tenant_id = ${historyMessages.tenantId} and i.account_id = ${historyMessages.accountId}
      and ${historyMessages.direction} = 'inbound' and ${target.id}::uuid = (${historyMessages.attachmentIds})[position::int]
      and i.target->>'messageId' = ${historyMessages.id}::text and i.target->>'externalMessageId' = ${historyMessages.externalId}
      and i.target->>'conversationId' = ${historyMessages.conversationId}::text
      and i.target->>'subjectId' = ${historyMessages.subjectId}::text
      and i.target->>'accountId' = i.account_id::text and i.target->>'generation' = ${String(target.generation)}
      and i.envelope->>'kind' = 'message' and i.envelope->>'account_id' = binding->'origin'->>'nativeAccountId'
      and binding->'origin'->>'accountId' = i.account_id::text and binding->'origin'->>'tenantId' = i.tenant_id::text
      and binding->'origin'->>'connectorId' = i.connector_id
      and i.envelope->'payload'->>'direction' = 'inbound'
      and i.envelope->'payload'->>'external_conversation_id' = i.target->>'externalConversationId'
      and i.envelope->'payload'->>'external_message_id' = i.target->>'externalMessageId'
      and i.disposition->>'disposition' = 'persisted'
      and binding->'target' = i.target and binding->>'attachmentId' = ${target.id}
      and binding->>'kind' = 'sticker' and binding->>'mediaId' = doc->>'media_id'
      and i.disposition->'media'->((position-1)::int)->>'durableJobId' = binding->>'durableJobId'
      and i.disposition->'media'->((position-1)::int)->>'mediaId' = doc->>'media_id'
      and doc->>'kind' = 'sticker' and doc->>'mime_type' in ('application/x-tgsticker','application/was')
      and coalesce(doc->>'state','pending') not in ('failed','unsupported')
      and jsonb_typeof(doc->'size') = 'number' and doc->'size' > '0'::jsonb
    limit 2
  ) candidates) as sticker`;
}
export function historyReferenceStatement(
  plan: CheckedAccessReadPlan,
  query: HistoryReferenceQuery,
): SQL {
  return sql`select
    ${historyMessages.id} as "messageId",
    ${historyMessages.conversationId} as "conversationId",
    ${historyMessages.accountId} as "accountId",
    ${historyMessages.sessionId} as "sessionId",
    ${historyMessages.attachmentIds} as "attachmentIds"
    ${query.sticker ? nativeSticker(query.sticker) : sql``}
    ${historyMessageEligibility(plan, { ...query, boundary: null, direction: 'older' })}
      and ${historyMessages.id} = ${query.messageId}::uuid
    limit 1`;
}
export function restoreHistoryReference(rows: readonly unknown[]): OwningMessageReference | null {
  if (rows.length === 0) return null;
  const parsed = referenceSchema.safeParse(rows[0]);
  if (rows.length !== 1 || !parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze({
    ...parsed.data,
    attachmentIds: Object.freeze([...parsed.data.attachmentIds]),
  });
}
