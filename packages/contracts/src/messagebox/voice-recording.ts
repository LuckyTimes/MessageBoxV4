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
const voiceQueryVersion = z
  .string()
  .regex(/^(0|[1-9][0-9]{0,15})$/u)
  .transform(Number)
  .pipe(z.int().nonnegative());
export const VoiceRecordingReadQuery = z.strictObject({
  session_id: VoiceRecordingCancelRequest.shape.session_id,
  dialog_generation: voiceQueryVersion,
  assignment_version: voiceQueryVersion,
});
export const VoiceRecordingOriginalKeyHeader = z.string().regex(/^[A-Za-z0-9_-]{48}$/u);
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
