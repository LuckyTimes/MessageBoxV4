import type { TransactionScope } from '#platform/database/transaction-scope';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CallSessions } from './call-iframe-context.js';
import type { CallMediaHeaders } from './call-media-cabinet.js';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';
import type {
  MessageBoxCallDirectionalAvailability,
  MessageBoxCallListRequest,
} from '@app/contracts';
import {
  boundedCall,
  queryLocks,
  CallExecutionDependencies,
  type CallAvailabilityObservation,
  type CallAvailabilitySelection,
  type CallListContext,
  type AvailabilityPlan,
  type ObservedContext,
  type CallAvailabilitySource,
  type CurrentCallAuthority,
} from './call-control-ports.js';
import {
  sameCallOwner,
  currentCallRoute,
  isMyCall,
  terminalCall,
  CallDeniedError,
  type CallRecord,
} from '../domain/call-control.js';

export type CallViews = Readonly<{
  records: readonly Readonly<{ call: CallRecord; mine: boolean }>[];
  incoming?: Readonly<{ provider: CallRecord['provider']; canClaim: boolean }>;
}>;
type AccountCalls = Readonly<{
  accountId: string;
  controlsAvailable: boolean;
  calls: readonly CallRecord[];
  availability?: MessageBoxCallDirectionalAvailability;
  views?: CallViews;
}>;
@Injectable()
export class CallQuery {
  constructor(
    private readonly sessions: CallSessions,
    private readonly transactions: TransactionRunner,
    private readonly dependencies: CallExecutionDependencies,
  ) {}

  async execute(
    headers: CallMediaHeaders,
    input: MessageBoxCallListRequest,
  ): Promise<readonly AccountCalls[]> {
    const request = Object.freeze({ ...headers });
    const contexts = input.contexts.map((context) => Object.freeze({ ...context }));
    const planned = [];
    for (const context of contexts) {
      const plan =
        context.include_directional_availability || context.include_call_views
          ? await this.read(request, context, (scope, authority) =>
              this.planAvailability(scope, context, authority),
            )
          : undefined;
      planned.push({ context, plan });
    }

    // Bound the whole page of native reads. No transaction or authority lock crosses this await.
    const signal = AbortSignal.timeout(2000);
    const observed = await Promise.all(
      planned.map(async ({ context, plan }) => ({
        context,
        plan,
        observation: await observeAvailability(plan?.source, signal),
      })),
    );
    const result = [];
    for (const item of observed) {
      result.push(
        await this.read(request, item.context, (scope, authority) =>
          this.project(scope, authority, item),
        ),
      );
    }
    return Object.freeze(result);
  }

  private async read<Result>(
    request: CallMediaHeaders,
    context: CallListContext,
    project: (scope: TransactionScope, authority: CurrentCallAuthority) => Promise<Result>,
  ): Promise<Result> {
    return this.sessions.run(request, true, (session) =>
      this.transactions.run(
        {
          admission: session.proof,
          operationId: randomUUID(),
          dbOnlyAttempts: 1,
          locks: queryLocks(session.tenantId, context),
        },
        async (scope) => {
          await session.revalidateMutation?.(scope);
          const authority = await this.dependencies.ports.authority.require(scope, session.proof, {
            command: context,
            ...(await session.current(scope, context.subject_id)),
            purpose: 'query',
          });
          return project(scope, authority);
        },
      ),
    );
  }

  private async planAvailability(
    scope: TransactionScope,
    context: CallListContext,
    authority: CurrentCallAuthority,
    rows?: readonly CallRecord[],
  ): Promise<AvailabilityPlan> {
    const { owner, provider } = authority;
    if (authority.nativeDisconnected === true)
      return { owner, provider, peerId: undefined, source: undefined };
    const native = authority.reader
      ? pinnedPeer(
          context,
          authority,
          rows ?? (await this.dependencies.ports.store.list(scope, context)),
        )
      : undefined;
    const peerId = authority.reader
      ? authority.reader.peer.externalId
      : (await authority.callPeer?.())?.externalId;
    if (!peerId || (native && native.externalId !== peerId)) throw new CallDeniedError();
    const source = await this.openAvailability(scope, {
      accountId: context.account_id,
      includeViews: context.include_call_views === true,
      native,
      peerId,
      owner,
      provider,
    });
    return { owner, provider, peerId, source };
  }

  private async openAvailability(
    scope: TransactionScope,
    selection: CallAvailabilitySelection,
  ): Promise<CallAvailabilitySource | undefined> {
    const signal = AbortSignal.timeout(2000);
    try {
      return await this.dependencies.ports.provider.openAvailability?.(scope, selection, signal);
    } catch (error) {
      if (!isConnectorUnavailable(error, signal)) throw error;
      return undefined;
    }
  }

