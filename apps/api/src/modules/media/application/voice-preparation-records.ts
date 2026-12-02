import type { TransactionScope } from '#platform/database/transaction-scope';
import type { UploadOwner } from '../domain/attachments.js';
import type { VoicePreparationRecord } from '../domain/voice-preparation.js';

export abstract class VoicePreparationRecords {
  abstract findKey(
    scope: TransactionScope,
    owner: UploadOwner,
    key: string,
  ): Promise<VoicePreparationRecord | null>;
  abstract findUpload(
    scope: TransactionScope,
    owner: UploadOwner,
    id: string,
  ): Promise<VoicePreparationRecord | null>;
  abstract insert(scope: TransactionScope, row: VoicePreparationRecord): Promise<void>;
  abstract replace(
    scope: TransactionScope,
    previous: VoicePreparationRecord,
    next: VoicePreparationRecord,
  ): Promise<void>;
  /** Trusted tenant X/subject X recovery; never a browser permission. */
  abstract abandon(scope: TransactionScope, subjectId: string): Promise<number>;
}
