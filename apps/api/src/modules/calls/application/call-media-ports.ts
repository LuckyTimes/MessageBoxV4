import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CallRecord, CallOwner } from '../domain/call-control.js';
import type {
  CallMediaCapability,
  CallMediaState,
  CallMediaTarget,
  CallMediaTransportLease,
  CallMediaWrite,
  CurrentCallMedia,
} from '../domain/call-media.js';
import type { CallCommand } from './call-control-ports.js';

type CallMediaContext = Readonly<
  Omit<CallCommand, 'action' | 'expected_revision' | 'idempotency_key' | 'muted' | 'call_id'> & {
    call_id: string;
  }
>;

// Identity and transport fields come from the server admission, not the control DTO.
export type CallMediaAccess = Readonly<{
  proof: unknown;
  tenantId: string;
  actorId: string;
  authKind: CallOwner['authKind'];
  loginSessionHash: string;
  origin: string;
  transportEpoch?: string;
  signal?: AbortSignal;
  revalidateMutation?: (scope: TransactionScope) => Promise<void>;
  context: CallMediaContext;
  authorizeDialog?: (
    scope: TransactionScope,
    input: Readonly<{
      call: CallRecord;
      readPlan: unknown;
    }>,
  ) => Promise<void>;
}>;

export type CallMediaAdmission = (
  scope: TransactionScope,
  current: CurrentCallMedia,
) => Promise<void>;
export type CallMediaUpgradePreparation = (
  scope: TransactionScope,
  current: CurrentCallMedia,
  digest: string,
) => Promise<(lease: CallMediaTransportLease) => void>;

export type CallMediaLeaseConfirmation = (
  scope: TransactionScope,
  current: CurrentCallMedia,
  lease: CallMediaTransportLease,
) => Promise<number>;

export abstract class CallMediaTransportAuthority {
  /** Check service admission for this exact retired target under the owning fence. */
  abstract verifyCleanup(
    scope: TransactionScope,
    target: CallMediaTarget,
    serviceAdmission: unknown,
  ): Promise<boolean>;
  /** Revalidate the admitted session and read current origin, epoch and media capability under the same scope. */
  abstract current(
    scope: TransactionScope,
    access: CallMediaAccess,
  ): Promise<CallMediaCapability | null>;
}

export abstract class CallMediaStore {
  abstract find(scope: TransactionScope, target: CallMediaTarget): Promise<CallMediaState | null>;
  /** Atomically compare the exact target's state and deadline at the write. Retain closed states until the epoch retires. */
  abstract compareAndSet(scope: TransactionScope, write: CallMediaWrite): Promise<boolean>;
}
