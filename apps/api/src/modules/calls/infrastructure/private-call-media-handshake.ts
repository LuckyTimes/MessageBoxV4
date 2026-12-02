import { createHash, createHmac, randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { MessageBoxTimestamp, MessageBoxUuid } from '@app/contracts';
import { z } from 'zod';
import type { ConnectionFacade, ProviderAccount } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CallClock } from '../application/call-control-ports.js';
import {
  CallUnavailableError,
  sameCallOwner,
  type CallOwner,
  type CallRecord,
} from '../domain/call-control.js';
import {
  admitsCallMedia,
  callMediaLeaseTtlMs,
  callMediaTicketPattern,
  type CallMediaTarget,
} from '../domain/call-media.js';

export type NativeCallMediaReservation = Readonly<{
  account: ProviderAccount;
  owner: CallOwner;
  target: CallMediaTarget;
  directionalCapability: unknown;
  nativeCallId: string;
  nativeGeneration: string;
  direction: CallRecord['direction'];
  origin: string;
  nativeTicket: string;
  nativeTicketExpiresAt: number;
  browserTicketDigest: string;
  serviceCredential: string;
}>;

function currentAccount(account: ProviderAccount | null, call: CallRecord) {
  if (
    account?.tenantId !== call.tenantId ||
    account.id !== call.accountId ||
    account.provider !== call.provider ||
    account.accountGeneration !== call.owner.accountGeneration ||
    !account.enabled ||
    account.archived ||
    account.nativeConnected !== true
  )
    return null;
  return account.nativeBinding;
}

const nativeCallCapability = z.object({
  supported: z.literal(true),
  incoming: z.boolean().optional(),
  outgoing: z.boolean().optional(),
});

const nativeOfferFields = z.object({
  nativeCallId: MessageBoxUuid,
  nativeGeneration: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[^\p{Cc}]+$/u),
  nativeTicket: z.string().regex(callMediaTicketPattern),
  browserTicketDigest: z.string().regex(/^[0-9a-f]{64}$/),
  origin: z
    .url({ protocol: /^https$/ })
    .refine((value) => URL.canParse(value) && new URL(value).origin === value),
});

function admittedReservation(call: CallRecord, reservation: NativeCallMediaReservation): boolean {
  const capability = nativeCallCapability.safeParse(reservation.directionalCapability);
  return (
    capability.success &&
    capability.data[call.direction] === true &&
    admitsCallMedia(call, reservation.target) &&
    call.providerCallId === reservation.nativeCallId &&
    call.direction === reservation.direction &&
    sameCallOwner(call.owner, reservation.owner) &&
    nativeOfferFields.safeParse(reservation).success
  );
}

type NativeOwner = Readonly<{ company_id: string; operator_id: string; session_hash: string }>;
type NativeMediaClaims = NativeOwner &
  Readonly<{ v: number; account_id: string; call_id: string; generation: string }>;
type HandshakeWindow = Readonly<{ issued: number; expires: number; ticketHash: string }>;
type HandshakeHeaders = Readonly<
  Record<'Origin' | 'X-Call-Attestation' | 'X-Call-Signature', string>
>;
export type PrivateMediaOffer = Readonly<{
  path: string;
  headers: HandshakeHeaders;
  auth: Pick<PrivateMediaAuthentication, 'firstFrame' | 'acknowledge'>;
  lease: Readonly<{
    path: string;
    owner: NativeOwner;
    readExpiry: (body: unknown, sentAt: number, validUntil: number) => number | null;
  }>;
}>;

function signedHeaders(
  target: NativeMediaClaims,
  reservation: Pick<NativeCallMediaReservation, 'origin' | 'serviceCredential'>,
  window: HandshakeWindow,
): HandshakeHeaders {
  const { origin, serviceCredential } = reservation;
  const encoded = Buffer.from(
    JSON.stringify({
      ...target,
      ticket_hash: window.ticketHash,
      origin,
      iat: window.issued,
      exp: window.expires,
      nonce: randomBytes(16).toString('hex'),
    }),
    'utf8',
  ).toString('base64url');
  if (encoded.length > 4096) throw new CallUnavailableError();
  return Object.freeze({
    Origin: origin,
    'X-Call-Attestation': encoded,
    'X-Call-Signature': createHmac('sha256', serviceCredential)
      .update('messagebox-call-media-v1\n' + encoded, 'ascii')
      .digest('hex'),
  });
}

const nativeLeaseResponse = z.object({
  call: z.object({
    id: MessageBoxUuid,
    account_id: MessageBoxUuid,
    generation: z.string(),
    direction: z.enum(['inbound', 'outbound']),
    state: z.enum(['prepared', 'ringing', 'connecting', 'active']),
    media_ready: z.literal(true),
    lease_expires_at: MessageBoxTimestamp,
  }),
});

/** Server-only candidate. The Connections owner supplies the reservation and its selected key. */
export class PrivateCallMediaHandshake {
  constructor(
    private readonly connections: Pick<ConnectionFacade, 'findCurrent'>,
    private readonly clock: CallClock,
  ) {}

