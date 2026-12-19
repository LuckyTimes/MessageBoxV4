import type { CheckedAccessReadPlan } from '#modules/access';
import { DomainError } from '#shared/domain/domain-error';
import { Injectable } from '@nestjs/common';
import {
  NativeCallConnector,
  type AccountCallConnector,
  type NativeCallOwner,
  type NativePersonalCall,
} from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { MessageBoxUuid } from '@app/contracts';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  CallProvider,
  type BoundCallDispatch,
  type CallAvailabilitySelection,
  type CallAvailabilitySource,
  type CurrentCallAuthority,
} from '../application/call-control-ports.js';
import {
  CallDeniedError,
  CallUnavailableError,
  type CallEvidence,
  type CallRecord,
} from '../domain/call-control.js';

const nativeReply = z.object({
  call: z.object({
    id: MessageBoxUuid,
    account_id: MessageBoxUuid,
    external_conversation_id: z.string().min(1).max(1024),
    direction: z.enum(['inbound', 'outbound']),
    state: z.enum(['prepared', 'ringing', 'connecting', 'active', 'ended', 'failed']),
    generation: z.string().min(1).max(128),
    revision: z.number().int().positive(),
    media_ready: z.boolean(),
  }),
});

export function nativeDirection(call: CallRecord): NativePersonalCall['direction'] {
  return call.direction === 'incoming' ? 'inbound' : 'outbound';
}

export function nativeOwner(route: AccountCallConnector, record: CallRecord): NativeCallOwner {
  return {
    company_id: route.companyId,
    operator_id: record.owner.actorId,
    session_hash: record.owner.loginSessionHash,
  };
}

export function requireNativeIdentity(
  record: CallRecord,
  route: AccountCallConnector,
  call: NativePersonalCall,
): void {
  if (
    call.id !== record.providerCallId ||
    call.account_id !== record.native?.accountId ||
    call.external_conversation_id !== record.native.externalId ||
    call.direction !== nativeDirection(record) ||
    call.generation !== record.native.generation ||
    route.selectionVersion !== record.native.selectionVersion
  )
    throw new CallDeniedError();
}

export async function selectedCallRoute(
  connector: NativeCallConnector,
  scope: TransactionScope,
  record: Pick<CallRecord, 'accountId' | 'tenantId' | 'provider' | 'owner' | 'native'>,
  signal: AbortSignal,
): Promise<AccountCallConnector> {
  const route = await connector.open(scope, record.accountId, signal);
  const { account } = route;
  if (
    account.tenantId !== record.tenantId ||
    account.id !== record.accountId ||
    account.provider !== record.provider ||
    account.accountGeneration !== record.owner.accountGeneration ||
    (record.native !== undefined &&
      (route.nativeAccountId !== record.native.accountId ||
        route.selectionVersion !== record.native.selectionVersion))
  )
    throw new CallDeniedError();
  return route;
}

function singleRingingCall(calls: readonly NativePersonalCall[]): NativePersonalCall | undefined {
  const ringing = calls.filter((call) => call.direction === 'inbound' && call.state === 'ringing');
  return ringing.length === 1 ? ringing[0] : undefined;
}

// The list omits the operator. A missing or stale detail response cannot prove vacancy.
async function readRingingOwner(
  route: AccountCallConnector,
  candidate: NativePersonalCall,
  signal: AbortSignal,
) {
  try {
    const detail = await route.read(candidate.id, signal);
    if (!isDeepStrictEqual(candidate, detail.call)) return undefined;
    return { providerCallId: candidate.id, unowned: detail.owner === null };
  } catch (error) {
    if (
      error instanceof DomainError &&
      (error.kind === 'unavailable' || error.code === 'UNSUPPORTED_CALL')
    )
      return undefined;
    throw error;
  }
}

function readReply(raw: unknown): NativePersonalCall {
  const parsed = nativeReply.safeParse(raw);
  if (!parsed.success) throw new CallUnavailableError();
  return parsed.data.call;
}

function evidence(record: CallRecord, effectId: string, call: NativePersonalCall): CallEvidence {
  const state = call.state === 'prepared' || call.state === 'ringing' ? 'unknown' : call.state;
  return {
    callId: record.id,
    providerCallId: call.id,
    effectId,
    state,
    sequence: call.revision,
    accountGeneration: record.owner.accountGeneration,
    leaseGeneration: record.leaseGeneration,
  };
}

@Injectable()
export class AccountBoundCallProvider extends CallProvider {
  constructor(private readonly connectors: NativeCallConnector) {
    super();
  }

