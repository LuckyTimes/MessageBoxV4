import { z } from 'zod';
import { MessageBoxDialogGeneration, MessageBoxExternalId, MessageBoxUuid } from './ids.js';

export const MessageBoxCommunityMetadataRequest = z.strictObject({
  account_id: MessageBoxUuid,
  root_id: MessageBoxExternalId,
});
export type MessageBoxCommunityMetadataRequest = z.infer<typeof MessageBoxCommunityMetadataRequest>;

export const MessageBoxCommunityOpenExistingRequest = z.strictObject({
  account_id: MessageBoxUuid,
  child_id: MessageBoxExternalId,
});
export type MessageBoxCommunityOpenExistingRequest = z.infer<
  typeof MessageBoxCommunityOpenExistingRequest
>;

const child = z.strictObject({
  id: MessageBoxExternalId,
  title: z.string().nullable(),
  kind: z.enum(['group', 'channel']),
  can_open: z.boolean(),
});

const denied = z.strictObject({ status: z.literal('denied') });

export const MessageBoxCommunityMetadataResponse = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('complete'),
    account_id: MessageBoxUuid,
    root: z.strictObject({ id: MessageBoxExternalId, title: z.string().nullable() }),
    generation: z.int().positive(),
    children: z.array(child).max(256),
  }),
  z.strictObject({
    status: z.literal('unknown'),
    reason: z.enum(['capability', 'membership', 'snapshot']),
  }),
  z.strictObject({
    status: z.literal('error'),
    reason: z.enum(['provider_unavailable', 'invalid_snapshot']),
  }),
  z.strictObject({ status: z.literal('partial') }),
  z.strictObject({ status: z.literal('stale') }),
  z.strictObject({ status: z.literal('unsupported') }),
  denied,
]);
export type MessageBoxCommunityMetadataResponse = z.infer<
  typeof MessageBoxCommunityMetadataResponse
>;

export const MessageBoxCommunityOpenExistingResponse = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('opened'),
    subject_id: MessageBoxUuid,
    conversation_id: MessageBoxUuid,
    dialog_generation: MessageBoxDialogGeneration,
  }),
  denied,
]);
export type MessageBoxCommunityOpenExistingResponse = z.infer<
  typeof MessageBoxCommunityOpenExistingResponse
>;
