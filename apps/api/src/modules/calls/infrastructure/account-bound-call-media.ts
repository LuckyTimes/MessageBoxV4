import { Injectable } from '@nestjs/common';
import { NativeCallConnector } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { callMediaTicketPattern } from '../domain/call-media.js';
import { CallDeniedError, CallUnavailableError, type CallRecord } from '../domain/call-control.js';
import { nativeOwner, requireNativeIdentity, selectedCallRoute } from './account-bound-calls.js';
import {
  CallMediaNativeBindings,
  type CallMediaNativeReservation,
} from './call-media-native-bindings.js';

const nativeOffer = z.object({
  call: z.object({
    generation: z.string(),
    external_conversation_id: z.string(),
    state: z.enum(['prepared', 'ringing']),
    media_ready: z.literal(false),
  }),
  media_ticket: z.string().regex(callMediaTicketPattern),
  expires_at: z.iso.datetime({ offset: true }),
});

@Injectable()
export class AccountBoundCallMedia extends CallMediaNativeBindings {
  constructor(private readonly connector: NativeCallConnector) {
    super();
  }

  private async current(scope: TransactionScope, call: CallRecord, signal: AbortSignal) {
    const id = call.providerCallId;
    if (id === null || call.native === undefined) throw new CallUnavailableError();
    const route = await selectedCallRoute(this.connector, scope, call, signal);
    const listed = await route.list(signal);
    if (!listed.capability.supported || listed.capability[call.direction] !== true)
      throw new CallUnavailableError();
    const current = await route.read(id, signal);
    requireNativeIdentity(call, route, current.call);
    const owner = nativeOwner(route, call);
    if (
      !isDeepStrictEqual(current.owner, owner) ||
      current.call.state === 'ended' ||
      current.call.state === 'failed'
    )
      throw new CallDeniedError();
    return { route, id, owner, capability: listed.capability, call: current.call };
  }

  async admitted(scope: TransactionScope, call: CallRecord, signal: AbortSignal): Promise<boolean> {
    await this.current(scope, call, signal);
    return true;
  }

  async reservation(
    scope: TransactionScope,
    call: CallRecord,
    signal: AbortSignal,
  ): Promise<CallMediaNativeReservation> {
    const { route, id, owner, capability, call: native } = await this.current(scope, call, signal);
    const parsed = nativeOffer.safeParse(await route.action(id, 'claim', owner, signal));
    if (
      !parsed.success ||
      parsed.data.call.generation !== native.generation ||
      parsed.data.call.external_conversation_id !== native.external_conversation_id ||
      parsed.data.call.state !== native.state
    )
      throw new CallUnavailableError();
    return {
      account: route.account,
      owner: call.owner,
      target: {
        tenantId: call.tenantId,
        accountId: call.accountId,
        subjectId: call.subjectId,
        conversationId: call.conversationId,
        callId: call.id,
        transportEpoch: 'call:' + String(call.leaseGeneration),
      },
      directionalCapability: capability,
      nativeCallId: id,
      nativeGeneration: native.generation,
      direction: call.direction,
      nativeTicket: parsed.data.media_ticket,
      nativeTicketExpiresAt: Date.parse(parsed.data.expires_at),
      serviceCredential: route.serviceCredential,
      transport: {
        connect: ({ headers }, abort) => route.connect(id, headers, abort),
        renew: (_request, abort) => route.action(id, 'lease', owner, abort),
      },
    };
  }

  connect(): never {
    throw new CallUnavailableError();
  }
  renew(): never {
    throw new CallUnavailableError();
  }
}