  override async openAvailability(
    scope: TransactionScope,
    { accountId, peerId, owner, provider, includeViews, native }: CallAvailabilitySelection,
    signal: AbortSignal,
  ): Promise<CallAvailabilitySource> {
    const route = await selectedCallRoute(
      this.connectors,
      scope,
      { accountId, tenantId: owner.tenantId, owner, provider, ...(native && { native }) },
      signal,
    );
    return {
      routeKey: createHash('sha256')
        .update(
          JSON.stringify([
            route.account.resourceRevision,
            route.account.nativeBinding,
            route.nativeAccountId,
            route.companyId,
            route.selectionVersion,
          ]),
        )
        .digest('hex'),
      read: async (abort) => {
        const { capability, calls } = await route.list(abort);
        const candidate = singleRingingCall(calls);
        const exact = candidate?.external_conversation_id === peerId;
        return {
          incoming: capability.supported ? (capability.incoming ?? null) : false,
          outgoing: capability.supported ? (capability.outgoing ?? null) : false,
          hasIncoming: exact,
          ringing:
            exact && includeViews && capability.supported
              ? await readRingingOwner(route, candidate, abort)
              : undefined,
          isBusy: calls.some(
            ({ state }) => state === 'prepared' || state === 'connecting' || state === 'active',
          ),
        };
      },
    };
  }

  override async reserve(
    scope: TransactionScope,
    record: CallRecord,
    { authority, key }: Readonly<{ authority: CurrentCallAuthority; key: string }>,
    signal: AbortSignal,
  ): Promise<CallRecord> {
    if (authority.callPeer === undefined) throw new CallDeniedError();
    const route = await selectedCallRoute(this.connectors, scope, record, signal);
    const listed = await route.list(signal);
    if (!listed.capability.supported || listed.capability[record.direction] !== true)
      throw new CallUnavailableError();
    const call =
      record.direction === 'outgoing'
        ? readReply(
            await route.prepare(
              (await authority.callPeer()).externalId,
              key,
              nativeOwner(route, record),
              signal,
            ),
          )
        : await this.claimIncoming(
            record,
            route,
            { calls: listed.calls, peer: authority.callPeer },
            signal,
          );
    const state = record.direction === 'outgoing' ? 'prepared' : 'ringing';
    if (call.state !== state || call.direction !== nativeDirection(record))
      throw new CallUnavailableError();
    return {
      ...record,
      state,
      providerCallId: call.id,
      lastEvidenceSequence: call.revision,
      native: {
        accountId: route.nativeAccountId,
        externalId: call.external_conversation_id,
        generation: call.generation,
        selectionVersion: route.selectionVersion,
      },
    };
  }

  private async claimIncoming(
    record: CallRecord,
    route: AccountCallConnector,
    {
      calls,
      peer,
    }: Readonly<{
      calls: readonly NativePersonalCall[];
      peer: NonNullable<CurrentCallAuthority['callPeer']>;
    }>,
    signal: AbortSignal,
  ): Promise<NativePersonalCall> {
    const candidate = singleRingingCall(calls);
    if (candidate === undefined) throw new CallUnavailableError();
    await peer({
      tenantId: record.tenantId,
      accountId: record.accountId,
      externalId: candidate.external_conversation_id,
    });
    const claimed = readReply(
      await route.action(candidate.id, 'claim', nativeOwner(route, record), signal),
    );
    if (
      claimed.generation !== candidate.generation ||
      claimed.external_conversation_id !== candidate.external_conversation_id
    )
      throw new CallDeniedError();
    return claimed;
  }

  override async bind(
    scope: TransactionScope,
    record: CallRecord,
    signal: AbortSignal,
  ): Promise<BoundCallDispatch> {
    if (record.providerCallId === null || record.native === undefined)
      throw new CallUnavailableError();
    const route = await selectedCallRoute(this.connectors, scope, record, signal);
    const id = record.providerCallId;
    const owner = nativeOwner(route, record);
    const read = async (abort: AbortSignal) => {
      const current = await route.read(id, abort);
      requireNativeIdentity(record, route, current.call);
      if (!isDeepStrictEqual(current.owner, owner)) throw new CallDeniedError();
      return current.call;
    };
    return {
      control: async ({ record: current, effect, effectId }, abort) => {
        await read(abort);
        if (effect === 'mute') throw new CallUnavailableError();
        const call = readReply(await route.action(id, effect, owner, abort));
        requireNativeIdentity(record, route, call);
        return evidence(current, effectId, call);
      },
      reconcile: async (current, abort) => {
        if (current.pendingEffectId === null) throw new CallUnavailableError();
        return evidence(current, current.pendingEffectId, await read(abort));
      },
    };
  }

  observe(): never {
    throw new CallUnavailableError();
  }
  control(): never {
    throw new CallUnavailableError();
  }
  reconcile(): never {
    throw new CallUnavailableError();
  }
}

export function callAuthorityStamp(current: CheckedAccessReadPlan, accountConfig: number): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        lifecycle: current.lifecycleRevision,
        membership: String(current.membershipRevision),
        credential: String(current.credentialRevision),
        auth: String(current.authRevision),
        access: current.accessRevision,
        config: current.configVersion,
        account: accountConfig,
      }),
    )
    .digest('hex');
}
