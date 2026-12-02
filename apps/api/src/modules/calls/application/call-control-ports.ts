import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type { MessageBoxCallControlRequest } from '@app/contracts';
import { CallUnavailableError } from '../domain/call-control.js';
import type {
  CallRecord,
  CallOwner,
  CallEvidence,
  CallTransition,
} from '../domain/call-control.js';

export type CallCommand = MessageBoxCallControlRequest;
export interface CurrentCallAuthority {
  readonly owner: CallOwner;
  readonly provider: CallRecord['provider'];
}
export abstract class CallAuthority {
  abstract require(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: CallCommand;
      loginSessionHash: string;
    }>,
  ): Promise<CurrentCallAuthority>;
}
export interface CallProviderContext {
  readonly tenantId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly accountGeneration: number;
  readonly provider: CallRecord['provider'];
  readonly direction: CallRecord['direction'];
}
export interface CallProviderObservation {
  readonly context: CallProviderContext;
  readonly chatKind: 'direct' | 'group' | 'channel' | 'unknown';
  readonly support: boolean | null;
  readonly connected: boolean;
  readonly incomingCall?: Readonly<{ providerCallId: string; sequence: number }>;
}
export abstract class CallProvider {
  abstract observe(
    context: CallProviderContext,
    signal: AbortSignal,
  ): Promise<CallProviderObservation>;
  abstract control(
    input: Readonly<{
      record: CallRecord;
      effect: NonNullable<CallTransition['effect']>;
      effectId: string;
    }>,
    signal: AbortSignal,
  ): Promise<CallEvidence>;
  abstract reconcile(record: CallRecord, signal: AbortSignal): Promise<CallEvidence>;
}
export abstract class CallMediaReadiness {
  /** Current server-side media/session proof; request booleans are never accepted. */
  abstract require(
    record: CallRecord,
    owner: CallOwner,
    scope: TransactionScope,
  ): Promise<boolean>;
}
export interface CallCommandReceipt {
  readonly fingerprint: string;
  readonly callId: string;
}
export abstract class CallStore {
  abstract find(scope: TransactionScope, id: string): Promise<CallRecord | null>;
  abstract busy(scope: TransactionScope, accountId: string): Promise<boolean>;
  abstract save(scope: TransactionScope, record: CallRecord): Promise<void>;
  abstract receipt(
    scope: TransactionScope,
    actorId: string,
    key: string,
  ): Promise<CallCommandReceipt | null>;
  abstract accept(
    scope: TransactionScope,
    input: Readonly<{
      actorId: string;
      key: string;
      fingerprint: string;
      callId: string;
    }>,
  ): Promise<void>;
  abstract list(scope: TransactionScope, accountId: string): Promise<readonly CallRecord[]>;
}
export abstract class CallClock {
  abstract now(): number;
}
export interface CallExecutionPorts {
  readonly authority: CallAuthority;
  readonly provider: CallProvider;
  readonly media: CallMediaReadiness;
  readonly store: CallStore;
  readonly clock: CallClock;
}
export abstract class CallExecutionDependencies {
  abstract readonly ports: CallExecutionPorts;
}

export function callLocks(tenantId: string, actorId: string, command: CallCommand): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: command.account_id,
      mode: 'exclusive',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: command.subject_id,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'calls-command',
      tenantId,
      resourceId: actorId + ':' + command.idempotency_key,
      mode: 'exclusive',
    },
  ];
}

export async function boundedCall<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw new CallUnavailableError();
  let cancel = (): void => undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    cancel = (): void => {
      reject(new CallUnavailableError());
    };
    signal.addEventListener('abort', cancel, { once: true });
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}
