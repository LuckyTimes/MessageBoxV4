import { MessageBoxSessionStateResponse } from './dialog-sessions.js';
import { MessageBoxContactBindingRequest } from './contact-binding.js';
import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
const canonicalId = MessageBoxUuid.transform((id) => id.toLowerCase());
import { MessageBoxIntegrationOrigin } from './integration-admin.js';
import { MessageBoxHistoryResponse } from './history.js';
export const MessageBoxDialogAssertion = z.strictObject({
  iss: z.string().min(1).max(256),
  aud: z.string().min(1).max(256),
  sub: z.string().min(1).max(512),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().nonnegative(),
  nbf: z.number().int().nonnegative().optional(),
});
export type MessageBoxDialogAssertion = z.infer<typeof MessageBoxDialogAssertion>;
export const MessageBoxDialogLaunchRequest = z.strictObject({
  assertion: z.string().min(1).max(32768),
  parentOrigin: MessageBoxIntegrationOrigin,
  subjectId: canonicalId,
});
export type MessageBoxDialogLaunchRequest = z.infer<typeof MessageBoxDialogLaunchRequest>;
export const MessageBoxDialogExchangeRequest = z.strictObject({
  reference: canonicalId,
  code: z.string().min(1).max(256),
});
export type MessageBoxDialogExchangeRequest = z.infer<typeof MessageBoxDialogExchangeRequest>;
const canonicalSdkId = MessageBoxUuid.refine((id) => id === id.toLowerCase());

// Private dialog validator-to-renderer projection.
export const MessageBoxDialogSdkFrameMetadataV1 = z.strictObject({
  reference: canonicalSdkId,
  parentOrigin: MessageBoxIntegrationOrigin,
  correlation: z.strictObject({
    schemaVersion: z.literal(1),
    instanceId: canonicalSdkId,
    generation: z.int().positive(),
    requestNonce: canonicalSdkId,
  }),
});
export type MessageBoxDialogSdkFrameMetadataV1 = z.infer<typeof MessageBoxDialogSdkFrameMetadataV1>;

const sdkAssertion = MessageBoxDialogAssertion.extend({
  jti: z.string().min(1).max(256),
  integrationId: canonicalSdkId,
  integrationRevision: z.int().positive(),
  externalSessionId: canonicalSdkId,
  parentOrigin: MessageBoxIntegrationOrigin,
});
export const MessageBoxDialogSdkLaunchAssertionV1 = sdkAssertion.extend({
  purpose: z.literal('dialog_sdk_launch_v1'),
  subjectId: canonicalSdkId,
});
export type MessageBoxDialogSdkLaunchAssertionV1 = z.infer<
  typeof MessageBoxDialogSdkLaunchAssertionV1
>;
export const MessageBoxDialogSdkConfirmAssertionV1 = sdkAssertion.extend({
  purpose: z.literal('dialog_sdk_confirm_v1'),
  reference: canonicalSdkId,
  correlation: MessageBoxDialogSdkFrameMetadataV1.shape.correlation,
});
export type MessageBoxDialogSdkConfirmAssertionV1 = z.infer<
  typeof MessageBoxDialogSdkConfirmAssertionV1
>;
export const MessageBoxDialogSdkConfirmRequestV1 = z.strictObject({
  assertion: MessageBoxDialogLaunchRequest.shape.assertion,
  code: MessageBoxDialogExchangeRequest.shape.code,
});
export type MessageBoxDialogSdkConfirmRequestV1 = z.infer<
  typeof MessageBoxDialogSdkConfirmRequestV1
>;

export const MessageBoxDialogLaunchResponse = z.strictObject({
  reference: canonicalId,
  code: z.string(),
  expiresAt: z.iso.datetime(),
  purpose: z.literal('dialog'),
  parentOrigin: MessageBoxIntegrationOrigin,
});
export const MessageBoxDialogExchangeResponse = z.strictObject({
  bearer: z.string(),
  expiresAt: z.iso.datetime(),
  purpose: z.literal('dialog'),
  subjectId: canonicalId,
  scopeRevision: z.number().int().positive(),
});
export const MessageBoxDialogSnapshotResponse = z.strictObject({
  subjectId: canonicalId,
  scopeRevision: z.number().int().positive(),
  expiresAt: z.iso.datetime(),
  history: MessageBoxHistoryResponse,
  current: MessageBoxSessionStateResponse,
  targets: z.array(z.strictObject({ id: canonicalId, name: z.string() })),
  candidates: z.array(
    z.strictObject({
      conversationId: canonicalId,
      accountId: MessageBoxUuid,
      isOriginal: z.boolean(),
    }),
  ),
  requiresAck: z.boolean(),
});
export const MessageBoxDialogRevision = z
  .string()
  .regex(/^[1-9][0-9]{0,9}$/)
  .transform(Number);

export const MessageBoxDialogBindRequest = z.strictObject({
  conversationId: canonicalId,
  binding: MessageBoxContactBindingRequest,
});
export type MessageBoxDialogBindRequest = z.infer<typeof MessageBoxDialogBindRequest>;
export const MessageBoxDialogBindResponse = z.strictObject({
  status: z.enum(['bound', 'access_revoked']),
  subjectId: canonicalId,
  scopeRevision: z.number().int().positive(),
});

export const MessageBoxDialogTransferRequest = z.strictObject({
  subjectId: canonicalId,
  idempotencyKey: z.string().min(1).max(128),
  expectedVersion: z.number().int().nonnegative(),
  expectedAssignmentVersion: z.number().int().nonnegative(),
  expectedGeneration: z.number().int().nonnegative(),
  targetGroupId: canonicalId,
});
export type MessageBoxDialogTransferRequest = z.infer<typeof MessageBoxDialogTransferRequest>;
export const MessageBoxDialogTransferResponse = z.strictObject({
  status: z.enum(['transferred', 'access_revoked']),
  subjectId: canonicalId,
  scopeRevision: z.number().int().positive(),
});

const communityGroupJid = z
  .string()
  .max(128)
  .regex(/^[0-9]+(?:-[0-9]+)?@g\.us$/u)
  .endsWith('@g.us');
export const MessageBoxDialogCommunityOpenRequest = z
  .strictObject({
    accountId: canonicalSdkId,
    rootId: communityGroupJid,
    rootRevision: z.int().nonnegative(),
    childId: communityGroupJid,
  })
  .refine(({ rootId, childId }) => rootId !== childId);
export type MessageBoxDialogCommunityOpenRequest = z.infer<
  typeof MessageBoxDialogCommunityOpenRequest
>;
export const MessageBoxDialogCommunityOpenResponse = z.strictObject({
  status: z.literal('opened'),
  subjectId: canonicalId,
  conversationId: canonicalId,
  scopeRevision: z.int().positive(),
});
export type MessageBoxDialogCommunityOpenResponse = z.infer<
  typeof MessageBoxDialogCommunityOpenResponse
>;

export const MessageBoxDialogCurrentResponse = z.strictObject({
  purpose: z.literal('dialog'),
  subjectId: canonicalId,
  scopeRevision: z.number().int().positive(),
  expiresAt: z.iso.datetime(),
});