  private async project(
    scope: TransactionScope,
    authority: CurrentCallAuthority,
    { context, plan, observation }: ObservedContext,
  ): Promise<AccountCalls> {
    const store = this.dependencies.ports.store;
    const rows = await store.list(scope, context);
    const listing = ownedCalls(context, authority, rows);
    if (!plan) return listing;
    const current = await this.planAvailability(scope, context, authority, rows);
    const verified = verifyObservation(plan, current, observation);
    const visible = current.peerId
      ? rows.filter(
          (row) =>
            matchesRoute(row, authority, context) && row.native?.externalId === current.peerId,
        )
      : listing.calls;
    const projection = context.include_call_views
      ? { ...listing, views: this.views(authority, verified, visible) }
      : listing;
    if (!context.include_directional_availability) return projection;
    const busy =
      verified !== undefined && (verified.isBusy || (await store.busy(scope, context.account_id)));
    return { ...projection, availability: directionalAvailability(verified, busy) };
  }

  private views(
    authority: CurrentCallAuthority,
    observation: CallAvailabilityObservation | undefined,
    rows: readonly CallRecord[],
  ): CallViews {
    const now = this.dependencies.ports.clock.now();
    const records = rows.map((call) => ({ call, mine: isMyCall(call, authority.owner, now) }));
    const candidate = observation?.ringing;
    if (!candidate || rows.some((row) => row.providerCallId === candidate.providerCallId))
      return { records };
    const canClaim = candidate.unowned && (authority.reader?.sendAllowed ?? true);
    return { records: records.slice(0, 99), incoming: { provider: authority.provider, canClaim } };
  }
}

function verifyObservation(
  before: AvailabilityPlan,
  current: AvailabilityPlan,
  observation: CallAvailabilityObservation | undefined,
): CallAvailabilityObservation | undefined {
  if (!sameCallOwner(before.owner, current.owner) || before.provider !== current.provider)
    throw new CallDeniedError();
  if (current.peerId === undefined) return undefined;
  if (current.peerId !== before.peerId) throw new CallDeniedError();
  return current.source && current.source.routeKey === before.source?.routeKey
    ? observation
    : undefined;
}

function isConnectorUnavailable(error: unknown, signal: AbortSignal): boolean {
  return (
    (signal.aborted && error === signal.reason) ||
    (error instanceof DomainError &&
      (error.kind === 'unavailable' || error.code === 'UNSUPPORTED_CALL'))
  );
}

async function observeAvailability(
  source: CallAvailabilitySource | undefined,
  signal: AbortSignal,
): Promise<CallAvailabilityObservation | undefined> {
  if (!source || signal.aborted) return undefined;
  try {
    return await boundedCall(source.read(signal), signal);
  } catch (error) {
    if (!isConnectorUnavailable(error, signal)) throw error;
    return undefined;
  }
}

type DirectionAvailability = MessageBoxCallDirectionalAvailability['incoming'];

function confirmedDirection(
  support: boolean | null,
  blocked: 'busy' | 'no_incoming_call' | null,
): DirectionAvailability {
  const reason = support === null ? 'unknown' : support ? blocked : 'unsupported';
  return { support, readiness: 'ready', can_acquire: reason === null, reason };
}

function directionalAvailability(
  observation: CallAvailabilityObservation | undefined,
  busy: boolean,
): MessageBoxCallDirectionalAvailability {
  if (!observation) {
    const unavailable: DirectionAvailability = {
      support: null,
      readiness: 'unavailable',
      can_acquire: false,
      reason: 'unavailable',
    };
    return { incoming: unavailable, outgoing: unavailable };
  }
  return {
    incoming: confirmedDirection(
      observation.incoming,
      busy ? 'busy' : observation.hasIncoming ? null : 'no_incoming_call',
    ),
    outgoing: confirmedDirection(observation.outgoing, busy ? 'busy' : null),
  };
}

function matchesRoute(row: CallRecord, actor: CurrentCallAuthority, context: CallListContext) {
  return row.provider === actor.provider && currentCallRoute(row, actor.owner, context);
}

// A prior reservation additionally pins the native account and connector selection.
function pinnedPeer(
  context: CallListContext,
  authority: CurrentCallAuthority,
  rows: readonly CallRecord[],
) {
  const match = rows.find((row) => row.native && matchesRoute(row, authority, context));
  return match?.native;
}

function ownedCalls(
  context: CallListContext,
  authority: CurrentCallAuthority,
  rows: readonly CallRecord[],
): AccountCalls {
  const accountId = context.account_id;
  if (authority.reader) return { accountId, controlsAvailable: false, calls: [] };
  const calls = rows.filter(
    (row) => matchesRoute(row, authority, context) && sameCallOwner(row.owner, authority.owner),
  );
  if (authority.nativeDisconnected !== true)
    return Object.freeze({ accountId, controlsAvailable: true, calls });

  // A native reservation was bound to this direct route before the connection was lost.
  const liveCalls = calls.filter(
    (call) => call.provider === 'max' && call.native !== undefined && !terminalCall(call),
  );
  if (liveCalls.length === 0) throw new CallDeniedError();
  return Object.freeze({
    accountId: context.account_id,
    controlsAvailable: false,
    calls: liveCalls.map((call): CallRecord => ({ ...call, state: 'unknown' })),
  });
}
