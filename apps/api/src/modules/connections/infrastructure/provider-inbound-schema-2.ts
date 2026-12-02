// Frozen native c514894 transport values; Error.details is deliberately discarded.
import { z } from 'zod';
import { errorSchema } from './provider-inbound-schema-1.js';
import { identitySchema } from './provider-inbound-schema-1.js';
import { mediaSchema } from './provider-inbound-schema-1.js';
import { messageContentSchema } from './provider-inbound-schema-1.js';
export const externalMessageSchema = z
  .strictObject({
    external_conversation_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    external_message_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    identity: identitySchema,
    direction: z.enum(['inbound', 'outbound']),
    source: z.enum(['live', 'history']),
    occurred_at: z.iso
      .datetime({ offset: true })
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    text: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    documents: z.array(mediaSchema).readonly(),
    unsupported_type: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    idempotency_key: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    content: z.union([messageContentSchema, z.null()]).optional(),
    conversation_kind: z.enum(['direct', 'group', 'channel', 'unknown']).optional(),
    sender: z.union([identitySchema, z.null()]).optional(),
    conversation_title: z
      .union([
        z
          .string()
          .max(1024)
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
  })
  .readonly();
export const deliverySchema = z
  .strictObject({
    external_conversation_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    external_message_id: z.union([
      z
        .string()
        .min(1)
        .refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    idempotency_key: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    status: z.enum(['accepted', 'delivered', 'failed', 'unknown']),
    error: z.union([errorSchema, z.null()]),
  })
  .readonly();
export const transportStatusSchema = z
  .strictObject({
    state: z.enum([
      'waiting_network',
      'connecting',
      'connected',
      'reconnecting',
      'auth_required',
      'expired',
      'blocked',
      'error',
    ]),
    code: z
      .union([
        z.literal(null),
        z.literal('network_unavailable'),
        z.literal('provider_unavailable'),
        z.literal('authentication_required'),
        z.literal('session_expired'),
        z.literal('account_blocked'),
        z.literal('transport_error'),
      ])
      .optional(),
    retry_at: z
      .union([
        z.iso
          .datetime({ offset: true })
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
  })
  .readonly();
export const authFlowSchema = z
  .strictObject({
    state: z.enum(['waiting', 'expired', 'confirming', 'connected', 'disconnected', 'error']),
    qr_data: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    expires_at: z.union([
      z.iso
        .datetime({ offset: true })
        .refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    required_fields: z.array(z.enum(['api_id', 'api_hash', 'password', 'code'])).readonly(),
    error: z.union([errorSchema, z.null()]),
    first_connected_at: z
      .union([
        z.iso
          .datetime({ offset: true })
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
    transport: transportStatusSchema.optional(),
  })
  .readonly();
export const historyInfoSchema = z
  .strictObject({
    state: z.enum([
      'not_requested',
      'loading',
      'partial',
      'complete',
      'failed',
      'unsupported',
      'unknown',
    ]),
    limitation: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    error: z.union([errorSchema, z.null()]),
  })
  .readonly();
