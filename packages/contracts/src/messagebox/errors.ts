import { z } from 'zod';
import { MessageBoxCorrelationId } from './ids.js';

const noDetailsCode = z.enum([
  'AUTHENTICATION_REQUIRED',
  'SESSION_UNAVAILABLE',
  'csrf_invalid',
  'ACCESS_DENIED',
  'RESOURCE_UNAVAILABLE',
  'CURSOR_EXPIRED',
  'SCOPE_CHANGED',
  'VERSION_CONFLICT',
  'OWNERSHIP_CHANGED',
  'CLAIM_GROUP_REQUIRED',
  'ALREADY_OWNED',
  'ASSIGNMENT_CONFLICT',
  'GENERATION_CONFLICT',
  'DIALOG_ARCHIVED',
  'VERSION_EXHAUSTED',
  'INVALID_READ_REQUEST',
  'IDEMPOTENCY_CONFLICT',
  'COMMAND_OUTCOME_UNKNOWN',
  'TRANSACTION_BUSY',
  'LAUNCH_UNAVAILABLE',
  'INTERNAL_ERROR',
  'CONSENT_SUPERSEDED',
  'CHANNEL_CHOICE_REQUIRED',
  'ALREADY_BOUND',
  'INVALID_INCLUDE_CALLS',
]);

export const MessageBoxErrorCode = z.enum([
  ...noDetailsCode.options,
  'VALIDATION_FAILED',
  'RATE_LIMITED',
  'DEPENDENCY_UNAVAILABLE',
]);
export type MessageBoxErrorCode = z.infer<typeof MessageBoxErrorCode>;

const errorBase = {
  message: z.string().min(1),
  correlationId: MessageBoxCorrelationId,
};
const validationDetails = z.strictObject({
  issues: z
    .array(
      z.strictObject({
        field: z
          .string()
          .min(1)
          .max(128)
          .regex(/^[A-Za-z_][A-Za-z0-9_.]*$/),
        reason: z.enum(['required', 'invalid', 'out_of_range']),
      }),
    )
    .max(100),
});
const retryDetails = z.strictObject({ retryAfterSeconds: z.int().nonnegative() });

export const MessageBoxApiError = z.strictObject({
  error: z.discriminatedUnion('code', [
    z.strictObject({ ...errorBase, code: noDetailsCode }),
    z.strictObject({
      ...errorBase,
      code: z.literal('VALIDATION_FAILED'),
      details: validationDetails.optional(),
    }),
    z.strictObject({
      ...errorBase,
      code: z.enum(['RATE_LIMITED', 'DEPENDENCY_UNAVAILABLE']),
      details: retryDetails.optional(),
    }),
  ]),
});
export type MessageBoxApiError = z.infer<typeof MessageBoxApiError>;

// The compatibility adapter owns legacy codes and safe message production.
export const MessageBoxLegacyApiError = z.strictObject({
  code: z.string().min(1),
  message: z.string(),
  retryable: z.boolean(),
  details: z.strictObject({}),
});
export type MessageBoxLegacyApiError = z.infer<typeof MessageBoxLegacyApiError>;
