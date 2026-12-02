import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
export const VoiceRecordingParams = z.strictObject({
  subjectId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  conversationId: MessageBoxUuid,
});
export const VoiceRecordingCancelRequest = z.strictObject({
  key: MessageBoxUuid,
  session_id: MessageBoxUuid,
  dialog_generation: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  assignment_version: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});
export type VoiceRecordingCancelRequest = z.infer<typeof VoiceRecordingCancelRequest>;
export const VoiceRecordingResponse = z.strictObject({
  id: MessageBoxUuid,
  key: MessageBoxUuid,
  upload_id: MessageBoxUuid.nullable(),
  state: z.enum(['preparing', 'prepared', 'failed', 'cancelled']),
  input_sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  normalized_sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/u)
    .nullable(),
  bytes: z.int().positive().nullable(),
  duration_ms: z.int().min(1).max(600000).nullable(),
  attempt: z.int().positive(),
});
export type VoiceRecordingResponse = z.infer<typeof VoiceRecordingResponse>;
