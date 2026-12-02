import type { PrivateAttachmentBytes } from '../domain/attachments.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  AttachmentAvailabilityMetadata,
  AttachmentProvenance,
} from '../domain/attachment-availability.js';
export interface AttachmentAvailabilityTarget {
  readonly id: string;
  readonly subjectId: string;
  readonly messageId: string;
  readonly generation: number;
}
export interface InitializeAttachmentAvailability {
  readonly target: AttachmentAvailabilityTarget;
  readonly provenance: AttachmentProvenance;
  readonly unsupported: boolean;
}
export interface CompleteAttachmentAvailability {
  readonly target: AttachmentAvailabilityTarget;
  readonly jobId: string;
  readonly storageKey: string;
  readonly bytes: Uint8Array;
}
/** Trusted owning workflow participant, never a browser authorization boundary.
 * Caller passes genuine current message authorization and revalidates after I/O before commit.
 * Pending descriptor/job identity is committed before any provider ACK by its owning workflow. */
export abstract class AttachmentAvailabilityFacade {
  abstract read(
    scope: TransactionScope,
    target: AttachmentAvailabilityTarget,
  ): Promise<PrivateAttachmentBytes>;
  abstract initialize(
    scope: TransactionScope,
    input: InitializeAttachmentAvailability,
  ): Promise<AttachmentAvailabilityMetadata>;
  abstract prepareContent(
    scope: TransactionScope,
    input: CompleteAttachmentAvailability,
  ): Promise<AttachmentAvailabilityMetadata>;
  abstract complete(
    scope: TransactionScope,
    input: CompleteAttachmentAvailability,
  ): Promise<AttachmentAvailabilityMetadata>;
  abstract fail(
    scope: TransactionScope,
    input: Readonly<{
      target: AttachmentAvailabilityTarget;
      jobId: string;
      retryAt: string | null;
    }>,
  ): Promise<AttachmentAvailabilityMetadata>;
  abstract describe(
    scope: TransactionScope,
    target: AttachmentAvailabilityTarget,
  ): Promise<AttachmentAvailabilityMetadata>;
}

/** Trusted lifecycle participant; requires tenant X and subject X fences. */
export abstract class AttachmentAvailabilityRecovery {
  abstract invalidate(scope: TransactionScope, subjectId: string): Promise<number>;
  abstract recover(scope: TransactionScope, subjectId: string): Promise<number>;
}