  async prepare(
    scope: TransactionScope,
    call: CallRecord,
    reservation: NativeCallMediaReservation,
  ): Promise<PrivateMediaOffer> {
    const current = await this.connections.findCurrent(scope, call.accountId);
    const binding = currentAccount(current, call);
    if (
      scope.tenantId !== call.tenantId ||
      binding === null ||
      !isDeepStrictEqual(current, reservation.account) ||
      !MessageBoxUuid.safeParse(binding.nativeAccountId).success ||
      !admittedReservation(call, reservation)
    )
      throw new CallUnavailableError();
    const ticketHash = createHash('sha256').update(reservation.nativeTicket).digest('hex');
    const issued = Math.floor(this.clock.now() / 1000);
    const expires = Math.min(
      issued + 8,
      Math.floor(Math.min(call.leaseUntil, reservation.nativeTicketExpiresAt) / 1000),
    );
    if (
      ticketHash === reservation.browserTicketDigest ||
      !/^[\x21-\x7e]+$/.test(reservation.serviceCredential) ||
      !Number.isSafeInteger(expires) ||
      expires <= issued
    )
      throw new CallUnavailableError();
    const target = {
      v: 1,
      company_id: binding.companyId,
      account_id: binding.nativeAccountId,
      call_id: reservation.nativeCallId,
      operator_id: call.owner.actorId,
      session_hash: call.owner.loginSessionHash,
      generation: reservation.nativeGeneration,
    };
    return this.offer(target, reservation, { issued, expires, ticketHash });
  }

  private offer(
    target: NativeMediaClaims,
    reservation: NativeCallMediaReservation,
    window: HandshakeWindow,
  ): PrivateMediaOffer {
    const bindingTarget = {
      nativeAccountId: target.account_id,
      nativeCallId: target.call_id,
      nativeGeneration: target.generation,
      direction: reservation.direction,
    };
    return {
      path: '/calls/media/' + target.call_id,
      headers: signedHeaders(target, reservation, window),
      auth: new PrivateMediaAuthentication(
        this.clock,
        reservation.nativeTicket,
        window.expires * 1000,
      ),
      lease: Object.freeze({
        path: '/v1/accounts/' + target.account_id + '/calls/' + target.call_id + '/lease',
        readExpiry: (body: unknown, sentAt: number, validUntil: number) =>
          this.readLeaseExpiry(body, bindingTarget, { sentAt, validUntil }),
        owner: Object.freeze({
          company_id: target.company_id,
          operator_id: target.operator_id,
          session_hash: target.session_hash,
        }),
      }),
    };
  }

  private readLeaseExpiry(
    body: unknown,
    target: Pick<NativeCallMediaReservation, 'nativeCallId' | 'nativeGeneration' | 'direction'> &
      Readonly<{ nativeAccountId: string }>,
    window: Readonly<{ sentAt: number; validUntil: number }>,
  ): number | null {
    const reply = nativeLeaseResponse.safeParse(body);
    if (!reply.success) return null;
    const { call } = reply.data;
    const now = this.clock.now();
    const expiresAt = Math.min(
      Date.parse(call.lease_expires_at),
      window.sentAt + callMediaLeaseTtlMs,
    );
    if (
      call.id !== target.nativeCallId ||
      call.account_id !== target.nativeAccountId ||
      call.generation !== target.nativeGeneration ||
      call.direction !== (target.direction === 'incoming' ? 'inbound' : 'outbound') ||
      !currentLeaseWindow(window, now) ||
      !(expiresAt > now)
    )
      return null;
    return expiresAt;
  }
}

function currentLeaseWindow(
  window: Readonly<{ sentAt: number; validUntil: number }>,
  now: number,
): boolean {
  return (
    Number.isSafeInteger(window.sentAt) &&
    Number.isSafeInteger(window.validUntil) &&
    window.sentAt <= now &&
    now < window.validUntil
  );
}

/** Connector ACK is useful only after its one-shot first frame and before either cutoff. */
class PrivateMediaAuthentication {
  #ticket: string | undefined;
  private sentUntil: number | undefined;
  private finished = false;

  constructor(
    private readonly clock: CallClock,
    ticket: string,
    private readonly expiresAt: number,
  ) {
    this.#ticket = ticket;
  }

  firstFrame(): string {
    const ticket = this.#ticket;
    this.#ticket = undefined;
    const now = this.clock.now();
    if (ticket === undefined || now >= this.expiresAt) throw new CallUnavailableError();
    this.sentUntil = Math.min(now + 3_000, this.expiresAt);
    return JSON.stringify({ type: 'auth', ticket });
  }

  acknowledge(text: string): boolean {
    if (this.finished) return false;
    this.finished = true;
    this.#ticket = undefined;
    if (this.sentUntil === undefined || this.clock.now() >= this.sentUntil) return false;
    if (Buffer.byteLength(text) > 1024) return false;
    try {
      return isDeepStrictEqual(JSON.parse(text), { type: 'ready' });
    } catch {
      return false;
    }
  }
}
