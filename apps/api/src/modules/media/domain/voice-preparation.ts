import type { UploadOwner } from './attachments.js';
import { DomainError } from '#shared/domain/domain-error';
import type { VoiceProvider } from './voice-recording.js';

export type VoicePreparationState = 'preparing' | 'prepared' | 'failed' | 'cancelled';
export interface VoicePreparationContext extends UploadOwner {
  readonly accountId: string;
  readonly conversationId: string;
  readonly accountGeneration: number;
  readonly provider: VoiceProvider;
  readonly authBindingHash: string;
  readonly authorityStamp: string;
}
export interface VoicePreparationAttempt {
  readonly attempt: number;
  readonly state: VoicePreparationState;
  readonly uploadId: string | null;
  readonly normalizedSha256: string | null;
  readonly normalizedBytes: number | null;
  readonly durationMs: number | null;
}
export interface VoicePreparationRecord extends VoicePreparationContext {
  readonly id: string;
  readonly key: string;
  readonly contextHash: string;
  readonly inputSha256: string;
  readonly inputBytes: number;
  readonly uploadKey: string;
  readonly uploadId: string | null;
  readonly normalizedSha256: string | null;
  readonly normalizedBytes: number | null;
  readonly durationMs: number | null;
  readonly state: VoicePreparationState;
  readonly attempt: number;
  readonly provenance: readonly VoicePreparationAttempt[];
}
export class VoicePreparationConflictError extends DomainError {
  readonly code = 'IDEMPOTENCY_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Voice preparation conflicts with its recorded context.');
  }
}
export function voiceAttempt(row: VoicePreparationRecord): VoicePreparationAttempt {
  return {
    attempt: row.attempt,
    state: row.state,
    uploadId: row.uploadId,
    normalizedSha256: row.normalizedSha256,
    normalizedBytes: row.normalizedBytes,
    durationMs: row.durationMs,
  };
}
