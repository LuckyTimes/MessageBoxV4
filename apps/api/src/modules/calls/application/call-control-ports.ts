import type { SendEligibilityFacade } from '#modules/access';
import { DomainError } from '#shared/domain/domain-error';
import type { ChannelConsentFacade, DirectCallPeer } from '#modules/messaging';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type { MessageBoxCallControlRequest, MessageBoxCallListRequest } from '@app/contracts';
import { CallDeniedError, CallUnavailableError } from '../domain/call-control.js';
import type {
  CallRecord,
  CallOwner,
  CallEvidence,
  CallTransition,
} from '../domain/call-control.js';

export type CallListContext = MessageBoxCallListRequest['contexts'][number];
export type AvailabilityPlan = Readonly<{
  owner: CurrentCallAuthority['owner'];
  provider: CurrentCallAuthority['provider'];
  peerId: string | undefined;
  source: CallAvailabilitySource | undefined;
}>;
export type ObservedContext = Readonly<{
  context: CallListContext;
  plan: AvailabilityPlan | undefined;
  observation: CallAvailabilityObservation | undefined;
}>;
export type CallCommand = MessageBoxCallControlRequest;
export type CallAuthorityRequest = Readonly<{
  loginSessionHash: string;
  authKind?: CallOwner['authKind'];
}> &
  (
    | Readonly<{ command: CallCommand; purpose?: undefined }>
    | Readonly<{ command: MessageBoxCallListRequest['contexts'][number]; purpose: 'query' }>
  );
