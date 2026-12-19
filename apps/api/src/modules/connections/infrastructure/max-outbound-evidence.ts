import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { BackendSendResult } from '../domain/provider-outbound.js';
import type { MaxSendRequest } from './max-adapter-adapter.js';

const maxId = z.string().regex(/^(?:0|-?[1-9][0-9]{0,21})$/u);
const opaque = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const counter = z.int().nonnegative();
const account = {
  tenantId: z.uuid(),
  accountId: z.uuid(),
  nativeAccountId: opaque,
  nativeIdentityFingerprint: digest,
  accountGeneration: counter,
};
export const maxOriginSchema = z.strictObject({
  ...account,
  conversationId: z.uuid(),
  messageId: z.uuid(),
  attemptId: z.uuid(),
  providerKey: z.uuid(),
  payloadFingerprint: digest,
  nativeTargetFingerprint: digest,
  nativeTarget: z.strictObject({
    externalConversationId: maxId,
    externalPeerId: maxId,
    chatKind: z.enum(['direct', 'group', 'channel']),
  }),
});

const noInitiation = z.strictObject({
  origin: maxOriginSchema,
  runtimeEpoch: opaque,
  dispatchAdmissionId: z.uuid(),
  reason: z.enum(['network_unavailable', 'media_upload_unavailable']),
});

export function maxNoInitiation(
  raw: unknown,
  request: MaxSendRequest,
): BackendSendResult | undefined {
  const parsed = noInitiation.safeParse(raw);
  if (!parsed.success) return undefined;
  const receipt = parsed.data;
  if (
    !isDeepStrictEqual(receipt.origin, request.origin) ||
    receipt.dispatchAdmissionId !== request.dispatchAdmissionId ||
    receipt.runtimeEpoch !== request.expectedRuntimeEpoch.split(':')[1]
  )
    return undefined;
  const origin = request.origin;
  return {
    kind: 'proven_not_accepted',
    providerKey: origin.providerKey,
    reason: 'transient',
    evidence: {
      phase: 'before_native_message_initiation',
      dispatchAdmissionId: request.dispatchAdmissionId,
      providerKey: origin.providerKey,
      attemptId: origin.attemptId,
      payloadFingerprint: origin.payloadFingerprint,
      nativeTargetFingerprint: origin.nativeTargetFingerprint,
      nativeIdentityFingerprint: origin.nativeIdentityFingerprint,
      accountGeneration: origin.accountGeneration,
      runtimeEpoch: request.expectedRuntimeEpoch,
      sourceBranch: 'max.outbound.v1.' + receipt.reason,
    },
  };
}
