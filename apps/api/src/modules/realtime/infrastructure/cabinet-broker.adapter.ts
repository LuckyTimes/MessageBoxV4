import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { LocalMutationHeaders } from '#modules/identity';
import {
  CentrifugoCapabilities,
  issueRealtimeCapability,
  RealtimeAccessDeniedError,
  RealtimeBrokerUnavailableError,
  type CabinetTicketIssuer,
  type CabinetConnectionTicket,
  type RealtimeControl,
  type RealtimeControlGrant,
} from '#modules/messaging';
import type { BrokerAdmission, BrokerConnect } from '../application/broker-connect.js';
import type { CabinetBrokerConfig } from '#platform/config/realtime-broker';
import type { RealtimeLocalBroker } from '../application/publish-realtime-hints.use-case.js';
import type { RealtimeSubscriptionBindings } from './subscription-bindings.adapter.js';
import type { CentrifugoLocalRevocation } from './centrifugo-local-revocation.adapter.js';

const publishAck = z.strictObject({ result: z.object({}) });
const digest = (key: string) => createHash('sha256').update(key).digest();

export function centrifugoPublisher(origin: URL, apiKey: string): RealtimeLocalBroker {
  const endpoint = new URL('/api/publish', origin);
  return {
    async publish({ channel, hint, deduplicationKey }, signal) {
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal,
        headers: { authorization: 'apikey ' + apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({ channel, data: hint, idempotency_key: deduplicationKey }),
      });
      const reply: unknown = await response.json();
      if (!response.ok || !publishAck.safeParse(reply).success)
        throw new Error('Unconfirmed realtime publication.');
    },
  };
}

type Ticket = Readonly<{ handle: object; channel: string; subject: string; expiresAt: number }>;

export class CabinetBrokerTickets implements CabinetTicketIssuer, BrokerConnect {
  private readonly signer: CentrifugoCapabilities;
  private readonly proxyKey: Buffer;
  private readonly subjects = new WeakMap<object, string>();
  private readonly byHandle = new WeakMap<object, string>();
  private readonly tickets = new Map<string, Ticket>();

  constructor(
    config: CabinetBrokerConfig,
    private readonly control: RealtimeControl,
    bindings: RealtimeSubscriptionBindings,
    private readonly grants: CentrifugoLocalRevocation,
  ) {
    this.proxyKey = digest(config.proxyKey);
    this.signer = new CentrifugoCapabilities({
      signingKey: Buffer.from(config.signingKey, 'base64url'),
      issuer: 'messagebox-cabinet',
      audience: 'centrifugo-connect',
      ttlSeconds: config.ttlSeconds,
      persistGrant: async (handle, binding) => {
        const proof = this.control.cabinetProof(handle);
        if (proof) {
          await this.grants.currentGrant(handle).withCurrent(async (scope, current) => {
            if (current.tenantId !== binding.tenantId || current.channel !== binding.channel)
              throw new RealtimeAccessDeniedError();
            await bindings.bindCabinet(scope, proof, binding.subject);
          });
          this.grants.bindGrant(handle, binding.subject);
        } else await bindings.persistGrant(handle, binding);
        this.subjects.set(handle, binding.subject);
      },
    });
  }

  acceptsProxy(key: string): boolean {
    return timingSafeEqual(this.proxyKey, digest(key));
  }

  async issue(
    headers: LocalMutationHeaders,
    grant: RealtimeControlGrant,
    tab: string,
  ): Promise<CabinetConnectionTicket> {
    const { token, expiresAt } = await issueRealtimeCapability(
      this.control,
      headers,
      { subscriptionProof: grant.subscriptionProof, tabProof: tab },
      this.signer,
    );
    const handle = grant.subscription;
    const subject = this.subjects.get(handle);
    if (!subject) throw new RealtimeBrokerUnavailableError();
    await this.requireCurrent(handle, expiresAt, 'issue');
    this.retire(handle);
    // Browser receives only a one-use reference. The reusable signed broker token never leaves the API.
    const ticket = digest(token).toString('base64url');
    const key = digest(ticket).toString('hex');
    this.byHandle.set(handle, key);
    this.tickets.set(key, { handle, subject, channel: grant.channel, expiresAt });
    return { ticket, expires_at: expiresAt };
  }

  async consume(ticket: string): Promise<BrokerAdmission | undefined> {
    const key = digest(ticket).toString('hex');
    const pending = this.tickets.get(key);
    if (!pending) return undefined;
    this.retire(pending.handle);
    if (pending.expiresAt <= Date.now()) return undefined;
    await this.requireCurrent(pending.handle, pending.expiresAt, 'connect');
    return {
      user: pending.subject,
      channels: [pending.channel],
      expire_at: Math.floor(pending.expiresAt / 1000),
    };
  }

  private async requireCurrent(
    handle: object,
    expiresAt: number,
    phase: 'issue' | 'connect',
  ): Promise<void> {
    const current = () => {
      try {
        return this.grants.currentGrant(handle);
      } catch {
        throw new RealtimeAccessDeniedError();
      }
    };
    // Issuance already reauthorized history while signing. Consumption is a new request.
    if (phase === 'connect') await current().confirmCurrent();
    else await current().checkpoint();
    current();
    if (expiresAt <= Date.now()) throw new RealtimeAccessDeniedError();
  }

  retire(handle: object): void {
    const key = this.byHandle.get(handle);
    if (key !== undefined) this.tickets.delete(key);
    this.byHandle.delete(handle);
  }
}