export interface CurrentCallAuthority {
  readonly owner: CallOwner;
  readonly provider: CallRecord['provider'];
  readonly readPlan?: unknown;
  readonly confirmBound?: (() => Promise<void>) | undefined;
  readonly nativeDisconnected?: boolean;
  readonly reader?: Readonly<{ sendAllowed: boolean; peer: DirectCallPeer }> | undefined;
  readonly callPeer?: (
    observed?: Readonly<{ tenantId: string; accountId: string; externalId: string }>,
  ) => Promise<DirectCallPeer>;
}
export abstract class CallAuthority {
  abstract require(
    scope: TransactionScope,
    proof: unknown,
    input: CallAuthorityRequest,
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
export type BoundCallDispatch = Pick<CallProvider, 'control' | 'reconcile'>;

export type CallAvailabilitySelection = Readonly<{
  accountId: string;
  peerId: string;
  includeViews: boolean;
  native: CallRecord['native'];
  owner: CallOwner;
  provider: CallRecord['provider'];
}>;
export type CallAvailabilityObservation = Readonly<{
  incoming: boolean | null;
  outgoing: boolean | null;
  hasIncoming: boolean;
  ringing?: Readonly<{ providerCallId: string; unowned: boolean }> | undefined;
  isBusy: boolean;
}>;
export interface CallAvailabilitySource {
  readonly routeKey: string;
  read(signal: AbortSignal): Promise<CallAvailabilityObservation>;
}

export abstract class CallProvider {
  /** Bind the current route in scope. Read native availability only after the transaction ends. */
  openAvailability?(
    scope: TransactionScope,
    selection: CallAvailabilitySelection,
    signal: AbortSignal,
  ): Promise<CallAvailabilitySource>;
  reserve?(
    scope: TransactionScope,
    record: CallRecord,
    input: Readonly<{ authority: CurrentCallAuthority; key: string }>,
    signal: AbortSignal,
  ): Promise<CallRecord>;
  bind?(
    scope: TransactionScope,
    record: CallRecord,
    signal: AbortSignal,
  ): Promise<BoundCallDispatch>;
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
  abstract require(record: CallRecord, owner: CallOwner, scope: TransactionScope): Promise<boolean>;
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
  abstract list(scope: TransactionScope, context: CallListContext): Promise<readonly CallRecord[]>;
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

export function queryLocks(
  tenantId: string,
  context: Readonly<{ account_id: string; subject_id: string }>,
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: context.account_id,
      mode: 'exclusive',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: context.subject_id,
      mode: 'exclusive',
    },
  ];
}

export function callLocks(tenantId: string, actorId: string, command: CallCommand): LockPlan {
  return [
    ...queryLocks(tenantId, command),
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

export function dbOnlyCallAction(action: CallCommand['action'], native: boolean): boolean {
  if (action === 'cancel') return !native;
  return action === 'prepare' || action === 'renew' || action === 'resume' || action === 'claim';
}

function requireDirectObservation(
  context: CallProviderContext,
  observed: CallProviderObservation,
): void {
  if (
    Object.keys(context).some(
      (key) => Reflect.get(context, key) !== Reflect.get(observed.context, key),
    ) ||
    observed.chatKind !== 'direct' ||
    observed.support !== true ||
    !observed.connected
  )
    throw new CallUnavailableError();
}

export async function observeDirectCall(
  provider: CallProvider,
  record: CallRecord,
): Promise<CallProviderObservation> {
  const context = Object.freeze({
    tenantId: record.tenantId,
    accountId: record.accountId,
    conversationId: record.conversationId,
    provider: record.provider,
    direction: record.direction,
    accountGeneration: record.owner.accountGeneration,
  });
  const signal = AbortSignal.timeout(2000);
  const observed = await boundedCall(provider.observe(context, signal), signal);
  requireDirectObservation(context, observed);
  return observed;
}

export async function requirePinnedCallPeer(
  authority: CurrentCallAuthority,
  call: CallRecord,
): Promise<void> {
  if (call.native === undefined) return;
  if (authority.callPeer === undefined) throw new CallDeniedError();
  const peer = await authority.callPeer(
    call.direction === 'incoming'
      ? { tenantId: call.tenantId, accountId: call.accountId, externalId: call.native.externalId }
      : undefined,
  );
  if (peer.externalId !== call.native.externalId) throw new CallDeniedError();
}

export function isViewQuery(input: CallAuthorityRequest): boolean {
  if (input.purpose !== 'query') return false;
  const { command } = input;
  return command.include_call_views === true && !command.include_directional_availability;
}

type Selection = Parameters<ChannelConsentFacade['requireCurrent']>[2];

export function currentSelection(command: CallAuthorityRequest['command']): Selection {
  return {
    subjectId: command.subject_id,
    conversationId: command.conversation_id,
    accountId: command.account_id,
    expectedSessionId: command.session_id,
    expectedAssignmentVersion: command.expected_assignment_version,
    expectedGeneration: command.dialog_generation,
    ...(command.consent_id === undefined ? {} : { consentId: command.consent_id }),
    ...(command.consent_version === undefined ? {} : { consentVersion: command.consent_version }),
  };
}

// A viewer has passed the current subject ACL. Only the original channel gate may
// promote this query to the existing owner projection, including transfer consent.
export async function callReader(
  scope: TransactionScope,
  context: object,
  ports: Readonly<{ channels: ChannelConsentFacade; eligibility: SendEligibilityFacade }>,
  input: Readonly<{ selection: Selection; responsible: boolean; reference: object }>,
): Promise<CurrentCallAuthority['reader']> {
  const { selection, responsible } = input;
  if (responsible) {
    try {
      await ports.channels.requireCurrent(scope, context, selection);
      return undefined;
    } catch (error) {
      if (
        !(error instanceof DomainError) ||
        !['RESOURCE_UNAVAILABLE', 'CHANNEL_CHOICE_REQUIRED', 'CONSENT_SUPERSEDED'].includes(
          error.code,
        )
      )
        throw error;
    }
  }
  const peer = await ports.channels.requireCallReadTarget(scope, input.reference, selection);
  const eligible = await ports.eligibility.candidates(scope, context, {
    accountIds: [selection.accountId],
  });
  return { peer, sendAllowed: eligible.accountIds.includes(selection.accountId) };
}
