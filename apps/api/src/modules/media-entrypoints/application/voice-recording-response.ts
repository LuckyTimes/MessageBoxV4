import { VoiceRecordingResponse } from '@app/contracts';
import type { VoicePreparationRecord } from '#modules/media';

export function voiceRecordingResponse(row: VoicePreparationRecord): VoiceRecordingResponse {
  return VoiceRecordingResponse.parse({
    id: row.id,
    key: row.key,
    upload_id: row.uploadId,
    state: row.state,
    input_sha256: row.inputSha256,
    normalized_sha256: row.normalizedSha256,
    bytes: row.normalizedBytes,
    duration_ms: row.durationMs,
    attempt: row.attempt,
  });
}
