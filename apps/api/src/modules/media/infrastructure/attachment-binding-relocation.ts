import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { MessageBoxUuid } from '@app/contracts';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { AttachmentBindingRelocation } from '../application/attachment-reference.facade.js';
import { InvalidAttachmentDescriptorError } from '../domain/attachment-descriptors.js';
import { attachments } from './persistence/attachments.table.js';

const bindingSchema = z.strictObject({
  sourceSubjectId: MessageBoxUuid,
  targetSubjectId: MessageBoxUuid,
  conversationId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  sourceGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  targetGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

export function captureBinding(input: AttachmentBindingRelocation): AttachmentBindingRelocation {
  const parsed = bindingSchema.safeParse(input);
  if (!parsed.success || parsed.data.sourceSubjectId === parsed.data.targetSubjectId)
    throw new InvalidAttachmentDescriptorError();
  return Object.freeze(parsed.data);
}

/** The owning caller has already verified the actual route under both subject fences. */
export async function relocateAttachmentBindings(
  connection: () => DatabaseConnection,
  tenantId: string,
  input: AttachmentBindingRelocation,
): Promise<void> {
  await connection()
    .update(attachments)
    .set({ subjectId: input.targetSubjectId, dialogGeneration: input.targetGeneration })
    .where(
      and(
        eq(attachments.tenantId, tenantId),
        eq(attachments.subjectId, input.sourceSubjectId),
        eq(attachments.conversationId, input.conversationId),
        eq(attachments.accountId, input.accountId),
      ),
    );
  await connection()
    .update(attachments)
    .set({ dialogGeneration: input.sourceGeneration })
    .where(
      and(eq(attachments.tenantId, tenantId), eq(attachments.subjectId, input.sourceSubjectId)),
    );
  await connection()
    .update(attachments)
    .set({ dialogGeneration: input.targetGeneration })
    .where(
      and(eq(attachments.tenantId, tenantId), eq(attachments.subjectId, input.targetSubjectId)),
    );
}
